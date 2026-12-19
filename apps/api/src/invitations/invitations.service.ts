import { createHash, randomBytes } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { InvitationSummary } from '@nexus/shared';
import { z } from 'zod';
import type { AuthContext, RequestMeta } from '../auth/auth.types.js';
import type { AcceptInviteInput, CreateInvitationInput } from '../auth/auth.schemas.js';
import { hasPermission } from '../auth/permissions.js';
import { PasswordService } from '../auth/password.service.js';
import type { Env } from '../config/env.js';
import { Prisma } from '../generated/prisma/client.js';
import { MailService } from '../mail/mail.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

const INVITE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const sha256 = (v: string) => createHash('sha256').update(v).digest('hex');
const INVALID = 'This invitation is invalid or has expired';

@Injectable()
export class InvitationsService {
  private readonly appUrl: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly passwords: PasswordService,
    private readonly mail: MailService,
    config: ConfigService<Env, true>,
  ) {
    this.appUrl = config.getOrThrow('APP_URL').replace(/\/$/, '');
  }

  private ctx(auth: AuthContext) {
    return { tenantId: auth.tenantId as string, userId: auth.userId };
  }

  async create(
    auth: AuthContext,
    input: CreateInvitationInput,
    meta: RequestMeta,
  ): Promise<InvitationSummary> {
    const tenantId = auth.tenantId as string;
    const token = `${tenantId}.${randomBytes(32).toString('base64url')}`;
    const expiresAt = new Date(Date.now() + INVITE_TTL_MS);

    const { invitation, role, tenantName } = await this.prisma.withTenant(
      this.ctx(auth),
      async (tx) => {
        const [inviter, role, tenant] = await Promise.all([
          tx.membership.findUnique({
            where: { tenantId_userId: { tenantId, userId: auth.userId } },
            include: { role: true },
          }),
          tx.role.findUnique({ where: { tenantId_id: { tenantId, id: input.roleId } } }),
          tx.tenant.findUniqueOrThrow({ where: { id: tenantId } }),
        ]);
        if (!role) throw new NotFoundException('Role not found');
        // Nobody can hand out more access than they hold themselves (no promoting yourself via an invite).
        const granted = role.permissions.every((p) =>
          hasPermission(inviter?.role.permissions ?? [], p),
        );
        if (!granted)
          throw new ForbiddenException('You cannot invite someone with more access than you have');

        const existing = await tx.membership.findFirst({
          where: { tenantId, user: { email: input.email }, status: 'ACTIVE' },
        });
        if (existing) throw new ConflictException('That person is already a member');

        // A newer invitation replaces any pending one for the same address.
        await tx.invitation.updateMany({
          where: { tenantId, email: input.email, acceptedAt: null, revokedAt: null },
          data: { revokedAt: new Date() },
        });
        const invitation = await tx.invitation.create({
          data: {
            tenantId,
            email: input.email,
            roleId: role.id,
            tokenHash: sha256(token),
            invitedById: auth.userId,
            expiresAt,
          },
        });
        await tx.auditLog.create({
          data: {
            tenantId,
            actorUserId: auth.userId,
            action: 'invitation.created',
            entityType: 'invitation',
            entityId: invitation.id,
            ipAddress: meta.ip,
            metadata: { email: input.email, role: role.name },
          },
        });
        return { invitation, role, tenantName: tenant.name };
      },
    );

    await this.mail.send({
      to: input.email,
      subject: `You're invited to join ${tenantName} on Nexus`,
      text: `You have been invited to join ${tenantName} as ${role.name}.\nAccept within 7 days:\n${this.appUrl}/accept-invite?token=${token}`,
    });
    return this.summary(invitation, role);
  }

  list(auth: AuthContext): Promise<InvitationSummary[]> {
    return this.prisma.withTenant(this.ctx(auth), async (tx) => {
      const rows = await tx.invitation.findMany({
        where: { acceptedAt: null, revokedAt: null, expiresAt: { gt: new Date() } },
        include: { role: true },
        orderBy: { createdAt: 'desc' },
      });
      return rows.map((r) => this.summary(r, r.role));
    });
  }

  async revoke(auth: AuthContext, id: string, meta: RequestMeta): Promise<void> {
    const tenantId = auth.tenantId as string;
    await this.prisma.withTenant(this.ctx(auth), async (tx) => {
      const res = await tx.invitation.updateMany({
        where: { id, acceptedAt: null, revokedAt: null },
        data: { revokedAt: new Date() },
      });
      if (res.count !== 1) throw new NotFoundException('Invitation not found');
      await tx.auditLog.create({
        data: {
          tenantId,
          actorUserId: auth.userId,
          action: 'invitation.revoked',
          entityType: 'invitation',
          entityId: id,
          ipAddress: meta.ip,
        },
      });
    });
  }

  /**
   * Public. New people choose a name and password; people who already have an account enter their
   * current password to prove it is them. Either way they sign in normally afterwards.
   */
  async accept(input: AcceptInviteInput, meta: RequestMeta): Promise<{ email: string }> {
    const invalid = new BadRequestException(INVALID);
    const tenantId = input.token.split('.')[0];
    if (!z.string().uuid().safeParse(tenantId).success) throw invalid;

    // Look the invitation up inside its own tenant: row-level security does the scoping.
    const invitation = await this.prisma.withTenant({ tenantId }, (tx) =>
      tx.invitation.findUnique({ where: { tokenHash: sha256(input.token) } }),
    );
    if (
      !invitation ||
      invitation.acceptedAt ||
      invitation.revokedAt ||
      invitation.expiresAt <= new Date()
    ) {
      throw invalid;
    }

    const user = await this.prisma.client.user.findUnique({ where: { email: invitation.email } });
    let userId: string;
    if (user) {
      if (!user.passwordHash || !(await this.passwords.verify(user.passwordHash, input.password))) {
        throw new UnauthorizedException('Incorrect password for this account');
      }
      userId = user.id;
    } else {
      if (!input.name) throw new BadRequestException('Name is required');
      if (input.password.length < 12) throw new BadRequestException('Use at least 12 characters');
      const passwordHash = await this.passwords.hash(input.password);
      try {
        userId = (
          await this.prisma.client.user.create({
            data: { email: invitation.email, name: input.name, passwordHash, status: 'ACTIVE' },
          })
        ).id;
      } catch (err) {
        if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002')
          throw invalid;
        throw err;
      }
    }

    await this.prisma.withTenant({ tenantId, userId }, async (tx) => {
      // Claim the invitation first: only one concurrent accept can win.
      const claimed = await tx.invitation.updateMany({
        where: { id: invitation.id, acceptedAt: null, revokedAt: null },
        data: { acceptedAt: new Date() },
      });
      if (claimed.count !== 1) throw invalid;
      const existing = await tx.membership.findUnique({
        where: { tenantId_userId: { tenantId, userId } },
      });
      if (existing?.status === 'ACTIVE') throw new ConflictException('You are already a member');
      await tx.membership.upsert({
        where: { tenantId_userId: { tenantId, userId } },
        create: {
          tenantId,
          userId,
          roleId: invitation.roleId,
          status: 'ACTIVE',
          joinedAt: new Date(),
        },
        update: { roleId: invitation.roleId, status: 'ACTIVE', joinedAt: new Date() },
      });
      await tx.auditLog.create({
        data: {
          tenantId,
          actorUserId: userId,
          action: 'invitation.accepted',
          entityType: 'invitation',
          entityId: invitation.id,
          ipAddress: meta.ip,
        },
      });
    });
    return { email: invitation.email };
  }

  private summary(
    inv: { id: string; email: string; expiresAt: Date; createdAt: Date },
    role: { id: string; name: string },
  ): InvitationSummary {
    return {
      id: inv.id,
      email: inv.email,
      role: { id: role.id, name: role.name },
      expiresAt: inv.expiresAt.toISOString(),
      createdAt: inv.createdAt.toISOString(),
    };
  }
}
