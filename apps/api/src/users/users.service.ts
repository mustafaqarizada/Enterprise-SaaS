import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { Paginated, TeamMember } from '@nexus/shared';
import type { AuthContext, RequestMeta } from '../auth/auth.types.js';
import { canGrant } from '../auth/permissions.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { Tx } from '../prisma/prisma.service.js';

export interface ListMembersQuery {
  search?: string;
  status?: 'ACTIVE' | 'SUSPENDED';
  limit: number;
  offset: number;
}

type MemberRow = {
  userId: string;
  status: string;
  joinedAt: Date | null;
  role: { id: string; name: string };
  user: { name: string; email: string; mfaEnabled: boolean; lastLoginAt: Date | null };
};

const toMember = (m: MemberRow): TeamMember => ({
  userId: m.userId,
  name: m.user.name,
  email: m.user.email,
  role: { id: m.role.id, name: m.role.name },
  status: m.status as TeamMember['status'],
  mfaEnabled: m.user.mfaEnabled,
  lastLoginAt: m.user.lastLoginAt?.toISOString() ?? null,
  joinedAt: m.joinedAt?.toISOString() ?? null,
});

@Injectable()
export class UsersService {
  constructor(private readonly prisma: PrismaService) {}

  private ctx(auth: AuthContext) {
    return { tenantId: auth.tenantId as string, userId: auth.userId };
  }

  async list(auth: AuthContext, q: ListMembersQuery): Promise<Paginated<TeamMember>> {
    const tenantId = auth.tenantId as string;
    return this.prisma.withTenant(this.ctx(auth), async (tx) => {
      // Invited-but-not-joined people are not members yet; they appear under Invitations.
      const where = {
        tenantId,
        status: q.status ?? { in: ['ACTIVE', 'SUSPENDED'] as ('ACTIVE' | 'SUSPENDED')[] },
        ...(q.search
          ? {
              user: {
                OR: [
                  { name: { contains: q.search, mode: 'insensitive' as const } },
                  { email: { contains: q.search, mode: 'insensitive' as const } },
                ],
              },
            }
          : {}),
      };
      const [rows, total] = await Promise.all([
        tx.membership.findMany({
          where,
          include: { role: true, user: true },
          orderBy: [{ createdAt: 'asc' }, { userId: 'asc' }],
          take: q.limit,
          skip: q.offset,
        }),
        tx.membership.count({ where }),
      ]);
      return { items: rows.map(toMember), total };
    });
  }

  async changeRole(auth: AuthContext, userId: string, roleId: string, meta: RequestMeta) {
    return this.mutate(auth, userId, meta, 'member.role_changed', async (tx, ctx) => {
      const role = await tx.role.findUnique({
        where: { tenantId_id: { tenantId: ctx.tenantId, id: roleId } },
      });
      if (!role) throw new NotFoundException('Role not found');
      if (!canGrant(ctx.actorPermissions, role.permissions)) {
        throw new ForbiddenException('You cannot assign a role with more access than you have');
      }
      if (ctx.targetIsOwnerLike && !role.permissions.includes('*')) await ctx.assertNotLastOwner();
      await tx.membership.update({
        where: { tenantId_userId: { tenantId: ctx.tenantId, userId } },
        data: { roleId: role.id },
      });
      return { from: ctx.targetRoleName, to: role.name };
    });
  }

  async setStatus(
    auth: AuthContext,
    userId: string,
    status: 'ACTIVE' | 'SUSPENDED',
    meta: RequestMeta,
  ) {
    return this.mutate(
      auth,
      userId,
      meta,
      status === 'SUSPENDED' ? 'member.suspended' : 'member.reactivated',
      async (tx, ctx) => {
        if (status === 'SUSPENDED' && ctx.targetIsOwnerLike) await ctx.assertNotLastOwner();
        await tx.membership.update({
          where: { tenantId_userId: { tenantId: ctx.tenantId, userId } },
          data: { status },
        });
        if (status === 'SUSPENDED') {
          // Anyone currently working inside this organization is moved out immediately.
          await tx.session.updateMany({
            where: { userId, tenantId: ctx.tenantId },
            data: { tenantId: null },
          });
        }
        return {};
      },
    );
  }

  async remove(auth: AuthContext, userId: string, meta: RequestMeta) {
    return this.mutate(auth, userId, meta, 'member.removed', async (tx, ctx) => {
      if (ctx.targetIsOwnerLike) await ctx.assertNotLastOwner();
      await tx.membership.delete({
        where: { tenantId_userId: { tenantId: ctx.tenantId, userId } },
      });
      await tx.session.updateMany({
        where: { userId, tenantId: ctx.tenantId },
        data: { tenantId: null },
      });
      return { email: ctx.targetEmail };
    });
  }

  /**
   * Shared rules for changing another member: no self-service, no touching someone who holds more
   * access than you, and the organization always keeps at least one full-access owner.
   */
  private async mutate(
    auth: AuthContext,
    userId: string,
    meta: RequestMeta,
    action: string,
    fn: (tx: Tx, ctx: MutationContext) => Promise<Record<string, unknown>>,
  ): Promise<void> {
    if (userId === auth.userId)
      throw new ForbiddenException('You cannot change your own membership');
    const tenantId = auth.tenantId as string;
    await this.prisma.withTenant(this.ctx(auth), async (tx) => {
      const [actor, target] = await Promise.all([
        tx.membership.findUnique({
          where: { tenantId_userId: { tenantId, userId: auth.userId } },
          include: { role: true },
        }),
        tx.membership.findUnique({
          where: { tenantId_userId: { tenantId, userId } },
          include: { role: true, user: true },
        }),
      ]);
      if (!target || target.status === 'INVITED') throw new NotFoundException('Member not found');
      const actorPermissions = actor?.role.permissions ?? [];
      if (!canGrant(actorPermissions, target.role.permissions)) {
        throw new ForbiddenException('You cannot change someone with more access than you have');
      }
      const targetIsOwnerLike = target.status === 'ACTIVE' && target.role.permissions.includes('*');
      const ctx: MutationContext = {
        tenantId,
        actorPermissions,
        targetIsOwnerLike,
        targetRoleName: target.role.name,
        targetEmail: target.user.email,
        assertNotLastOwner: async () => {
          const owners = await tx.membership.count({
            where: { tenantId, status: 'ACTIVE', role: { permissions: { has: '*' } } },
          });
          if (owners <= 1)
            throw new ConflictException('An organization must keep at least one Owner');
        },
      };
      const metadata = await fn(tx, ctx);
      await tx.auditLog.create({
        data: {
          tenantId,
          actorUserId: auth.userId,
          action,
          entityType: 'member',
          entityId: userId,
          ipAddress: meta.ip,
          metadata: { email: target.user.email, ...metadata },
        },
      });
    });
  }
}

interface MutationContext {
  tenantId: string;
  actorPermissions: string[];
  targetIsOwnerLike: boolean;
  targetRoleName: string;
  targetEmail: string;
  assertNotLastOwner: () => Promise<void>;
}
