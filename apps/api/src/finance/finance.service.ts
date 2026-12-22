import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type {
  Expense,
  ExpenseCategory,
  FinanceSummary,
  Invoice,
  InvoiceStatus,
  Paginated,
} from '@nexus/shared';
import type { AuthContext, RequestMeta } from '../auth/auth.types.js';
import { Prisma } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';
import type { Tx } from '../prisma/prisma.service.js';

export interface InvoiceInput {
  customer: string;
  description: string;
  amountCents: number;
  status: InvoiceStatus;
  issuedOn: string;
  dueOn: string;
}
export interface ExpenseInput {
  description: string;
  vendor: string;
  category: ExpenseCategory;
  amountCents: number;
  spentOn: string;
}
export interface ListInvoicesQuery {
  search?: string;
  status?: InvoiceStatus;
  limit: number;
  offset: number;
}

/** "YYYY-MM-DD" <-> Date columns. Dates are calendar days, never shifted by time zones. */
const toDate = (s: string) => new Date(`${s}T00:00:00.000Z`);
const day = (d: Date) => d.toISOString().slice(0, 10);
const todayUtc = () => day(new Date());
const plusDays = (s: string, n: number) => day(new Date(toDate(s).getTime() + n * 86_400_000));

type InvoiceRow = {
  id: string;
  number: string;
  customer: string;
  description: string;
  amountCents: number;
  status: string;
  issuedOn: Date;
  dueOn: Date;
  paidOn: Date | null;
};

const toInvoice = (r: InvoiceRow): Invoice => ({
  id: r.id,
  number: r.number,
  customer: r.customer,
  description: r.description,
  amountCents: r.amountCents,
  status: r.status as InvoiceStatus,
  issuedOn: day(r.issuedOn),
  dueOn: day(r.dueOn),
  paidOn: r.paidOn ? day(r.paidOn) : null,
  overdue: r.status === 'SENT' && day(r.dueOn) < todayUtc(),
});

const toExpense = (r: {
  id: string;
  description: string;
  vendor: string;
  category: string;
  amountCents: number;
  spentOn: Date;
}): Expense => ({
  id: r.id,
  description: r.description,
  vendor: r.vendor,
  category: r.category as ExpenseCategory,
  amountCents: r.amountCents,
  spentOn: day(r.spentOn),
});

@Injectable()
export class FinanceService {
  constructor(private readonly prisma: PrismaService) {}

  private ctx(auth: AuthContext) {
    return { tenantId: auth.tenantId as string, userId: auth.userId };
  }

  private audit(
    tx: Tx,
    auth: AuthContext,
    meta: RequestMeta,
    action: string,
    entityType: 'invoice' | 'expense',
    entityId: string,
    metadata: Prisma.InputJsonObject,
  ) {
    return tx.auditLog.create({
      data: {
        tenantId: auth.tenantId as string,
        actorUserId: auth.userId,
        action,
        entityType,
        entityId,
        ipAddress: meta.ip,
        metadata,
      },
    });
  }

  summary(auth: AuthContext): Promise<FinanceSummary> {
    return this.prisma.withTenant(this.ctx(auth), async (tx) => {
      const sum = (where: Prisma.InvoiceWhereInput) =>
        tx.invoice.aggregate({ where, _sum: { amountCents: true } });
      const [paid, outstanding, overdue, expenses] = await Promise.all([
        sum({ status: 'PAID' }),
        sum({ status: 'SENT' }),
        sum({ status: 'SENT', dueOn: { lt: toDate(todayUtc()) } }),
        tx.expense.aggregate({ _sum: { amountCents: true } }),
      ]);
      const paidCents = paid._sum.amountCents ?? 0;
      const expensesCents = expenses._sum.amountCents ?? 0;
      return {
        paidCents,
        outstandingCents: outstanding._sum.amountCents ?? 0,
        overdueCents: overdue._sum.amountCents ?? 0,
        expensesCents,
        netCents: paidCents - expensesCents,
      };
    });
  }

  // ---- invoices ----

  listInvoices(auth: AuthContext, q: ListInvoicesQuery): Promise<Paginated<Invoice>> {
    return this.prisma.withTenant(this.ctx(auth), async (tx) => {
      const where: Prisma.InvoiceWhereInput = {};
      if (q.status) where.status = q.status;
      const term = q.search?.trim();
      if (term) {
        where.OR = [
          { customer: { contains: term, mode: 'insensitive' } },
          { number: { contains: term, mode: 'insensitive' } },
        ];
      }
      const [total, rows] = await Promise.all([
        tx.invoice.count({ where }),
        tx.invoice.findMany({
          where,
          orderBy: [{ issuedOn: 'desc' }, { number: 'desc' }],
          take: q.limit,
          skip: q.offset,
        }),
      ]);
      return { items: rows.map(toInvoice), total, limit: q.limit, offset: q.offset };
    });
  }

  private async nextNumber(tx: Tx): Promise<string> {
    const last = await tx.invoice.findFirst({
      where: { number: { startsWith: 'INV-' } },
      orderBy: { number: 'desc' },
      select: { number: true },
    });
    const n = last ? Number.parseInt(last.number.slice(4), 10) || 0 : 0;
    return `INV-${String(n + 1).padStart(4, '0')}`;
  }

  createInvoice(auth: AuthContext, input: InvoiceInput, meta: RequestMeta): Promise<Invoice> {
    if (input.dueOn < input.issuedOn) {
      throw new BadRequestException('The due date cannot be before the issue date');
    }
    return this.prisma
      .withTenant(this.ctx(auth), async (tx) => {
        const row = await tx.invoice.create({
          data: {
            tenantId: auth.tenantId as string,
            number: await this.nextNumber(tx),
            customer: input.customer,
            description: input.description,
            amountCents: input.amountCents,
            status: input.status,
            issuedOn: toDate(input.issuedOn),
            dueOn: toDate(input.dueOn),
            paidOn: input.status === 'PAID' ? toDate(todayUtc()) : null,
          },
        });
        await this.audit(tx, auth, meta, 'finance.invoice.created', 'invoice', row.id, {
          number: row.number,
          customer: row.customer,
          amountCents: row.amountCents,
        });
        return toInvoice(row);
      })
      .catch((err: unknown) => {
        // Two people creating at the same instant can pick the same number; ask to retry.
        if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
          throw new ConflictException(
            'Another invoice was created at the same time. Please try again.',
          );
        }
        throw err;
      });
  }

  updateInvoice(
    auth: AuthContext,
    id: string,
    input: Partial<InvoiceInput>,
    meta: RequestMeta,
  ): Promise<Invoice> {
    return this.prisma.withTenant(this.ctx(auth), async (tx) => {
      const before = await tx.invoice.findUnique({ where: { id } });
      if (!before) throw new NotFoundException('Invoice not found');
      const issuedOn = input.issuedOn ?? day(before.issuedOn);
      const dueOn = input.dueOn ?? day(before.dueOn);
      if (dueOn < issuedOn)
        throw new BadRequestException('The due date cannot be before the issue date');
      const status = (input.status ?? before.status) as InvoiceStatus;
      const row = await tx.invoice.update({
        where: { id },
        data: {
          ...(input.customer !== undefined && { customer: input.customer }),
          ...(input.description !== undefined && { description: input.description }),
          ...(input.amountCents !== undefined && { amountCents: input.amountCents }),
          status,
          issuedOn: toDate(issuedOn),
          dueOn: toDate(dueOn),
          // The paid date is set when an invoice becomes paid and cleared when it stops being paid.
          paidOn: status === 'PAID' ? (before.paidOn ?? toDate(todayUtc())) : null,
        },
      });
      const prev = toInvoice(before);
      const next = toInvoice(row);
      const changed = (Object.keys(input) as (keyof InvoiceInput)[]).filter(
        (k) => input[k] !== prev[k],
      );
      if (changed.length > 0) {
        await this.audit(tx, auth, meta, 'finance.invoice.updated', 'invoice', id, {
          number: next.number,
          changed,
        });
      }
      return next;
    });
  }

  removeInvoice(auth: AuthContext, id: string, meta: RequestMeta): Promise<void> {
    return this.prisma.withTenant(this.ctx(auth), async (tx) => {
      const before = await tx.invoice.findUnique({ where: { id } });
      if (!before) throw new NotFoundException('Invoice not found');
      if (before.status !== 'DRAFT' && before.status !== 'VOID') {
        throw new ConflictException('Only draft or void invoices can be deleted. Void it instead.');
      }
      await tx.invoice.delete({ where: { id } });
      await this.audit(tx, auth, meta, 'finance.invoice.deleted', 'invoice', id, {
        number: before.number,
      });
    });
  }

  // ---- expenses ----

  listExpenses(
    auth: AuthContext,
    q: { limit: number; offset: number },
  ): Promise<Paginated<Expense>> {
    return this.prisma.withTenant(this.ctx(auth), async (tx) => {
      const [total, rows] = await Promise.all([
        tx.expense.count(),
        tx.expense.findMany({
          orderBy: [{ spentOn: 'desc' }, { createdAt: 'desc' }],
          take: q.limit,
          skip: q.offset,
        }),
      ]);
      return { items: rows.map(toExpense), total, limit: q.limit, offset: q.offset };
    });
  }

  createExpense(auth: AuthContext, input: ExpenseInput, meta: RequestMeta): Promise<Expense> {
    return this.prisma.withTenant(this.ctx(auth), async (tx) => {
      const row = await tx.expense.create({
        data: {
          tenantId: auth.tenantId as string,
          description: input.description,
          vendor: input.vendor,
          category: input.category,
          amountCents: input.amountCents,
          spentOn: toDate(input.spentOn),
        },
      });
      await this.audit(tx, auth, meta, 'finance.expense.created', 'expense', row.id, {
        description: row.description,
        amountCents: row.amountCents,
      });
      return toExpense(row);
    });
  }

  updateExpense(
    auth: AuthContext,
    id: string,
    input: Partial<ExpenseInput>,
    meta: RequestMeta,
  ): Promise<Expense> {
    return this.prisma.withTenant(this.ctx(auth), async (tx) => {
      const before = await tx.expense.findUnique({ where: { id } });
      if (!before) throw new NotFoundException('Expense not found');
      const row = await tx.expense.update({
        where: { id },
        data: { ...input, spentOn: input.spentOn ? toDate(input.spentOn) : undefined },
      });
      const prev = toExpense(before);
      const next = toExpense(row);
      const changed = (Object.keys(input) as (keyof ExpenseInput)[]).filter(
        (k) => input[k] !== prev[k],
      );
      if (changed.length > 0) {
        await this.audit(tx, auth, meta, 'finance.expense.updated', 'expense', id, {
          description: next.description,
          changed,
        });
      }
      return next;
    });
  }

  removeExpense(auth: AuthContext, id: string, meta: RequestMeta): Promise<void> {
    return this.prisma.withTenant(this.ctx(auth), async (tx) => {
      const before = await tx.expense.findUnique({ where: { id } });
      if (!before) throw new NotFoundException('Expense not found');
      await tx.expense.delete({ where: { id } });
      await this.audit(tx, auth, meta, 'finance.expense.deleted', 'expense', id, {
        description: before.description,
        amountCents: before.amountCents,
      });
    });
  }

  /** Default dates for new invoices: issued today, due in 30 days. */
  static defaultDates() {
    const issuedOn = todayUtc();
    return { issuedOn, dueOn: plusDays(issuedOn, 30) };
  }
}
