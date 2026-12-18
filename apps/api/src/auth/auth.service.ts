import { randomBytes, randomUUID } from 'node:crypto';
import {
  ConflictException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { AuthSessionResponse } from '@nexus/shared';
import type { Env } from '../config/env.js';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { AuthContext, IssuedSession, RequestMeta } from './auth.types.js';
import type { LoginInput, RegisterInput } from './auth.schemas.js';
import { DEFAULT_ROLES } from './permissions.js';
import { PasswordService } from './password.service.js';
import { TokenService } from './token.service.js';

export interface AuthResult {
  issued: IssuedSession;
  response: AuthSessionResponse;
}

const INVALID_CREDENTIALS = 'Invalid email or password';

function slugify(name: string): string {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return slug || 'org';
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private readonly refreshTtlMs: number;
  private readonly maxAttempts: number;
  private readonly lockoutMs: number;

  constructor(
    private readonly prisma: PrismaService,
    private readonly passwords: PasswordService,
    private readonly tokens: TokenService,
    config: ConfigService<Env, true>,
  ) {
    this.refreshTtlMs = config.getOrThrow('REFRESH_TOKEN_TTL_DAYS') * 24 * 60 * 60 * 1000;
    this.maxAttempts = config.getOrThrow('LOGIN_MAX_ATTEMPTS');
    this.lockoutMs = config.getOrThrow('LOCKOUT_MINUTES') * 60 * 1000;
  }

  /** Creates a new organization with its default roles and an Owner account, then signs them in. */
  async register(input: RegisterInput, meta: RequestMeta): Promise<AuthResult> {
    const duplicate = new ConflictException('An account with this email already exists');
    const existing = await this.prisma.client.user.findUnique({
      where: { email: input.email },
      select: { id: true },
    });
    if (existing) throw duplicate;

    const passwordHash = await this.passwords.hash(input.password); // hash before opening the transaction
    const tenantId = randomUUID();
    const slug = `${slugify(input.tenantName)}-${randomBytes(3).toString('hex')}`;

    let userId: string;
    try {
      // The tenant id is set as context first: that is what lets the tenants INSERT policy pass.
      userId = await this.prisma.withTenant({ tenantId }, async (tx) => {
        const user = await tx.user.create({
          data: { email: input.email, name: input.name, passwordHash, status: 'ACTIVE' },
        });
        await tx.tenant.create({
          data: { id: tenantId, name: input.tenantName, slug, status: 'ACTIVE' },
        });
        let ownerRoleId = '';
        for (const role of DEFAULT_ROLES) {
          const created = await tx.role.create({
            data: {
              tenantId,
              name: role.name,
              description: role.description,
              permissions: [...role.permissions],
              isSystem: true,
            },
          });
          if (role.name === 'Owner') ownerRoleId = created.id;
        }
        await tx.membership.create({
          data: {
            tenantId,
            userId: user.id,
            roleId: ownerRoleId,
            status: 'ACTIVE',
            joinedAt: new Date(),
          },
        });
        await tx.auditLog.create({
          data: {
            tenantId,
            actorUserId: user.id,
            action: 'tenant.created',
            entityType: 'tenant',
            entityId: tenantId,
            ipAddress: meta.ip,
          },
        });
        return user.id;
      });
    } catch (err) {
      // Two sign-ups with the same email at the same moment: the unique index decides.
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002')
        throw duplicate;
      throw err;
    }

    const issued = await this.startSession(userId, tenantId, meta);
    return { issued, response: await this.sessionResponse(userId, tenantId) };
  }

  async login(input: LoginInput, meta: RequestMeta): Promise<AuthResult> {
    const user = await this.prisma.client.user.findUnique({ where: { email: input.email } });

    if (!user || !user.passwordHash) {
      await this.passwords.burn(input.password); // same cost as a real check: no account probing by timing
      throw new UnauthorizedException(INVALID_CREDENTIALS);
    }
    if (user.lockedUntil && user.lockedUntil > new Date()) {
      throw new HttpException(
        'Too many failed attempts. Try again later.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    if (!(await this.passwords.verify(user.passwordHash, input.password))) {
      await this.recordFailedLogin(user.id);
      throw new UnauthorizedException(INVALID_CREDENTIALS);
    }
    if (user.status !== 'ACTIVE') throw new ForbiddenException('This account is not active');

    const memberships = await this.listMemberships(user.id);
    // With a single organization we sign straight into it; otherwise the user picks one.
    const tenantId = memberships.length === 1 ? memberships[0].tenantId : null;

    await this.prisma.client.user.update({
      where: { id: user.id },
      data: { failedLoginCount: 0, lockedUntil: null, lastLoginAt: new Date() },
    });
    const issued = await this.startSession(user.id, tenantId, meta);
    if (tenantId) await this.audit(tenantId, user.id, 'auth.login', meta);
    return { issued, response: await this.sessionResponse(user.id, tenantId) };
  }

  /**
   * Exchanges a refresh token for a new one (rotation). Presenting a token that was already used
   * means it may have been stolen, so the whole family of tokens is revoked.
   */
  async refresh(refreshToken: string, meta: RequestMeta): Promise<AuthResult> {
    const row = await this.prisma.client.session.findUnique({
      where: { tokenHash: this.tokens.hashRefreshToken(refreshToken) },
    });
    if (!row) throw new UnauthorizedException('Session expired');
    if (row.revokedAt) {
      await this.revokeFamily(row.familyId);
      throw new UnauthorizedException('Session expired');
    }
    if (row.expiresAt <= new Date()) throw new UnauthorizedException('Session expired');

    const user = await this.prisma.client.user.findUnique({ where: { id: row.userId } });
    if (!user || user.status !== 'ACTIVE') throw new UnauthorizedException('Session expired');

    let tenantId = row.tenantId;
    if (tenantId) {
      const memberships = await this.listMemberships(user.id);
      if (!memberships.some((m) => m.tenantId === tenantId)) tenantId = null; // removed from the org
    }

    // Only one request can win the race to revoke this token; a loser is treated as reuse.
    const revoked = await this.prisma.client.session.updateMany({
      where: { id: row.id, revokedAt: null },
      data: { revokedAt: new Date(), lastUsedAt: new Date() },
    });
    if (revoked.count !== 1) {
      await this.revokeFamily(row.familyId);
      throw new UnauthorizedException('Session expired');
    }

    const issued = await this.startSession(user.id, tenantId, meta, row.familyId);
    return { issued, response: await this.sessionResponse(user.id, tenantId) };
  }

  /** Ends the session by revoking every token in the refresh token's family. Unknown tokens are ignored. */
  async logout(refreshToken: string): Promise<void> {
    const row = await this.prisma.client.session.findUnique({
      where: { tokenHash: this.tokens.hashRefreshToken(refreshToken) },
      select: { familyId: true },
    });
    if (row) await this.revokeFamily(row.familyId);
  }

  /** Resolves an access token's session; null when revoked, expired or for a different user. */
  async resolveSession(userId: string, sessionId: string): Promise<AuthContext | null> {
    const row = await this.prisma.client.session.findUnique({ where: { id: sessionId } });
    if (!row || row.userId !== userId || row.revokedAt || row.expiresAt <= new Date()) return null;
    return { userId, sessionId, tenantId: row.tenantId };
  }

  async switchTenant(
    auth: AuthContext,
    tenantId: string,
    meta: RequestMeta,
  ): Promise<AuthSessionResponse> {
    const memberships = await this.listMemberships(auth.userId);
    if (!memberships.some((m) => m.tenantId === tenantId)) {
      throw new ForbiddenException('You do not belong to that organization');
    }
    await this.prisma.client.session.update({ where: { id: auth.sessionId }, data: { tenantId } });
    await this.audit(tenantId, auth.userId, 'auth.tenant_switched', meta);
    return this.sessionResponse(auth.userId, tenantId);
  }

  me(auth: AuthContext): Promise<AuthSessionResponse> {
    return this.sessionResponse(auth.userId, auth.tenantId);
  }

  /** Active memberships with their tenant and role. Works before a tenant is chosen. */
  listMemberships(userId: string) {
    return this.prisma.withUser(userId, (tx) =>
      tx.membership.findMany({
        where: { userId, status: 'ACTIVE', tenant: { status: 'ACTIVE' } },
        include: { tenant: true, role: true },
        orderBy: { createdAt: 'asc' },
      }),
    );
  }

  private async sessionResponse(
    userId: string,
    tenantId: string | null,
  ): Promise<AuthSessionResponse> {
    const [user, memberships] = await Promise.all([
      this.prisma.client.user.findUniqueOrThrow({ where: { id: userId } }),
      this.listMemberships(userId),
    ]);
    const active = memberships.find((m) => m.tenantId === tenantId);
    return {
      user: { id: user.id, email: user.email, name: user.name, mfaEnabled: user.mfaEnabled },
      tenants: memberships.map((m) => ({
        id: m.tenant.id,
        name: m.tenant.name,
        slug: m.tenant.slug,
        role: { id: m.role.id, name: m.role.name },
      })),
      activeTenantId: active ? active.tenantId : null,
      permissions: active ? active.role.permissions : [],
    };
  }

  private async startSession(
    userId: string,
    tenantId: string | null,
    meta: RequestMeta,
    familyId: string = randomUUID(),
  ): Promise<IssuedSession> {
    const refresh = this.tokens.generateRefreshToken();
    const expiresAt = new Date(Date.now() + this.refreshTtlMs);
    const session = await this.prisma.client.session.create({
      data: {
        userId,
        tenantId,
        familyId,
        tokenHash: refresh.hash,
        expiresAt,
        ipAddress: meta.ip,
        userAgent: meta.userAgent?.slice(0, 300),
      },
    });
    const accessToken = await this.tokens.signAccessToken({ userId, sessionId: session.id });
    return {
      accessToken,
      refreshToken: refresh.token,
      refreshExpiresAt: expiresAt,
      sessionId: session.id,
    };
  }

  private async recordFailedLogin(userId: string): Promise<void> {
    const { failedLoginCount } = await this.prisma.client.user.update({
      where: { id: userId },
      data: { failedLoginCount: { increment: 1 } },
      select: { failedLoginCount: true },
    });
    if (failedLoginCount >= this.maxAttempts) {
      await this.prisma.client.user.update({
        where: { id: userId },
        data: { failedLoginCount: 0, lockedUntil: new Date(Date.now() + this.lockoutMs) },
      });
      this.logger.warn(`Account ${userId} locked after ${failedLoginCount} failed logins`);
    }
  }

  private async revokeFamily(familyId: string): Promise<void> {
    await this.prisma.client.session.updateMany({
      where: { familyId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }

  /** Audit entries must never break a login, so failures are logged instead of thrown. */
  private async audit(
    tenantId: string,
    userId: string,
    action: string,
    meta: RequestMeta,
  ): Promise<void> {
    try {
      await this.prisma.withTenant({ tenantId, userId }, (tx) =>
        tx.auditLog.create({
          data: {
            tenantId,
            actorUserId: userId,
            action,
            entityType: 'session',
            ipAddress: meta.ip,
          },
        }),
      );
    } catch (err) {
      this.logger.error(
        `Failed to write audit entry ${action}`,
        err instanceof Error ? err.stack : err,
      );
    }
  }
}
