import { Injectable, NotFoundException } from '@nestjs/common';
import type {
  DocumentCategory,
  DocumentDetail,
  DocumentStatus,
  DocumentSummary,
  Paginated,
} from '@nexus/shared';
import type { AuthContext, RequestMeta } from '../auth/auth.types.js';
import { PrismaService } from '../prisma/prisma.service.js';

export interface DocumentInput {
  title: string;
  category: DocumentCategory;
  status: DocumentStatus;
  body: string;
}
export interface ListDocumentsQuery {
  search?: string;
  category?: DocumentCategory;
  status?: DocumentStatus;
  limit: number;
  offset: number;
}

type Row = {
  id: string;
  title: string;
  category: string;
  status: string;
  author: { name: string } | null;
  createdAt: Date;
  updatedAt: Date;
};

const toSummary = (r: Row): DocumentSummary => ({
  id: r.id,
  title: r.title,
  category: r.category as DocumentCategory,
  status: r.status as DocumentStatus,
  authorName: r.author?.name ?? null,
  createdAt: r.createdAt.toISOString(),
  updatedAt: r.updatedAt.toISOString(),
});

const withAuthor = { author: { select: { name: true } } } as const;

@Injectable()
export class DocumentsService {
  constructor(private readonly prisma: PrismaService) {}

  private ctx(auth: AuthContext) {
    return { tenantId: auth.tenantId as string, userId: auth.userId };
  }

  /** Metadata only (no body), so listing stays fast however long the documents are. Archived ones are hidden unless asked for. */
  list(auth: AuthContext, q: ListDocumentsQuery): Promise<Paginated<DocumentSummary>> {
    return this.prisma.withTenant(this.ctx(auth), async (tx) => {
      const where = {
        ...(q.category && { category: q.category }),
        status: q.status ?? { not: 'ARCHIVED' },
        ...(q.search?.trim() && {
          title: { contains: q.search.trim(), mode: 'insensitive' as const },
        }),
      };
      const [total, rows] = await Promise.all([
        tx.document.count({ where }),
        tx.document.findMany({
          where,
          orderBy: [{ updatedAt: 'desc' }, { id: 'asc' }],
          take: q.limit,
          skip: q.offset,
          select: {
            id: true,
            title: true,
            category: true,
            status: true,
            createdAt: true,
            updatedAt: true,
            ...withAuthor,
          },
        }),
      ]);
      return { items: rows.map(toSummary), total, limit: q.limit, offset: q.offset };
    });
  }

  get(auth: AuthContext, id: string): Promise<DocumentDetail> {
    return this.prisma.withTenant(this.ctx(auth), async (tx) => {
      const row = await tx.document.findUnique({ where: { id }, include: withAuthor });
      if (!row) throw new NotFoundException('Document not found');
      return { ...toSummary(row), body: row.body };
    });
  }

  create(auth: AuthContext, input: DocumentInput, meta: RequestMeta): Promise<DocumentDetail> {
    return this.prisma.withTenant(this.ctx(auth), async (tx) => {
      const row = await tx.document.create({
        data: { ...input, tenantId: auth.tenantId as string, authorId: auth.userId },
        include: withAuthor,
      });
      await tx.auditLog.create({
        data: {
          tenantId: auth.tenantId as string,
          actorUserId: auth.userId,
          action: 'document.created',
          entityType: 'document',
          entityId: row.id,
          ipAddress: meta.ip,
          metadata: { title: row.title, category: row.category },
        },
      });
      return { ...toSummary(row), body: row.body };
    });
  }

  update(
    auth: AuthContext,
    id: string,
    input: Partial<DocumentInput>,
    meta: RequestMeta,
  ): Promise<DocumentDetail> {
    return this.prisma.withTenant(this.ctx(auth), async (tx) => {
      const before = await tx.document.findUnique({ where: { id } });
      if (!before) throw new NotFoundException('Document not found');
      const row = await tx.document.update({ where: { id }, data: input, include: withAuthor });
      // Which fields changed is logged, never the document text itself.
      const changed = (Object.keys(input) as (keyof DocumentInput)[]).filter(
        (k) => input[k] !== before[k],
      );
      if (changed.length > 0) {
        await tx.auditLog.create({
          data: {
            tenantId: auth.tenantId as string,
            actorUserId: auth.userId,
            action: 'document.updated',
            entityType: 'document',
            entityId: id,
            ipAddress: meta.ip,
            metadata: { title: row.title, changed },
          },
        });
      }
      return { ...toSummary(row), body: row.body };
    });
  }

  remove(auth: AuthContext, id: string, meta: RequestMeta): Promise<void> {
    return this.prisma.withTenant(this.ctx(auth), async (tx) => {
      const before = await tx.document.findUnique({ where: { id } });
      if (!before) throw new NotFoundException('Document not found');
      await tx.document.delete({ where: { id } });
      await tx.auditLog.create({
        data: {
          tenantId: auth.tenantId as string,
          actorUserId: auth.userId,
          action: 'document.deleted',
          entityType: 'document',
          entityId: id,
          ipAddress: meta.ip,
          metadata: { title: before.title },
        },
      });
    });
  }
}
