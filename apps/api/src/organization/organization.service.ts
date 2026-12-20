import { Injectable, NotFoundException } from '@nestjs/common';
import type { OrganizationDetail } from '@nexus/shared';
import type { AuthContext, RequestMeta } from '../auth/auth.types.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { Tx } from '../prisma/prisma.service.js';

@Injectable()
export class OrganizationService {
  constructor(private readonly prisma: PrismaService) {}

  private ctx(auth: AuthContext) {
    return { tenantId: auth.tenantId as string, userId: auth.userId };
  }

  private async detail(tx: Tx, tenantId: string): Promise<OrganizationDetail> {
    const tenant = await tx.tenant.findUnique({ where: { id: tenantId } });
    if (!tenant) throw new NotFoundException('Organization not found');
    const memberCount = await tx.membership.count({ where: { status: 'ACTIVE' } });
    return {
      id: tenant.id,
      name: tenant.name,
      slug: tenant.slug,
      plan: tenant.plan,
      region: tenant.region,
      createdAt: tenant.createdAt.toISOString(),
      memberCount,
    };
  }

  get(auth: AuthContext): Promise<OrganizationDetail> {
    return this.prisma.withTenant(this.ctx(auth), (tx) => this.detail(tx, auth.tenantId as string));
  }

  /** Renames the organization. Plan, region and slug are not self-service. */
  update(
    auth: AuthContext,
    input: { name: string },
    meta: RequestMeta,
  ): Promise<OrganizationDetail> {
    const tenantId = auth.tenantId as string;
    return this.prisma.withTenant(this.ctx(auth), async (tx) => {
      const current = await tx.tenant.findUnique({ where: { id: tenantId } });
      if (!current) throw new NotFoundException('Organization not found');
      if (current.name !== input.name) {
        await tx.tenant.update({ where: { id: tenantId }, data: { name: input.name } });
        await tx.auditLog.create({
          data: {
            tenantId,
            actorUserId: auth.userId,
            action: 'tenant.updated',
            entityType: 'tenant',
            entityId: tenantId,
            ipAddress: meta.ip,
            metadata: { name: { from: current.name, to: input.name } },
          },
        });
      }
      return this.detail(tx, tenantId);
    });
  }
}
