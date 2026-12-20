import { Injectable } from '@nestjs/common';
import type { AuditPage } from '@nexus/shared';
import type { AuthContext } from '../auth/auth.types.js';
import { PrismaService } from '../prisma/prisma.service.js';

export interface AuditQuery {
  action?: string;
  cursor?: string;
  limit: number;
}

@Injectable()
export class AuditService {
  constructor(private readonly prisma: PrismaService) {}

  /** Newest first. Keyset pagination on the id: stays fast and stable as new rows arrive. */
  async list(auth: AuthContext, q: AuditQuery): Promise<AuditPage> {
    const tenantId = auth.tenantId as string;
    const rows = await this.prisma.withTenant({ tenantId, userId: auth.userId }, (tx) =>
      tx.auditLog.findMany({
        where: {
          tenantId,
          ...(q.action ? { action: { startsWith: q.action } } : {}),
          ...(q.cursor ? { id: { lt: BigInt(q.cursor) } } : {}),
        },
        orderBy: { id: 'desc' },
        take: q.limit + 1,
      }),
    );
    const page = rows.slice(0, q.limit);

    // Names come from the global users table (not tenant-owned), looked up in one query.
    const actorIds = [...new Set(page.map((r) => r.actorUserId).filter((x): x is string => !!x))];
    const users = actorIds.length
      ? await this.prisma.client.user.findMany({
          where: { id: { in: actorIds } },
          select: { id: true, name: true },
        })
      : [];
    const names = new Map(users.map((u) => [u.id, u.name]));

    return {
      items: page.map((r) => ({
        id: r.id.toString(),
        action: r.action,
        entityType: r.entityType,
        entityId: r.entityId,
        actor: r.actorUserId
          ? { id: r.actorUserId, name: names.get(r.actorUserId) ?? 'Unknown' }
          : null,
        ipAddress: r.ipAddress,
        metadata: (r.metadata ?? {}) as Record<string, unknown>,
        createdAt: r.createdAt.toISOString(),
      })),
      nextCursor: rows.length > q.limit ? page[page.length - 1].id.toString() : null,
    };
  }
}
