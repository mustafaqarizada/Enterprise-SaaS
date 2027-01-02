import { useQuery } from '@tanstack/react-query';
import type { CrmSegment, DashboardMonth, DashboardResponse } from '@nexus/shared';
import {
  ArrowUpRight,
  CheckCircle2,
  Flag,
  Receipt,
  RefreshCw,
  TrendingUp,
  Users,
  UsersRound,
  type LucideIcon,
} from 'lucide-react';
import { PageId, TenantContext } from '../types';
import { EmptyPanel, ErrorPanel, LoadingRows } from '../components/ui/QueryStates';
import { dashboardApi } from '../lib/dashboardApi';
import { formatDay, money } from '../lib/financeApi';

const CARD =
  'bg-surface-container-lowest rounded-xl p-space-md shadow-xs border border-surface-container/70';
const LINK = 'text-label-sm text-primary hover:underline flex items-center gap-0.5 cursor-pointer';

const SEGMENTS: { key: CrmSegment; label: string; color: string }[] = [
  { key: 'ENTERPRISE', label: 'Enterprise', color: 'bg-primary' },
  { key: 'PARTNER', label: 'Partner', color: 'bg-tertiary-container' },
  { key: 'LEAD', label: 'Lead', color: 'bg-secondary' },
  { key: 'AT_RISK', label: 'At risk', color: 'bg-rose-500' },
];

const number = (n: number) => n.toLocaleString('en-US');
const percent = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0);
const monthLabel = (month: string) =>
  new Date(`${month}-01T00:00:00Z`).toLocaleDateString('en-US', {
    month: 'short',
    timeZone: 'UTC',
  });

export function DashboardPage({
  activeTenant,
  onNavigate,
}: {
  activeTenant: TenantContext;
  onNavigate: (page: PageId) => void;
}) {
  const query = useQuery({
    queryKey: ['dashboard', activeTenant.id],
    queryFn: dashboardApi.get,
    // Totals change whenever another page saves something, so always re-read on visit.
    refetchOnMount: 'always',
  });

  return (
    <div className="space-y-space-lg">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-space-md">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-headline-lg text-on-surface font-semibold">Executive Overview</h1>
            <span className="px-2.5 py-0.5 rounded-full bg-surface-container-high text-on-surface-variant text-micro-badge">
              {activeTenant.name}
            </span>
          </div>
          <p className="text-body-sm text-on-surface-variant mt-1">
            Revenue, customers, delivery and recent activity for your organization.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void query.refetch()}
          disabled={query.isFetching}
          className="self-start h-9 px-3 rounded-xl bg-surface-container-lowest border border-surface-container text-on-surface hover:bg-surface-container-low text-label-sm font-medium flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
        >
          <RefreshCw
            className={`w-3.5 h-3.5 ${query.isFetching ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          Refresh
        </button>
      </div>

      {query.isPending ? (
        <LoadingRows rows={6} />
      ) : query.isError ? (
        <ErrorPanel message={query.error.message} onRetry={() => void query.refetch()} />
      ) : (
        <Overview data={query.data} onNavigate={onNavigate} />
      )}
    </div>
  );
}

function Overview({
  data,
  onNavigate,
}: {
  data: DashboardResponse;
  onNavigate: (page: PageId) => void;
}) {
  const { finance, crm, projects, team, activity } = data;
  const totalTasks = projects ? projects.openTasks + projects.doneTasks : 0;

  return (
    <>
      <section
        aria-label="Key figures"
        className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-space-md"
      >
        {finance && (
          <Kpi
            label="Revenue collected"
            icon={TrendingUp}
            value={money(finance.summary.paidCents)}
            note={`Net after expenses ${money(finance.summary.netCents)}`}
            onClick={() => onNavigate('finance')}
          />
        )}
        {finance && (
          <Kpi
            label="Awaiting payment"
            icon={Receipt}
            value={money(finance.summary.outstandingCents)}
            note={`${number(finance.overdueCount)} overdue · ${money(finance.summary.overdueCents)}`}
            onClick={() => onNavigate('finance')}
          />
        )}
        {crm && (
          <Kpi
            label="CRM contacts"
            icon={Users}
            value={number(crm.contacts)}
            note={`ARR $${number(crm.totalArr)}`}
            onClick={() => onNavigate('crm')}
          />
        )}
        {projects && (
          <Kpi
            label="Active projects"
            icon={Flag}
            value={number(projects.activeCount)}
            note={`${number(projects.urgentTasks)} urgent tasks`}
            onClick={() => onNavigate('projects')}
          />
        )}
        {projects && (
          <Kpi
            label="Open tasks"
            icon={CheckCircle2}
            value={number(projects.openTasks)}
            note={`${number(projects.overdueTasks)} overdue · ${percent(projects.doneTasks, totalTasks)}% done`}
            onClick={() => onNavigate('projects')}
          />
        )}
        {team && (
          <Kpi
            label="Team members"
            icon={UsersRound}
            value={number(team.members)}
            note="Active in this organization"
            onClick={() => onNavigate('users')}
          />
        )}
      </section>

      {(finance || crm) && (
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-space-md">
          {finance && (
            <div className={`${CARD} ${crm ? 'lg:col-span-8' : 'lg:col-span-12'}`}>
              <h2 className="text-headline-sm text-on-surface font-semibold">
                Revenue &amp; Expenses
              </h2>
              <p className="text-body-sm text-on-surface-variant mb-4">
                Paid invoices and recorded expenses, last six months.
              </p>
              <TrendChart months={finance.months} />
            </div>
          )}
          {crm && (
            <div className={`${CARD} ${finance ? 'lg:col-span-4' : 'lg:col-span-12'}`}>
              <CardTitle title="Customer Mix" action="Open CRM" onClick={() => onNavigate('crm')} />
              {crm.contacts === 0 ? (
                <EmptyPanel title="No contacts yet">Add contacts in CRM.</EmptyPanel>
              ) : (
                <ul className="space-y-3">
                  {SEGMENTS.map((s) => (
                    <li key={s.key}>
                      <div className="flex justify-between text-body-sm mb-1">
                        <span className="text-on-surface-variant">{s.label}</span>
                        <span className="font-mono-data text-on-surface">
                          {number(crm.bySegment[s.key])} ·{' '}
                          {percent(crm.bySegment[s.key], crm.contacts)}%
                        </span>
                      </div>
                      <Bar value={percent(crm.bySegment[s.key], crm.contacts)} color={s.color} />
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </section>
      )}

      <section className="grid grid-cols-1 lg:grid-cols-12 gap-space-md">
        {projects && (
          <div className={`${CARD} ${finance || activity ? 'lg:col-span-7' : 'lg:col-span-12'}`}>
            <CardTitle
              title="Upcoming Project Deadlines"
              action="Open projects"
              onClick={() => onNavigate('projects')}
            />
            {projects.upcoming.length === 0 ? (
              <EmptyPanel title="No active projects">Create one in Projects.</EmptyPanel>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead>
                    <tr className="text-label-sm text-on-surface-variant border-b border-surface-container">
                      <th className="py-2 px-2">Project</th>
                      <th className="py-2 px-2">Progress</th>
                      <th className="py-2 px-2">Due</th>
                      <th className="py-2 px-2 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-surface-container-low">
                    {projects.upcoming.map((p) => (
                      <tr key={p.id}>
                        <td className="py-3 px-2 text-label-md font-semibold">{p.name}</td>
                        <td className="py-3 px-2">
                          <div className="w-28">
                            <div className="text-[11px] font-mono-data mb-1">
                              {p.doneCount}/{p.taskCount} tasks
                            </div>
                            <Bar value={percent(p.doneCount, p.taskCount)} color="bg-primary" />
                          </div>
                        </td>
                        <td className="py-3 px-2 font-mono-data text-on-surface-variant whitespace-nowrap">
                          {p.dueDate ? formatDay(p.dueDate) : 'No date'}
                        </td>
                        <td className="py-3 px-2 text-right">
                          <span
                            className={`px-2 py-0.5 rounded-full text-micro-badge ${
                              p.overdue
                                ? 'bg-rose-50 text-rose-700'
                                : 'bg-surface-container-high text-on-surface'
                            }`}
                          >
                            {p.overdue ? 'Overdue' : 'Active'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {(finance || activity) && (
          <div
            className={`flex flex-col gap-space-md ${projects ? 'lg:col-span-5' : 'lg:col-span-12'}`}
          >
            {finance && (
              <div className={CARD}>
                <CardTitle
                  title="Overdue Invoices"
                  action="Open finance"
                  onClick={() => onNavigate('finance')}
                />
                {finance.overdueInvoices.length === 0 ? (
                  <EmptyPanel title="Nothing overdue" />
                ) : (
                  <ul className="space-y-2">
                    {finance.overdueInvoices.map((i) => (
                      <li
                        key={i.id}
                        className="p-2.5 rounded-lg bg-surface-container-low flex justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <p className="text-label-md font-semibold truncate">{i.customer}</p>
                          <p className="text-body-sm text-on-surface-variant">
                            {i.number} · due {formatDay(i.dueOn)}
                          </p>
                        </div>
                        <span className="font-mono-data font-semibold">{money(i.amountCents)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
            {activity && (
              <div className={CARD}>
                <CardTitle
                  title="Recent Activity"
                  action="Audit log"
                  onClick={() => onNavigate('audit-logs')}
                />
                {activity.length === 0 ? (
                  <EmptyPanel title="No activity yet" />
                ) : (
                  <ul className="space-y-3">
                    {activity.map((a) => (
                      <li key={a.id}>
                        <p className="text-body-sm">
                          <strong>{a.actor?.name ?? 'System'}</strong>{' '}
                          <span className="font-mono-data">{a.action}</span>
                        </p>
                        <time
                          dateTime={a.createdAt}
                          className="font-mono-data text-on-surface-variant text-[11px]"
                        >
                          {new Date(a.createdAt).toLocaleString('en-US')}
                        </time>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        )}
      </section>
    </>
  );
}

function Kpi({
  label,
  icon: Icon,
  value,
  note,
  onClick,
}: {
  label: string;
  icon: LucideIcon;
  value: string;
  note: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`${CARD} text-left hover:shadow-md transition-all cursor-pointer`}
    >
      <span className="flex items-center justify-between text-on-surface-variant mb-1.5">
        <span className="text-label-sm font-semibold">{label}</span>
        <Icon className="w-4 h-4 text-primary" aria-hidden="true" />
      </span>
      <span className="block text-headline-md font-bold text-on-surface tabular-nums break-words">
        {value}
      </span>
      <span className="block text-[11px] text-on-surface-variant mt-1">{note}</span>
    </button>
  );
}

function CardTitle({
  title,
  action,
  onClick,
}: {
  title: string;
  action: string;
  onClick: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-2 mb-3">
      <h2 className="text-headline-sm font-semibold text-on-surface">{title}</h2>
      <button type="button" onClick={onClick} className={LINK}>
        {action}
        <ArrowUpRight className="w-3.5 h-3.5" aria-hidden="true" />
      </button>
    </div>
  );
}

function Bar({ value, color }: { value: number; color: string }) {
  return (
    <div className="w-full bg-surface-container h-1.5 rounded-full overflow-hidden">
      <div className={`${color} h-full rounded-full`} style={{ width: `${value}%` }} />
    </div>
  );
}

/** Two bars per month. The table below the drawing gives screen readers the same numbers. */
function TrendChart({ months }: { months: DashboardMonth[] }) {
  const max = Math.max(0, ...months.flatMap((m) => [m.revenueCents, m.expensesCents]));
  if (max === 0) {
    return (
      <EmptyPanel title="No revenue or expenses yet">
        Paid invoices and expenses appear here.
      </EmptyPanel>
    );
  }
  const height = (v: number) => `${(v / max) * 100}%`;
  return (
    <figure>
      <div className="flex items-end gap-3 h-48" aria-hidden="true">
        {months.map((m) => (
          <div key={m.month} className="flex-1 h-full flex flex-col justify-end items-center gap-1">
            <div className="w-full flex-1 flex items-end justify-center gap-1">
              <div
                className="w-1/3 max-w-8 rounded-t bg-primary"
                style={{ height: height(m.revenueCents) }}
                title={`Revenue ${money(m.revenueCents)}`}
              />
              <div
                className="w-1/3 max-w-8 rounded-t bg-secondary"
                style={{ height: height(m.expensesCents) }}
                title={`Expenses ${money(m.expensesCents)}`}
              />
            </div>
            <span className="text-[11px] font-mono-data text-on-surface-variant">
              {monthLabel(m.month)}
            </span>
          </div>
        ))}
      </div>
      <figcaption className="flex gap-4 mt-3 text-micro-badge text-on-surface-variant">
        <span className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-primary" /> Revenue
        </span>
        <span className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-secondary" /> Expenses
        </span>
      </figcaption>
      <table className="sr-only">
        <caption>Revenue and expenses by month</caption>
        <thead>
          <tr>
            <th>Month</th>
            <th>Revenue</th>
            <th>Expenses</th>
          </tr>
        </thead>
        <tbody>
          {months.map((m) => (
            <tr key={m.month}>
              <td>{m.month}</td>
              <td>{money(m.revenueCents)}</td>
              <td>{money(m.expensesCents)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
