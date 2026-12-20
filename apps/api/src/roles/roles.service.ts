import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { RoleDetail } from '@nexus/shared';
import type { AuthContext, RequestMeta } from '../auth/auth.types.js';
import { canGrant } from '../auth/permissions.js';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { Tx } from '../prisma/prisma.service.js';

export interface RoleInput {
  name: string;
  description: string;
  permissions: string[];
}

const toDetail = (r: {
  id: string;
  name: string;
  description: string;
  permissions: string[];
  isSystem: boolean;
  _count: { memberships: number };
}): RoleDetail => ({
  id: r.id,
  name: r.name,
  description: r.description,
  permissions: r.permissions,
  isSystem: r.isSystem,
  memberCount: r._count.memberships,
});

@Injectable()
export class RolesService {
  constructor(private readonly prisma: PrismaService) {}

  private ctx(auth: AuthContext) {
    return { tenantId: auth.tenantId as string, userId: auth.userId };
  }

  list(auth: AuthContext): Promise<RoleDetail[]> {
    return this.prisma.withTenant(this.ctx(auth), async (tx) => {
      const rows = await tx.role.findMany({
        orderBy: [{ isSystem: 'desc' }, { name: 'asc' }],
        include: { _count: { select: { memberships: true } } },
      });
      return rows.map(toDetail);
    });
  }

  async create(auth: AuthContext, input: RoleInput, meta: RequestMeta): Promise<RoleDetail> {
    const tenantId = auth.tenantId as string;
    try {
      return await this.prisma.withTenant(this.ctx(auth), async (tx) => {
        await this.assertMayGrant(tx, auth, input.permissions);
        const role = await tx.role.create({
          data: { tenantId, ...input, isSystem: false },
          include: { _count: { select: { memberships: true } } },
        });
        await this.audit(tx, auth, meta, 'role.created', role.id, { name: role.name });
        return toDetail(role);
      });
    } catch (err) {
      throw this.nameClash(err);
    }
  }

  async update(
    auth: AuthContext,
    id: string,
    input: RoleInput,
    meta: RequestMeta,
  ): Promise<RoleDetail> {
    const tenantId = auth.tenantId as string;
    try {
      return await this.prisma.withTenant(this.ctx(auth), async (tx) => {
        const existing = await tx.role.findUnique({ where: { tenantId_id: { tenantId, id } } });
        if (!existing) throw new NotFoundException('Role not found');
        if (existing.isSystem) throw new ForbiddenException('Built-in roles cannot be changed');
        // You must hold everything the role has now AND everything it will have.
        await this.assertMayGrant(tx, auth, [...existing.permissions, ...input.permissions]);
        const role = await tx.role.update({
          where: { tenantId_id: { tenantId, id } },
          data: input,
          include: { _count: { select: { memberships: true } } },
        });
        await this.audit(tx, auth, meta, 'role.updated', id, {
          name: role.name,
          before: existing.permissions,
          after: role.permissions,
        });
        return toDetail(role);
      });
    } catch (err) {
      throw this.nameClash(err);
    }
  }

  async remove(auth: AuthContext, id: string, meta: RequestMeta): Promise<void> {
    const tenantId = auth.tenantId as string;
    try {
      await this.prisma.withTenant(this.ctx(auth), async (tx) => {
        const existing = await tx.role.findUnique({
          where: { tenantId_id: { tenantId, id } },
          include: { _count: { select: { memberships: true } } },
        });
        if (!existing) throw new NotFoundException('Role not found');
        if (existing.isSystem) throw new ForbiddenException('Built-in roles cannot be deleted');
        await this.assertMayGrant(tx, auth, existing.permissions);
        if (existing._count.memberships > 0) {
          throw new ConflictException('Move its members to another role first');
        }
        await tx.role.delete({ where: { tenantId_id: { tenantId, id } } });
        await this.audit(tx, auth, meta, 'role.deleted', id, { name: existing.name });
      });
    } catch (err) {
      // A pending invitation still points at the role (foreign key).
      if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2003') {
        throw new ConflictException('Revoke pending invitations for this role first');
      }
      throw err;
    }
  }

  /** Nobody can create or edit a role holding access they do not have themselves. */
  private async assertMayGrant(tx: Tx, auth: AuthContext, permissions: string[]): Promise<void> {
    const tenantId = auth.tenantId as string;
    const me = await tx.membership.findUnique({
      where: { tenantId_userId: { tenantId, userId: auth.userId } },
      include: { role: true },
    });
    if (!canGrant(me?.role.permissions ?? [], permissions)) {
      throw new ForbiddenException('You cannot give a role more access than you have');
    }
  }

  private audit(
    tx: Tx,
    auth: AuthContext,
    meta: RequestMeta,
    action: string,
    entityId: string,
    metadata: Prisma.InputJsonObject,
  ) {
    return tx.auditLog.create({
      data: {
        tenantId: auth.tenantId as string,
        actorUserId: auth.userId,
        action,
        entityType: 'role',
        entityId,
        ipAddress: meta.ip,
        metadata,
      },
    });
  }

  private nameClash(err: unknown): unknown {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
      return new ConflictException('A role with that name already exists');
    }
    return err;
  }
}
