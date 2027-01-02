import { ForbiddenException, Injectable } from '@nestjs/common';
import type { DashboardMonth, DashboardResponse } from '@nexus/shared';
import { AuditService } from '../audit/audit.service.js';
import type { AuthContext } from '../auth/auth.types.js';
import { hasPermission } from '../auth/permissions.js';
import { CrmService } from '../crm/crm.service.js';
import { FinanceService } from '../finance/finance.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

const LIST_SIZE = 5;
const MONTHS = 6;
const day = (d: Date) => d.toISOString().slice(0, 10);

/** Read-only overview built from the other modules. Each section respects the member's role. */
@Injectable()
export class DashboardService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly finance: FinanceService,
    private readonly crm: CrmService,
    private readonly audit: AuditService,
  ) {}

  async get(auth: AuthContext): Promise<DashboardResponse> {
    const permissions = await this.permissionsOf(auth);
    const can = (p: string) => hasPermission(permissions, p);

    // One section after another: a single page load should not take several pool connections.
    return {
      finance: can('finance:read') ? await this.financeSection(auth) : null,
      crm: can('crm:read') ? await this.crm.summary(auth) : null,
      projects: can('projects:read') ? await this.projectsSection(auth) : null,
      team: can('users:read') ? await this.teamSection(auth) : null,
      activity: can('audit:read')
        ? (await this.audit.list(auth, { limit: LIST_SIZE })).items
        : null,
    };
  }

  /** The page is open to every member, so membership is checked here instead of by a permission. */
  private async permissionsOf(auth: AuthContext): Promise<string[]> {
    const tenantId = auth.tenantId;
    if (!tenantId) throw new ForbiddenException('Select an organization first');
    const membership = await this.prisma.withTenant({ tenantId, userId: auth.userId }, (tx) =>
      tx.membership.findUnique({
        where: { tenantId_userId: { tenantId, userId: auth.userId } },
        include: { role: true },
      }),
    );
    if (!membership || membership.status !== 'ACTIVE') {
      throw new ForbiddenException('No access to this organization');
    }
    return membership.role.permissions;
  }

  private async financeSection(auth: AuthContext): Promise<DashboardResponse['finance']> {
    const summary = await this.finance.summary(auth);
    const now = new Date();
    const monthStart = (offset: number) =>
      new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + offset, 1));
    const window = { gte: monthStart(1 - MONTHS), lt: monthStart(1) };
    const overdueWhere = { status: 'SENT', dueOn: { lt: new Date(`${day(now)}T00:00:00.000Z`) } };

    return this.prisma.withTenant(
      { tenantId: auth.tenantId as string, userId: auth.userId },
      async (tx) => {
        // Grouped by day in the database, so the result stays small however many rows exist.
        const paid = await tx.invoice.groupBy({
          by: ['paidOn'],
          where: { status: 'PAID', paidOn: window },
          _sum: { amountCents: true },
        });
        const spent = await tx.expense.groupBy({
          by: ['spentOn'],
          where: { spentOn: window },
          _sum: { amountCents: true },
        });

        const months: DashboardMonth[] = Array.from({ length: MONTHS }, (_, i) => ({
          month: day(monthStart(i + 1 - MONTHS)).slice(0, 7),
          revenueCents: 0,
          expensesCents: 0,
        }));
        const byMonth = new Map(months.map((m) => [m.month, m]));
        for (const g of paid) {
          const m = g.paidOn && byMonth.get(day(g.paidOn).slice(0, 7));
          if (m) m.revenueCents += g._sum.amountCents ?? 0;
        }
        for (const g of spent) {
          const m = byMonth.get(day(g.spentOn).slice(0, 7));
          if (m) m.expensesCents += g._sum.amountCents ?? 0;
        }

        const overdueCount = await tx.invoice.count({ where: overdueWhere });
        const rows = await tx.invoice.findMany({
          where: overdueWhere,
          orderBy: [{ dueOn: 'asc' }, { number: 'asc' }],
          take: LIST_SIZE,
        });
        return {
          summary,
          months,
          overdueCount,
          overdueInvoices: rows.map((r) => ({
            id: r.id,
            number: r.number,
            customer: r.customer,
            description: r.description,
            amountCents: r.amountCents,
            status: 'SENT' as const,
            issuedOn: day(r.issuedOn),
            dueOn: day(r.dueOn),
            paidOn: null,
            overdue: true,
          })),
        };
      },
    );
  }

  private projectsSection(auth: AuthContext): Promise<DashboardResponse['projects']> {
    const today = day(new Date());
    return this.prisma.withTenant(
      { tenantId: auth.tenantId as string, userId: auth.userId },
      async (tx) => {
        // Task numbers cover active projects only: paused and archived work is not "open".
        const inActive = { project: { status: 'ACTIVE' } };
        const open = { ...inActive, status: { not: 'DONE' } };
        const activeCount = await tx.project.count({ where: { status: 'ACTIVE' } });
        const openTasks = await tx.task.count({ where: open });
        const doneTasks = await tx.task.count({ where: { ...inActive, status: 'DONE' } });
        const overdueTasks = await tx.task.count({
          where: { ...open, dueDate: { lt: new Date(`${today}T00:00:00.000Z`) } },
        });
        const urgentTasks = await tx.task.count({ where: { ...open, priority: 'URGENT' } });

        const rows = await tx.project.findMany({
          where: { status: 'ACTIVE' },
          orderBy: [{ dueDate: { sort: 'asc', nulls: 'last' } }, { createdAt: 'asc' }],
          take: LIST_SIZE,
        });
        const counts = await tx.task.groupBy({
          by: ['projectId', 'status'],
          where: { projectId: { in: rows.map((r) => r.id) } },
          _count: { _all: true },
        });
        const upcoming = rows.map((p) => {
          const own = counts.filter((c) => c.projectId === p.id);
          const dueDate = p.dueDate ? day(p.dueDate) : null;
          return {
            id: p.id,
            name: p.name,
            dueDate,
            taskCount: own.reduce((sum, c) => sum + c._count._all, 0),
            doneCount: own.find((c) => c.status === 'DONE')?._count._all ?? 0,
            overdue: dueDate !== null && dueDate < today,
          };
        });
        return { activeCount, openTasks, doneTasks, overdueTasks, urgentTasks, upcoming };
      },
    );
  }

  private teamSection(auth: AuthContext): Promise<DashboardResponse['team']> {
    const tenantId = auth.tenantId as string;
    return this.prisma.withTenant({ tenantId, userId: auth.userId }, async (tx) => ({
      members: await tx.membership.count({ where: { tenantId, status: 'ACTIVE' } }),
    }));
  }
}
