import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import type {
  CrmContact,
  CrmContactDetail,
  CrmNote,
  CrmSegment,
  CrmSummary,
  Paginated,
} from '@nexus/shared';
import type { AuthContext, RequestMeta } from '../auth/auth.types.js';
import type { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { Tx } from '../prisma/prisma.service.js';
import { CRM_SEGMENTS } from './crm.constants.js';

export interface ContactInput {
  name: string;
  title: string;
  company: string;
  email: string;
  phone: string;
  segment: CrmSegment;
  stage: string;
  arr: number;
  ownerId: string | null;
}

export interface ListContactsQuery {
  search?: string;
  segment?: CrmSegment;
  limit: number;
  offset: number;
}

type ContactRow = {
  id: string;
  name: string;
  title: string;
  company: string;
  email: string;
  phone: string;
  segment: string;
  stage: string;
  arr: number;
  ownerId: string | null;
  owner: { name: string } | null;
  createdAt: Date;
  updatedAt: Date;
};

const withOwner = { owner: { select: { name: true } } } as const;

const toContact = (c: ContactRow): CrmContact => ({
  id: c.id,
  name: c.name,
  title: c.title,
  company: c.company,
  email: c.email,
  phone: c.phone,
  segment: c.segment as CrmSegment,
  stage: c.stage,
  arr: c.arr,
  ownerId: c.ownerId,
  ownerName: c.owner?.name ?? null,
  createdAt: c.createdAt.toISOString(),
  updatedAt: c.updatedAt.toISOString(),
});

const toNote = (n: {
  id: string;
  body: string;
  createdAt: Date;
  author: { name: string } | null;
}): CrmNote => ({
  id: n.id,
  body: n.body,
  authorName: n.author?.name ?? null,
  createdAt: n.createdAt.toISOString(),
});

@Injectable()
export class CrmService {
  constructor(private readonly prisma: PrismaService) {}

  private ctx(auth: AuthContext) {
    return { tenantId: auth.tenantId as string, userId: auth.userId };
  }

  list(auth: AuthContext, q: ListContactsQuery): Promise<Paginated<CrmContact>> {
    return this.prisma.withTenant(this.ctx(auth), async (tx) => {
      const where: Prisma.CrmContactWhereInput = {};
      if (q.segment) where.segment = q.segment;
      const term = q.search?.trim();
      if (term) {
        where.OR = [
          { name: { contains: term, mode: 'insensitive' } },
          { company: { contains: term, mode: 'insensitive' } },
          { email: { contains: term, mode: 'insensitive' } },
        ];
      }
      const [total, rows] = await Promise.all([
        tx.crmContact.count({ where }),
        tx.crmContact.findMany({
          where,
          orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
          take: q.limit,
          skip: q.offset,
          include: withOwner,
        }),
      ]);
      return { items: rows.map(toContact), total, limit: q.limit, offset: q.offset };
    });
  }

  summary(auth: AuthContext): Promise<CrmSummary> {
    return this.prisma.withTenant(this.ctx(auth), async (tx) => {
      const groups = await tx.crmContact.groupBy({
        by: ['segment'],
        _count: { _all: true },
        _sum: { arr: true },
      });
      const bySegment = Object.fromEntries(CRM_SEGMENTS.map((s) => [s, 0])) as Record<
        CrmSegment,
        number
      >;
      let contacts = 0;
      let totalArr = 0;
      for (const g of groups) {
        bySegment[g.segment as CrmSegment] = g._count._all;
        contacts += g._count._all;
        totalArr += g._sum.arr ?? 0;
      }
      return { contacts, totalArr, bySegment };
    });
  }

  get(auth: AuthContext, id: string): Promise<CrmContactDetail> {
    return this.prisma.withTenant(this.ctx(auth), async (tx) => {
      const row = await tx.crmContact.findUnique({
        where: { id },
        include: {
          ...withOwner,
          notes: {
            orderBy: { createdAt: 'desc' },
            take: 100,
            include: { author: { select: { name: true } } },
          },
        },
      });
      if (!row) throw new NotFoundException('Contact not found');
      return { ...toContact(row), notes: row.notes.map(toNote) };
    });
  }

  /** The owner must be an active member of this organization (RLS hides other tenants' rows). */
  private async assertOwner(tx: Tx, ownerId: string | null) {
    if (!ownerId) return;
    const m = await tx.membership.findFirst({ where: { userId: ownerId, status: 'ACTIVE' } });
    if (!m)
      throw new BadRequestException('The owner must be an active member of this organization');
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
        entityType: 'crm_contact',
        entityId,
        ipAddress: meta.ip,
        metadata,
      },
    });
  }

  create(auth: AuthContext, input: ContactInput, meta: RequestMeta): Promise<CrmContact> {
    return this.prisma.withTenant(this.ctx(auth), async (tx) => {
      await this.assertOwner(tx, input.ownerId);
      const row = await tx.crmContact.create({
        data: { ...input, tenantId: auth.tenantId as string },
        include: withOwner,
      });
      await this.audit(tx, auth, meta, 'crm.contact.created', row.id, {
        name: row.name,
        company: row.company,
      });
      return toContact(row);
    });
  }

  update(
    auth: AuthContext,
    id: string,
    input: Partial<ContactInput>,
    meta: RequestMeta,
  ): Promise<CrmContact> {
    return this.prisma.withTenant(this.ctx(auth), async (tx) => {
      const before = await tx.crmContact.findUnique({ where: { id } });
      if (!before) throw new NotFoundException('Contact not found');
      if (input.ownerId !== undefined) await this.assertOwner(tx, input.ownerId);
      const row = await tx.crmContact.update({ where: { id }, data: input, include: withOwner });
      const changed = Object.keys(input).filter(
        (k) => (input as Record<string, unknown>)[k] !== (before as Record<string, unknown>)[k],
      );
      if (changed.length > 0) {
        await this.audit(tx, auth, meta, 'crm.contact.updated', id, { name: row.name, changed });
      }
      return toContact(row);
    });
  }

  remove(auth: AuthContext, id: string, meta: RequestMeta): Promise<void> {
    return this.prisma.withTenant(this.ctx(auth), async (tx) => {
      const before = await tx.crmContact.findUnique({ where: { id } });
      if (!before) throw new NotFoundException('Contact not found');
      await tx.crmContact.delete({ where: { id } });
      await this.audit(tx, auth, meta, 'crm.contact.deleted', id, {
        name: before.name,
        company: before.company,
      });
    });
  }

  addNote(auth: AuthContext, id: string, body: string): Promise<CrmNote> {
    return this.prisma.withTenant(this.ctx(auth), async (tx) => {
      const contact = await tx.crmContact.findUnique({ where: { id }, select: { id: true } });
      if (!contact) throw new NotFoundException('Contact not found');
      const note = await tx.crmNote.create({
        data: { tenantId: auth.tenantId as string, contactId: id, authorId: auth.userId, body },
        include: { author: { select: { name: true } } },
      });
      return toNote(note);
    });
  }
}
