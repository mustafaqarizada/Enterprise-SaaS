import React, { useMemo, useState } from 'react';
import {
  Download,
  Plus,
  Calendar,
  GitMerge,
  MessageSquare,
  ArrowRight,
  Search,
} from 'lucide-react';
import { ToastType } from '../types';
import { ModalShell } from '../components/ui/SharedPrimitives';

type TaskStatus = 'Backlog' | 'In Progress' | 'In Review' | 'Completed';

interface SprintTask {
  key: string;
  title: string;
  status: TaskStatus;
  priority: 'P0 - Urgent' | 'P1 - High' | 'P2 - Normal';
  points: number;
  epic: string;
  assignee: string;
  initials: string;
  due: string;
  pr: string;
  desc: string;
  criteria: { id: string; text: string; done: boolean }[];
}

const INITIAL_TASKS: SprintTask[] = [
  {
    key: 'APX-1042',
    title: 'Multi-region failover test automation for Aurora Postgres shards',
    status: 'Backlog',
    priority: 'P1 - High',
    points: 5,
    epic: 'Core Infrastructure',
    assignee: 'David Kim',
    initials: 'DK',
    due: 'Nov 26, 2024',
    pr: '#418 (Draft)',
    desc: 'Automated chaos failover verification across us-east-1 and eu-central-1 Aurora clusters.',
    criteria: [
      { id: 'c1', text: 'Simulate primary AZ blackhole under 10k RPS load', done: false },
      { id: 'c2', text: 'Verify RTO < 15 seconds with zero committed tx loss', done: false },
    ],
  },
  {
    key: 'APX-1088',
    title: 'Export signed CSV & Parquet compliance snapshots to S3 Object Lock',
    status: 'Backlog',
    priority: 'P2 - Normal',
    points: 3,
    epic: 'GRC & Audit',
    assignee: 'Marcus Vance',
    initials: 'MV',
    due: 'Nov 27, 2024',
    pr: '#421 (Open)',
    desc: 'Stream encrypted parquet ledger snapshots directly into customer WORM buckets.',
    criteria: [
      { id: 'c3', text: 'Include RFC 3161 detached timestamp header', done: true },
      { id: 'c4', text: 'Add customer KMS key encryption support', done: false },
    ],
  },
  {
    key: 'APX-982',
    title: 'Zero-downtime Envoy rate-limiter hot-reload for burst traffic',
    status: 'In Progress',
    priority: 'P0 - Urgent',
    points: 8,
    epic: 'API Gateway 15E',
    assignee: 'Elena Rostova',
    initials: 'ER',
    due: 'Nov 21, 2024',
    pr: '#409 (CI Running)',
    desc: 'Eliminate 200ms connection drops during Redis token-bucket threshold updates across 18 edge PoPs.',
    criteria: [
      { id: 'c5', text: 'xDS incremental config push under 150ms', done: true },
      { id: 'c6', text: 'Canary validation on us-east-1 edge nodes', done: false },
    ],
  },
  {
    key: 'APX-1014',
    title: 'ASC 606 automated NetSuite revenue amortization journal hook',
    status: 'In Progress',
    priority: 'P1 - High',
    points: 5,
    epic: 'Finance Engine',
    assignee: 'Amara Patel',
    initials: 'AP',
    due: 'Nov 24, 2024',
    pr: '#415 (2 reviews)',
    desc: 'Sync daily deferred revenue schedules to NetSuite SuiteCloud RESTlet.',
    criteria: [
      { id: 'c7', text: 'Handle mid-month tier upgrade proration', done: true },
      { id: 'c8', text: 'Idempotent webhook signature verification', done: false },
    ],
  },
  {
    key: 'APX-945',
    title: 'SAML 2.0 & Okta SCIM v2 automated user provisioning lifecycle sync',
    status: 'In Review',
    priority: 'P1 - High',
    points: 8,
    epic: 'Enterprise Identity',
    assignee: 'Sarah Jenkins',
    initials: 'SJ',
    due: 'Nov 22, 2024',
    pr: '#412 (2 checks pass)',
    desc: 'Implement bi-directional directory synchronization conforming to RFC 7644 (SCIM 2.0 protocol). Handles auto-deprovisioning when accounts are deactivated in corporate identity providers (Okta, Azure AD, PingIdentity).',
    criteria: [
      { id: 'c9', text: 'Schema definition for /Users and /Groups endpoints', done: true },
      { id: 'c10', text: 'Bearer token validation & rate-limiting (500 req/min)', done: true },
      { id: 'c11', text: 'Implement incremental sync via delta tokens', done: false },
      { id: 'c12', text: 'Webhook triggers for immediate de-provisioning events', done: false },
    ],
  },
  {
    key: 'APX-967',
    title: 'Hardware FIDO2 WebAuthn passkey step-up challenge for PII exports',
    status: 'In Review',
    priority: 'P1 - High',
    points: 5,
    epic: 'Enterprise Identity',
    assignee: 'Dr. Sarah Chen',
    initials: 'SC',
    due: 'Nov 23, 2024',
    pr: '#410 (Approved)',
    desc: 'Enforce cryptographic resident key challenge before unmasked CSV generation.',
    criteria: [
      { id: 'c13', text: 'Support YubiKey 5C NFC & TouchID', done: true },
      { id: 'c14', text: 'Record attestation signature in Merkle Ledger', done: true },
    ],
  },
  {
    key: 'APX-912',
    title: 'Implement HMAC-SHA256 webhook dead-letter queue replay runner',
    status: 'Completed',
    priority: 'P1 - High',
    points: 5,
    epic: 'Webhooks 15C',
    assignee: 'Sarah Jenkins',
    initials: 'SJ',
    due: 'Nov 18, 2024',
    pr: '#398 (Merged)',
    desc: 'Batch replay worker with exponential backoff and idempotency key headers.',
    criteria: [{ id: 'c15', text: 'Replayed 14 NetSuite events with 100% 200 OK', done: true }],
  },
  {
    key: 'APX-920',
    title: 'Upgrade PostgreSQL 16.2 read replicas with pgvector telemetry index',
    status: 'Completed',
    priority: 'P2 - Normal',
    points: 3,
    epic: 'Core Infrastructure',
    assignee: 'Lucas Lindqvist',
    initials: 'LL',
    due: 'Nov 16, 2024',
    pr: '#395 (Merged)',
    desc: 'Rolled out across all 12 production shards with zero client latency spike.',
    criteria: [{ id: 'c16', text: 'Zero replication lag above 15ms', done: true }],
  },
];

const COLUMNS: TaskStatus[] = ['Backlog', 'In Progress', 'In Review', 'Completed'];

export function ProjectsPage({
  onShowToast,
}: {
  onShowToast: (msg: string, type?: ToastType) => void;
}) {
  const [tasks, setTasks] = useState<SprintTask[]>(INITIAL_TASKS);
  const [selectedKey, setSelectedKey] = useState<string>('APX-945');
  const [viewMode, setViewMode] = useState<'Kanban' | 'List' | 'Gantt' | 'Velocity'>('Kanban');
  const [search, setSearch] = useState('');
  const [commentInput, setCommentInput] = useState('');
  const [comments, setComments] = useState<
    Record<string, { author: string; initials: string; text: string; time: string }[]>
  >({
    'APX-945': [
      {
        author: 'Elena Rostova',
        initials: 'ER',
        text: 'Validated payload schemas with Okta test suite. Need confirmation on token rotation interval before merging.',
        time: '3 hours ago',
      },
      {
        author: 'Sarah Jenkins',
        initials: 'SJ',
        text: 'Token TTL set to 24h with refresh flow. Merging after security scan clears this afternoon.',
        time: '1 hour ago',
      },
    ],
  });
  const [createOpen, setCreateOpen] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newEpic, setNewEpic] = useState('Enterprise Identity');
  const [newPriority, setNewPriority] = useState<SprintTask['priority']>('P1 - High');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return tasks;
    return tasks.filter(
      (t) =>
        t.title.toLowerCase().includes(q) ||
        t.key.toLowerCase().includes(q) ||
        t.epic.toLowerCase().includes(q),
    );
  }, [tasks, search]);

  const selected = tasks.find((t) => t.key === selectedKey) ?? tasks[0];

  const toggleCriteria = (critId: string) => {
    setTasks((prev) =>
      prev.map((t) =>
        t.key === selected.key
          ? {
              ...t,
              criteria: t.criteria.map((c) => (c.id === critId ? { ...c, done: !c.done } : c)),
            }
          : t,
      ),
    );
  };

  const changeStatus = (key: string, nextStatus: TaskStatus) => {
    setTasks((prev) => prev.map((t) => (t.key === key ? { ...t, status: nextStatus } : t)));
    onShowToast(`Moved ${key} to ${nextStatus}`, 'info');
  };

  const handlePostComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentInput.trim()) return;
    setComments((prev) => ({
      ...prev,
      [selected.key]: [
        ...(prev[selected.key] ?? []),
        { author: 'Sarah Jenkins', initials: 'SJ', text: commentInput.trim(), time: 'Just now' },
      ],
    }));
    setCommentInput('');
    onShowToast(`Posted comment on ${selected.key}`, 'success');
  };

  const handleCreateTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim()) return;
    const key = `APX-${Math.floor(1105 + Math.random() * 200)}`;
    const created: SprintTask = {
      key,
      title: newTitle.trim(),
      status: 'Backlog',
      priority: newPriority,
      points: 5,
      epic: newEpic,
      assignee: 'Sarah Jenkins',
      initials: 'SJ',
      due: 'Nov 28, 2024',
      pr: 'Unlinked',
      desc: 'Newly created Sprint 42 work item.',
      criteria: [
        { id: `c-${Date.now()}`, text: 'Complete peer code & security review', done: false },
      ],
    };
    setTasks((prev) => [created, ...prev]);
    setSelectedKey(key);
    setCreateOpen(false);
    setNewTitle('');
    onShowToast(`Created Sprint 42 work item ${key}`, 'success');
  };

  const prioPill = (p: SprintTask['priority']) => {
    if (p.startsWith('P0')) return 'bg-rose-50 text-rose-700';
    if (p.startsWith('P1')) return 'bg-amber-50 text-amber-700';
    return 'bg-surface-container text-on-surface-variant';
  };

  return (
    <div className="space-y-space-lg">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-space-md">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-headline-lg text-on-surface font-semibold">
              Projects &amp; Task Management
            </h1>
            <span className="px-2.5 py-0.5 rounded-full bg-primary-fixed text-on-primary-fixed text-micro-badge">
              Sprint 42 · Nov 14 – Nov 28 · 6 Days Left
            </span>
          </div>
          <p className="text-body-sm text-on-surface-variant mt-1">
            4 Active Engineering Squads · Cross-functional sprint velocity, GitHub PR linkage, and
            acceptance checklists.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onShowToast('Exported Sprint 42 burn-down & task ledger CSV', 'success')}
            className="h-9 px-3 rounded-xl bg-surface-container-lowest border border-surface-container text-on-surface hover:bg-surface-container-low text-label-sm font-medium flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> Export CSV
          </button>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="h-9 px-4 rounded-xl bg-primary hover:bg-primary-container text-on-primary text-label-sm font-semibold flex items-center gap-1.5 shadow-xs cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Create Task
          </button>
        </div>
      </div>

      {/* 4 KPIs */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-space-md">
        {[
          {
            label: 'Active Sprint Velocity',
            val: '86.4 pts',
            sub: '+9.2% vs Sprint 41 trailing average',
          },
          {
            label: 'Work Item Distribution',
            val: `${tasks.length} Active / 142 Total`,
            sub: '4 Squads · 84% Criteria Verified',
          },
          {
            label: 'Critical Path & Risk',
            val: '1 P0 Blocker',
            sub: 'APX-982 Envoy hot-reload in progress',
          },
          {
            label: 'Team Allocation',
            val: '94.2% Capacity',
            sub: 'Optimal engineering load balance',
          },
        ].map((k) => (
          <div
            key={k.label}
            className="bg-surface-container-lowest rounded-xl p-space-md shadow-xs border border-surface-container/70"
          >
            <span className="text-label-sm text-on-surface-variant font-medium">{k.label}</span>
            <div className="text-headline-md font-bold text-on-surface mt-1 tabular-nums">
              {k.val}
            </div>
            <div className="text-body-sm text-on-surface-variant mt-0.5">{k.sub}</div>
          </div>
        ))}
      </section>

      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="inline-flex p-1 rounded-xl bg-surface-container-low border border-surface-container">
          {(['Kanban', 'List', 'Gantt', 'Velocity'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setViewMode(m)}
              className={`px-3 py-1.5 rounded-lg text-label-sm font-medium cursor-pointer ${
                viewMode === m
                  ? 'bg-surface-container-lowest text-primary shadow-2xs font-semibold'
                  : 'text-on-surface-variant'
              }`}
            >
              {m === 'Kanban'
                ? 'Kanban Board'
                : m === 'List'
                  ? 'List / Table'
                  : m === 'Gantt'
                    ? 'Gantt & Timeline'
                    : 'Velocity Analytics'}
            </button>
          ))}
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="w-3.5 h-3.5 text-on-surface-variant absolute left-3 top-2.5" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter APX key, title, or epic..."
            className="w-full h-8 pl-8 pr-3 rounded-lg bg-surface-container-lowest border border-surface-container text-body-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
        </div>
      </div>

      {/* 8/4 Split */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-space-md items-start">
        <div className="xl:col-span-8">
          {viewMode === 'Kanban' && (
            <div className="grid grid-cols-1 md:grid-cols-2 2xl:grid-cols-4 gap-3">
              {COLUMNS.map((col) => {
                const colTasks = filtered.filter((t) => t.status === col);
                return (
                  <div
                    key={col}
                    className="bg-surface-container-low rounded-xl p-2.5 space-y-2.5 border border-surface-container/70"
                  >
                    <div className="flex items-center justify-between px-1">
                      <span className="text-label-md font-semibold text-on-surface">{col}</span>
                      <span className="px-1.5 py-0.5 rounded bg-surface-container-lowest font-mono-data text-[11px] text-on-surface-variant">
                        {colTasks.length}
                      </span>
                    </div>
                    <div className="space-y-2">
                      {colTasks.map((t) => {
                        const isSel = t.key === selected.key;
                        return (
                          <div
                            key={t.key}
                            onClick={() => setSelectedKey(t.key)}
                            className={`p-3 rounded-xl bg-surface-container-lowest shadow-xs border cursor-pointer transition-all ${
                              isSel
                                ? 'border-primary ring-1 ring-primary/30'
                                : 'border-surface-container hover:border-outline-variant'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1 mb-1">
                              <span className="font-mono-data text-[11px] font-bold text-primary">
                                {t.key}
                              </span>
                              <span
                                className={`px-1.5 py-0.5 rounded text-[10px] font-semibold ${prioPill(t.priority)}`}
                              >
                                {t.priority.split(' ')[0]}
                              </span>
                            </div>
                            <p className="text-label-md font-medium text-on-surface line-clamp-2 leading-snug">
                              {t.title}
                            </p>
                            <div className="mt-2.5 flex items-center justify-between">
                              <span className="px-1.5 py-0.5 rounded bg-surface-container-low text-[10px] text-on-surface-variant truncate max-w-[110px]">
                                {t.epic}
                              </span>
                              <div className="flex items-center gap-1.5">
                                <span className="font-mono-data text-[10px] text-on-surface-variant">
                                  {t.points}pt
                                </span>
                                <span className="w-5 h-5 rounded-full bg-primary text-on-primary flex items-center justify-center text-[10px] font-semibold">
                                  {t.initials}
                                </span>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {viewMode === 'List' && (
            <div className="bg-surface-container-lowest rounded-xl shadow-xs border border-surface-container/70 overflow-hidden">
              <table className="w-full text-left">
                <thead>
                  <tr className="bg-surface-container-low text-label-sm text-on-surface-variant border-b border-surface-container">
                    <th className="py-2.5 px-4">Key</th>
                    <th className="py-2.5 px-3">Title</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3">Priority</th>
                    <th className="py-2.5 px-3 text-right">Pts</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-surface-container-low">
                  {filtered.map((t) => (
                    <tr
                      key={t.key}
                      onClick={() => setSelectedKey(t.key)}
                      className={`cursor-pointer ${
                        t.key === selected.key
                          ? 'bg-primary-fixed/30'
                          : 'hover:bg-surface-container-low/60'
                      }`}
                    >
                      <td className="py-2.5 px-4 font-mono-data font-bold text-primary">{t.key}</td>
                      <td className="py-2.5 px-3 text-label-md font-medium text-on-surface">
                        {t.title}
                      </td>
                      <td className="py-2.5 px-3 text-label-sm">{t.status}</td>
                      <td className="py-2.5 px-3">
                        <span
                          className={`px-2 py-0.5 rounded text-micro-badge ${prioPill(t.priority)}`}
                        >
                          {t.priority}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono-data">{t.points}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {(viewMode === 'Gantt' || viewMode === 'Velocity') && (
            <div className="bg-surface-container-lowest rounded-xl p-5 shadow-xs border border-surface-container/70 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-headline-sm font-semibold text-on-surface">
                  {viewMode === 'Gantt'
                    ? 'Sprint 42 Critical Path Schedule'
                    : 'Squad Velocity Trajectory (Sprints 38–42)'}
                </h3>
                <span className="font-mono-data text-primary">86.4 pts avg</span>
              </div>
              <div className="space-y-2.5">
                {filtered.map((t, idx) => (
                  <div
                    key={t.key}
                    onClick={() => setSelectedKey(t.key)}
                    className="p-2.5 rounded-lg bg-surface-container-low cursor-pointer hover:bg-surface-container"
                  >
                    <div className="flex justify-between text-label-sm mb-1">
                      <span className="font-semibold text-on-surface">
                        <span className="font-mono-data text-primary mr-2">{t.key}</span>
                        {t.title}
                      </span>
                      <span className="font-mono-data text-on-surface-variant">{t.due}</span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-surface-container overflow-hidden">
                      <div
                        className="h-full bg-primary rounded-full"
                        style={{
                          marginLeft: `${(idx % 3) * 12}%`,
                          width: `${Math.min(75, 25 + t.points * 6)}%`,
                        }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right 4 Cols: Task Detail Inspector */}
        <div className="xl:col-span-4 bg-surface-container-lowest rounded-xl shadow-xs border border-surface-container/70 p-4 space-y-4 sticky top-20">
          <div className="flex items-center justify-between pb-3 border-b border-surface-container">
            <div className="flex items-center gap-2">
              <select
                value={selected.status}
                onChange={(e) => changeStatus(selected.key, e.target.value as TaskStatus)}
                className="px-2.5 py-1 rounded-lg bg-primary-fixed text-on-primary-fixed text-label-sm font-semibold cursor-pointer"
              >
                {COLUMNS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
              <span className="font-mono-data text-secondary font-bold">{selected.key}</span>
            </div>
            <button
              type="button"
              onClick={() => {
                const idx = COLUMNS.indexOf(selected.status);
                const next = COLUMNS[(idx + 1) % COLUMNS.length];
                changeStatus(selected.key, next);
              }}
              className="text-label-sm text-primary hover:underline flex items-center gap-1 cursor-pointer"
            >
              <span>Advance</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <h2 className="text-headline-md text-on-surface font-semibold leading-snug">
            {selected.title}
          </h2>

          <div className="grid grid-cols-2 gap-y-2.5 gap-x-2 p-3 bg-surface-container-low rounded-xl text-body-sm">
            <div>
              <span className="text-label-sm text-on-surface-variant block">Priority</span>
              <span
                className={`inline-block mt-0.5 px-2 py-0.5 rounded text-micro-badge ${prioPill(selected.priority)}`}
              >
                {selected.priority}
              </span>
            </div>
            <div>
              <span className="text-label-sm text-on-surface-variant block">Assignee</span>
              <span className="font-medium text-on-surface mt-0.5 block">{selected.assignee}</span>
            </div>
            <div>
              <span className="text-label-sm text-on-surface-variant block">Epic</span>
              <span className="font-medium text-primary mt-0.5 block">{selected.epic}</span>
            </div>
            <div>
              <span className="text-label-sm text-on-surface-variant block">Due Date</span>
              <span className="font-medium text-on-surface mt-0.5 flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-amber-600" /> {selected.due}
              </span>
            </div>
            <div>
              <span className="text-label-sm text-on-surface-variant block">Estimation</span>
              <span className="font-mono-data font-semibold text-on-surface mt-0.5 block">
                {selected.points} Points
              </span>
            </div>
            <div>
              <span className="text-label-sm text-on-surface-variant block">GitHub PR</span>
              <span className="inline-flex items-center gap-1 text-primary font-mono-data font-semibold mt-0.5">
                <GitMerge className="w-3.5 h-3.5" /> {selected.pr}
              </span>
            </div>
          </div>

          <div className="space-y-1">
            <span className="text-label-sm uppercase tracking-wider text-on-surface-variant font-semibold">
              Description
            </span>
            <p className="text-body-sm text-secondary leading-relaxed bg-surface-container-low/60 p-2.5 rounded-lg">
              {selected.desc}
            </p>
          </div>

          {/* Acceptance Criteria */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-label-sm uppercase tracking-wider text-on-surface-variant font-semibold">
                Acceptance Criteria
              </span>
              <span className="font-mono-data text-secondary">
                {selected.criteria.filter((c) => c.done).length} of {selected.criteria.length} done
              </span>
            </div>
            <div className="space-y-1.5 bg-surface-container-low/60 p-2.5 rounded-lg text-body-sm">
              {selected.criteria.map((c) => (
                <label key={c.id} className="flex items-start gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={c.done}
                    onChange={() => toggleCriteria(c.id)}
                    className="mt-0.5 rounded accent-primary cursor-pointer"
                  />
                  <span
                    className={
                      c.done
                        ? 'line-through text-on-surface-variant'
                        : 'text-on-surface font-medium'
                    }
                  >
                    {c.text}
                  </span>
                </label>
              ))}
            </div>
          </div>

          {/* Discussion */}
          <div className="space-y-2 pt-2 border-t border-surface-container">
            <div className="flex items-center justify-between">
              <span className="text-label-sm uppercase tracking-wider text-on-surface-variant font-semibold flex items-center gap-1.5">
                <MessageSquare className="w-3.5 h-3.5" /> Discussion
              </span>
              <span className="font-mono-data text-secondary">
                {(comments[selected.key] ?? []).length} comments
              </span>
            </div>
            <div className="space-y-2 max-h-40 overflow-y-auto">
              {(comments[selected.key] ?? []).map((cm, i) => (
                <div key={i} className="flex gap-2">
                  <div className="w-6 h-6 rounded-full bg-primary text-on-primary flex items-center justify-center text-[10px] font-semibold shrink-0">
                    {cm.initials}
                  </div>
                  <div className="flex-1 bg-surface-container-low p-2 rounded-lg">
                    <div className="flex justify-between text-[11px] mb-0.5">
                      <span className="font-semibold text-on-surface">{cm.author}</span>
                      <span className="font-mono-data text-secondary">{cm.time}</span>
                    </div>
                    <p className="text-body-sm text-secondary">{cm.text}</p>
                  </div>
                </div>
              ))}
            </div>
            <form onSubmit={handlePostComment} className="flex gap-1.5 pt-1">
              <input
                value={commentInput}
                onChange={(e) => setCommentInput(e.target.value)}
                placeholder="Write a comment or @mention..."
                className="flex-1 h-8 px-2.5 rounded-lg bg-surface-container-low text-body-sm focus:outline-none focus:ring-1 focus:ring-primary"
              />
              <button
                type="submit"
                className="h-8 px-3 rounded-lg bg-primary text-on-primary text-label-sm font-semibold cursor-pointer"
              >
                Post
              </button>
            </form>
          </div>
        </div>
      </div>

      <ModalShell
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create Sprint 42 Task"
        subtitle="Adds work item to Backlog and links it to the active squad sprint."
        maxWidth="max-w-md"
      >
        <form onSubmit={handleCreateTask} className="space-y-4">
          <div>
            <label className="text-label-sm font-semibold text-on-surface block mb-1">
              Task Summary
            </label>
            <input
              required
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
              placeholder="e.g., Implement mTLS certificate auto-renewal webhook"
              className="w-full h-9 px-3 rounded-lg bg-surface-container-low border border-surface-container text-body-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-label-sm font-semibold text-on-surface block mb-1">Epic</label>
              <select
                value={newEpic}
                onChange={(e) => setNewEpic(e.target.value)}
                className="w-full h-9 px-3 rounded-lg bg-surface-container-low border border-surface-container text-body-sm"
              >
                <option value="Enterprise Identity">Enterprise Identity</option>
                <option value="API Gateway 15E">API Gateway 15E</option>
                <option value="Finance Engine">Finance Engine</option>
                <option value="Core Infrastructure">Core Infrastructure</option>
              </select>
            </div>
            <div>
              <label className="text-label-sm font-semibold text-on-surface block mb-1">
                Priority
              </label>
              <select
                value={newPriority}
                onChange={(e) => setNewPriority(e.target.value as SprintTask['priority'])}
                className="w-full h-9 px-3 rounded-lg bg-surface-container-low border border-surface-container text-body-sm"
              >
                <option value="P0 - Urgent">P0 - Urgent</option>
                <option value="P1 - High">P1 - High</option>
                <option value="P2 - Normal">P2 - Normal</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="px-4 py-2 rounded-lg bg-surface-container text-on-surface text-label-sm cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-primary text-on-primary text-label-sm font-semibold cursor-pointer"
            >
              Create Work Item
            </button>
          </div>
        </form>
      </ModalShell>
    </div>
  );
}
