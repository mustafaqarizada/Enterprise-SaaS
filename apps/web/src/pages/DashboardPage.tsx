import React, { useState } from 'react';
import {
  Download,
  Plus,
  SlidersHorizontal,
  TrendingUp,
  Server,
  Users,
  Flag,
  CheckCircle2,
  Receipt,
  ArrowUpRight,
  CloudCog,
  UserPlus,
  Check,
  FileText,
} from 'lucide-react';
import { PageId, TenantContext, ToastType } from '../types';
import { ModalShell } from '../components/ui/SharedPrimitives';

interface ApprovalItem {
  id: string;
  title: string;
  meta: string;
  actionLabel: string;
  secondaryLabel: string;
  tone: 'indigo' | 'emerald';
  approved: boolean;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct'];
const ARR_DATA: Record<
  'Monthly ARR' | 'Cash Flow' | 'Unit Economics',
  {
    gross: number[];
    burn: number[];
    saasPct: number;
    headline: string;
    burnVal: string;
    margin: string;
  }
> = {
  'Monthly ARR': {
    gross: [8.2, 8.9, 9.6, 10.4, 11.1, 11.9, 12.6, 13.4, 14.1, 14.89],
    burn: [3.2, 3.3, 3.45, 3.55, 3.65, 3.8, 3.9, 3.98, 4.05, 4.12],
    saasPct: 85.3,
    headline: '$14.89M',
    burnVal: '$4.12M',
    margin: '72.3%',
  },
  'Cash Flow': {
    gross: [6.8, 7.4, 8.1, 8.8, 9.5, 10.2, 11.0, 11.7, 12.4, 13.15],
    burn: [2.8, 2.9, 3.0, 3.1, 3.15, 3.25, 3.35, 3.4, 3.5, 3.62],
    saasPct: 88.1,
    headline: '$13.15M',
    burnVal: '$3.62M',
    margin: '75.1%',
  },
  'Unit Economics': {
    gross: [9.1, 9.8, 10.5, 11.2, 12.0, 12.7, 13.5, 14.2, 14.9, 15.62],
    burn: [3.0, 3.05, 3.1, 3.15, 3.18, 3.22, 3.25, 3.28, 3.3, 3.34],
    saasPct: 91.4,
    headline: '5.8x LTV/CAC',
    burnVal: '6.4 Mo Payback',
    margin: '78.6%',
  },
};

export function DashboardPage({
  activeTenant,
  onNavigate,
  onShowToast,
}: {
  activeTenant: TenantContext;
  onNavigate: (page: PageId) => void;
  onShowToast: (msg: string, type?: ToastType) => void;
}) {
  const [timeRange, setTimeRange] = useState<'Today' | '7D' | 'MTD' | 'Q3 2024' | 'Custom'>(
    'Q3 2024',
  );
  const [chartTab, setChartTab] = useState<'Monthly ARR' | 'Cash Flow' | 'Unit Economics'>(
    'Monthly ARR',
  );
  const [selectedMonthIdx, setSelectedMonthIdx] = useState<number>(9);
  const [metricModalOpen, setMetricModalOpen] = useState(false);
  const [customMetricName, setCustomMetricName] = useState('');
  const [approvals, setApprovals] = useState<ApprovalItem[]>([
    {
      id: 'app-1',
      title: 'Enterprise Node Expansion (+$48k/yr)',
      meta: 'HyperScale Logistics · Requested by Account Exec',
      actionLabel: 'Approve',
      secondaryLabel: 'Review',
      tone: 'indigo',
      approved: false,
    },
    {
      id: 'app-2',
      title: 'High-Tier API Rate Limit Increase (50k req/s)',
      meta: 'Vanguard Bio · SecOps pre-cleared',
      actionLabel: 'Approve',
      secondaryLabel: 'Details',
      tone: 'indigo',
      approved: false,
    },
    {
      id: 'app-3',
      title: 'Contract Signature Approval (MSA v4)',
      meta: 'OmniRetail Direct · Legal counsel redlines completed',
      actionLabel: 'Sign',
      secondaryLabel: 'View Redlines',
      tone: 'emerald',
      approved: false,
    },
  ]);

  const series = ARR_DATA[chartTab];
  const activeGross = series.gross[selectedMonthIdx];
  const activeBurn = series.burn[selectedMonthIdx];
  const pendingCount = approvals.filter((a) => !a.approved).length;

  const handleApprove = (id: string, title: string) => {
    setApprovals((prev) => prev.map((a) => (a.id === id ? { ...a, approved: true } : a)));
    onShowToast(`Approved: ${title}`, 'success');
  };

  // Build SVG path points cleanly in 600x190 coordinate space
  const grossPoints = series.gross.map((val, idx) => {
    const x = 30 + idx * 60;
    const y = 170 - (val / 16.5) * 145;
    return { x, y, val };
  });
  const burnPoints = series.burn.map((val, idx) => {
    const x = 30 + idx * 60;
    const y = 170 - (val / 16.5) * 145;
    return { x, y, val };
  });

  const grossLine = grossPoints
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y.toFixed(1)}`)
    .join(' ');
  const grossArea = `${grossLine} L ${grossPoints[grossPoints.length - 1].x} 175 L ${grossPoints[0].x} 175 Z`;
  const burnLine = burnPoints
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y.toFixed(1)}`)
    .join(' ');

  return (
    <div className="space-y-space-lg">
      {/* Header Bar */}
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-space-md">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-headline-lg text-on-surface font-semibold">Executive Overview</h1>
            <span className="px-2.5 py-0.5 rounded-full bg-surface-container-high text-on-surface-variant text-micro-badge">
              {activeTenant.name} · {activeTenant.cluster}
            </span>
            <span className="px-2 py-0.5 rounded bg-primary-fixed text-on-primary-fixed font-mono-data text-[11px]">
              v4.8.2-ent
            </span>
          </div>
          <p className="text-body-sm text-on-surface-variant mt-1">
            Unified multi-tenant ARR, cluster infrastructure SLAs, workforce execution, and pending
            executive sign-offs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Segmented Time Selector */}
          <div className="inline-flex p-1 rounded-xl bg-surface-container-low border border-surface-container">
            {(['Today', '7D', 'MTD', 'Q3 2024', 'Custom'] as const).map((range) => (
              <button
                key={range}
                type="button"
                onClick={() => {
                  setTimeRange(range);
                  onShowToast(`Dashboard window switched to ${range}`, 'info');
                }}
                className={`px-2.5 py-1 rounded-lg text-label-sm font-medium transition-all cursor-pointer ${
                  timeRange === range
                    ? 'bg-surface-container-lowest text-primary shadow-xs font-semibold'
                    : 'text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {range}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => onNavigate('analytics')}
            className="h-9 px-3 rounded-xl bg-surface-container-lowest border border-surface-container text-on-surface hover:bg-surface-container-low text-label-sm font-medium flex items-center gap-1.5 cursor-pointer"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-on-surface-variant" />
            <span>Widgets</span>
          </button>
          <button
            type="button"
            onClick={() => setMetricModalOpen(true)}
            className="h-9 px-3 rounded-xl bg-surface-container-lowest border border-surface-container text-on-surface hover:bg-surface-container-low text-label-sm font-medium flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 text-primary" />
            <span>Add Metric</span>
          </button>
          <button
            type="button"
            onClick={() =>
              onShowToast('Generating Q3 2024 Executive Board Report PDF...', 'success')
            }
            className="h-9 px-3.5 rounded-xl bg-primary hover:bg-primary-container text-on-primary text-label-sm font-semibold flex items-center gap-1.5 shadow-xs transition-colors cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Board Report (PDF)</span>
          </button>
        </div>
      </div>

      {/* 6 KPI Bento Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-space-md">
        {/* Card 1 */}
        <div
          onClick={() => onNavigate('finance')}
          className="bg-surface-container-lowest rounded-xl p-space-md shadow-xs border border-surface-container/70 hover:shadow-md transition-all cursor-pointer"
        >
          <div className="flex items-center justify-between text-on-surface-variant mb-1.5">
            <span className="text-label-sm font-semibold">Monthly Rec. Rev.</span>
            <TrendingUp className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-headline-md font-bold text-on-surface tabular-nums">$14,892,400</div>
          <div className="flex items-center gap-1.5 mt-1">
            <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 font-mono-data text-[10px]">
              +18.4%
            </span>
            <span className="text-[11px] text-on-surface-variant">Goal: $16.0M Q4</span>
          </div>
          <svg className="w-full h-7 mt-2 text-primary" viewBox="0 0 120 28" fill="none">
            <path
              d="M2 24 L22 20 L42 22 L62 14 L82 16 L102 8 L118 3"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
          <div className="mt-1 pt-1.5 border-t border-surface-container-low flex justify-between text-[11px] font-mono-data text-on-surface-variant">
            <span>Pacing</span>
            <span className="text-on-surface font-semibold">93.1% to Target</span>
          </div>
        </div>

        {/* Card 2 */}
        <div
          onClick={() => onNavigate('organizations')}
          className="bg-surface-container-lowest rounded-xl p-space-md shadow-xs border border-surface-container/70 hover:shadow-md transition-all cursor-pointer"
        >
          <div className="flex items-center justify-between text-on-surface-variant mb-1.5">
            <span className="text-label-sm font-semibold">Tenant Clusters</span>
            <Server className="w-4 h-4 text-primary" />
          </div>
          <div className="text-headline-md font-bold text-on-surface tabular-nums">1,428 Nodes</div>
          <div className="flex items-center gap-1.5 mt-1">
            <span className="px-1.5 py-0.5 rounded bg-primary-fixed text-on-primary-fixed font-mono-data text-[10px]">
              +12 new
            </span>
            <span className="text-[11px] text-on-surface-variant">0 Critical</span>
          </div>
          <div className="w-full bg-surface-container h-2 rounded-full mt-4 overflow-hidden">
            <div className="bg-emerald-500 h-full rounded-full" style={{ width: '99.98%' }} />
          </div>
          <div className="mt-2.5 pt-1.5 border-t border-surface-container-low flex justify-between text-[11px] font-mono-data text-on-surface-variant">
            <span>Cluster Health</span>
            <span className="text-emerald-700 font-semibold">99.98% SLA</span>
          </div>
        </div>

        {/* Card 3 */}
        <div
          onClick={() => onNavigate('crm')}
          className="bg-surface-container-lowest rounded-xl p-space-md shadow-xs border border-surface-container/70 hover:shadow-md transition-all cursor-pointer"
        >
          <div className="flex items-center justify-between text-on-surface-variant mb-1.5">
            <span className="text-label-sm font-semibold">Tracked Contacts</span>
            <Users className="w-4 h-4 text-tertiary" />
          </div>
          <div className="text-headline-md font-bold text-on-surface tabular-nums">84,290</div>
          <div className="flex items-center gap-1.5 mt-1">
            <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 font-mono-data text-[10px]">
              +5.8% MoM
            </span>
            <span className="text-[11px] text-on-surface-variant">1,240 SQLs</span>
          </div>
          <svg className="w-full h-7 mt-2 text-tertiary" viewBox="0 0 120 28" fill="none">
            <path
              d="M2 22 L24 19 L44 17 L64 13 L84 10 L104 6 L118 4"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
          <div className="mt-1 pt-1.5 border-t border-surface-container-low flex justify-between text-[11px] font-mono-data text-on-surface-variant">
            <span>Qualified Vel.</span>
            <span className="text-on-surface font-semibold">$38.4M Value</span>
          </div>
        </div>

        {/* Card 4 */}
        <div
          onClick={() => onNavigate('projects')}
          className="bg-surface-container-lowest rounded-xl p-space-md shadow-xs border border-surface-container/70 hover:shadow-md transition-all cursor-pointer"
        >
          <div className="flex items-center justify-between text-on-surface-variant mb-1.5">
            <span className="text-label-sm font-semibold">Active Milestones</span>
            <Flag className="w-4 h-4 text-amber-600" />
          </div>
          <div className="text-headline-md font-bold text-on-surface tabular-nums">342 Active</div>
          <div className="flex items-center gap-1.5 mt-1">
            <span className="px-1.5 py-0.5 rounded bg-amber-50 text-amber-800 font-mono-data text-[10px]">
              28 Critical
            </span>
            <span className="text-[11px] text-on-surface-variant">14 Pending</span>
          </div>
          <div className="w-full h-2 rounded-full mt-4 overflow-hidden flex bg-surface-container">
            <div className="bg-emerald-500 h-full" style={{ width: '89%' }} />
            <div className="bg-amber-500 h-full" style={{ width: '8%' }} />
            <div className="bg-rose-500 h-full" style={{ width: '3%' }} />
          </div>
          <div className="mt-2.5 pt-1.5 border-t border-surface-container-low flex justify-between text-[11px] font-mono-data text-on-surface-variant">
            <span>Execution</span>
            <span className="text-on-surface font-semibold">89.0% On Track</span>
          </div>
        </div>

        {/* Card 5 */}
        <div
          onClick={() => onNavigate('projects')}
          className="bg-surface-container-lowest rounded-xl p-space-md shadow-xs border border-surface-container/70 hover:shadow-md transition-all cursor-pointer"
        >
          <div className="flex items-center justify-between text-on-surface-variant mb-1.5">
            <span className="text-label-sm font-semibold">Task Resolution SLA</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-headline-md font-bold text-on-surface tabular-nums">1,894 Open</div>
          <div className="flex items-center gap-1.5 mt-1">
            <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 font-mono-data text-[10px]">
              96.4% SLA
            </span>
            <span className="text-[11px] text-on-surface-variant">34 Escalated</span>
          </div>
          <div className="w-full bg-surface-container h-2 rounded-full mt-4 overflow-hidden">
            <div className="bg-primary h-full rounded-full" style={{ width: '96.4%' }} />
          </div>
          <div className="mt-2.5 pt-1.5 border-t border-surface-container-low flex justify-between text-[11px] font-mono-data text-on-surface-variant">
            <span>Mean Fix Time</span>
            <span className="text-on-surface font-semibold">2.4h Response</span>
          </div>
        </div>

        {/* Card 6 */}
        <div
          onClick={() => onNavigate('finance')}
          className="bg-surface-container-lowest rounded-xl p-space-md shadow-xs border border-surface-container/70 hover:shadow-md transition-all cursor-pointer"
        >
          <div className="flex items-center justify-between text-on-surface-variant mb-1.5">
            <span className="text-label-sm font-semibold">Receivables Ledger</span>
            <Receipt className="w-4 h-4 text-rose-600" />
          </div>
          <div className="text-headline-md font-bold text-on-surface tabular-nums">$482,150</div>
          <div className="flex items-center gap-1.5 mt-1">
            <span className="px-1.5 py-0.5 rounded bg-rose-50 text-rose-700 font-mono-data text-[10px]">
              8 Overdue
            </span>
            <span className="text-[11px] text-on-surface-variant">DSO: 18 Days</span>
          </div>
          <svg className="w-full h-7 mt-2 text-rose-500" viewBox="0 0 120 28" fill="none">
            <path
              d="M2 8 L22 12 L42 10 L62 18 L82 14 L102 20 L118 22"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </svg>
          <div className="mt-1 pt-1.5 border-t border-surface-container-low flex justify-between text-[11px] font-mono-data text-on-surface-variant">
            <span>Collected MTD</span>
            <span className="text-on-surface font-semibold">$3.82M</span>
          </div>
        </div>
      </section>

      {/* Main Analytics Split (8/4 cols) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-space-md">
        {/* Left 8 Cols: Revenue Trajectory */}
        <div className="lg:col-span-8 bg-surface-container-lowest rounded-xl p-space-lg shadow-xs border border-surface-container/70 flex flex-col justify-between">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-headline-sm text-on-surface font-semibold">
                  Revenue &amp; Operating Expenses Trajectory
                </h2>
                <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-mono-data text-[11px]">
                  +23.8% YoY
                </span>
              </div>
              <p className="text-body-sm text-on-surface-variant">
                Click any monthly data node to inspect breakdown ({timeRange})
              </p>
            </div>
            <div className="inline-flex p-1 rounded-lg bg-surface-container-low">
              {(['Monthly ARR', 'Cash Flow', 'Unit Economics'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setChartTab(tab)}
                  className={`px-2.5 py-1 rounded text-label-sm font-medium transition-colors cursor-pointer ${
                    chartTab === tab
                      ? 'bg-surface-container-lowest text-primary shadow-2xs font-semibold'
                      : 'text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>

          {/* Summary Legend */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-4 p-3 rounded-xl bg-surface-container-low/70">
            <div className="flex items-center justify-between sm:block">
              <span className="text-micro-badge text-on-surface-variant flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-primary" /> Gross Revenue
              </span>
              <span className="text-headline-sm font-bold text-on-surface tabular-nums">
                {series.headline}
              </span>
            </div>
            <div className="flex items-center justify-between sm:block">
              <span className="text-micro-badge text-on-surface-variant flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-secondary" /> Operating Burn
              </span>
              <span className="text-headline-sm font-bold text-on-surface tabular-nums">
                {series.burnVal}
              </span>
            </div>
            <div className="flex items-center justify-between sm:block">
              <span className="text-micro-badge text-on-surface-variant">Net Margin</span>
              <span className="text-headline-sm font-bold text-emerald-700 tabular-nums">
                {series.margin}
              </span>
            </div>
          </div>

          {/* SVG Dual Area Chart + Callout */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-center">
            <div className="xl:col-span-8">
              <svg viewBox="0 0 600 205" className="w-full h-52 overflow-visible">
                <defs>
                  <linearGradient id="grossGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#4f46e5" stopOpacity="0.22" />
                    <stop offset="100%" stopColor="#4f46e5" stopOpacity="0.01" />
                  </linearGradient>
                </defs>
                {/* Gridlines */}
                {[45, 85, 125, 165].map((y) => (
                  <line key={y} x1="20" y1={y} x2="585" y2={y} stroke="#eaedff" strokeWidth="1" />
                ))}
                <path d={grossArea} fill="url(#grossGrad)" />
                <path
                  d={grossLine}
                  fill="none"
                  stroke="#3525cd"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
                <path
                  d={burnLine}
                  fill="none"
                  stroke="#505f76"
                  strokeWidth="2"
                  strokeDasharray="5 4"
                  strokeLinecap="round"
                />
                {grossPoints.map((pt, idx) => {
                  const isSel = idx === selectedMonthIdx;
                  return (
                    <g
                      key={MONTHS[idx]}
                      onClick={() => setSelectedMonthIdx(idx)}
                      className="cursor-pointer"
                    >
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={isSel ? 6 : 4}
                        fill={isSel ? '#3525cd' : '#ffffff'}
                        stroke="#3525cd"
                        strokeWidth="2"
                      />
                      <text
                        x={pt.x}
                        y="195"
                        textAnchor="middle"
                        className={`text-[11px] font-mono ${
                          isSel ? 'fill-[#3525cd] font-bold' : 'fill-[#464555]'
                        }`}
                      >
                        {MONTHS[idx]}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>

            {/* Selected Month Callout Card */}
            <div className="xl:col-span-4 bg-surface-container-low rounded-xl p-3.5 space-y-2.5 border border-surface-container">
              <div className="flex items-center justify-between">
                <span className="text-label-sm font-semibold text-on-surface">
                  {MONTHS[selectedMonthIdx]} 2024 Snapshot
                </span>
                <span className="px-1.5 py-0.5 rounded bg-primary text-on-primary font-mono-data text-[10px]">
                  ACTUAL
                </span>
              </div>
              <div className="space-y-1.5 text-body-sm">
                <div className="flex justify-between">
                  <span className="text-on-surface-variant">SaaS Platform ARR</span>
                  <span className="font-mono-data font-semibold text-on-surface">
                    ${(activeGross * (series.saasPct / 100)).toFixed(2)}M
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-on-surface-variant">Advisory &amp; Services</span>
                  <span className="font-mono-data font-semibold text-on-surface">
                    ${(activeGross * (1 - series.saasPct / 100)).toFixed(2)}M
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-on-surface-variant">Operating Expenses</span>
                  <span className="font-mono-data text-secondary">${activeBurn.toFixed(2)}M</span>
                </div>
                <div className="pt-1.5 border-t border-surface-container flex justify-between font-semibold">
                  <span className="text-on-surface">Operating Net Cash</span>
                  <span className="font-mono-data text-emerald-700">
                    +${(activeGross - activeBurn).toFixed(2)}M
                  </span>
                </div>
              </div>
            </div>
          </div>

          {/* Quarterly Run-Rate Summary Bar */}
          <div className="mt-4 pt-3 border-t border-surface-container grid grid-cols-2 sm:grid-cols-4 gap-3 text-body-sm">
            {[
              { q: 'Q1 Actual', val: '$28.45M', pace: '104% Plan' },
              { q: 'Q2 Actual', val: '$34.12M', pace: '108% Plan' },
              { q: 'Q3 Actual', val: '$41.90M', pace: '112% Plan' },
              { q: 'Q4 Projected', val: '$48.50M', pace: '94.2% Committed' },
            ].map((item) => (
              <div key={item.q} className="p-2.5 rounded-lg bg-surface-container-low/70">
                <span className="text-micro-badge text-on-surface-variant block">{item.q}</span>
                <div className="flex items-baseline justify-between mt-0.5">
                  <span className="font-mono-data font-bold text-on-surface">{item.val}</span>
                  <span className="text-[11px] font-mono-data text-primary">{item.pace}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Right 4 Cols: Tenant Mix & Core SLAs */}
        <div className="lg:col-span-4 flex flex-col gap-space-md">
          {/* Tenant & Tier Mix */}
          <div className="bg-surface-container-lowest rounded-xl p-space-md shadow-xs border border-surface-container/70">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-headline-sm font-semibold text-on-surface">
                Tenant &amp; Tier Mix
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('organizations')}
                className="text-label-sm text-primary hover:underline flex items-center gap-0.5 cursor-pointer"
              >
                <span>Inspect</span>
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="flex items-center gap-4">
              <svg viewBox="0 0 120 120" className="w-28 h-28 shrink-0">
                <circle cx="60" cy="60" r="44" fill="none" stroke="#eaedff" strokeWidth="16" />
                <circle
                  cx="60"
                  cy="60"
                  r="44"
                  fill="none"
                  stroke="#3525cd"
                  strokeWidth="16"
                  strokeDasharray="160 276"
                  transform="rotate(-90 60 60)"
                />
                <circle
                  cx="60"
                  cy="60"
                  r="44"
                  fill="none"
                  stroke="#4f46e5"
                  strokeWidth="16"
                  strokeDasharray="72 276"
                  strokeDashoffset="-160"
                  transform="rotate(-90 60 60)"
                />
                <circle
                  cx="60"
                  cy="60"
                  r="44"
                  fill="none"
                  stroke="#00659a"
                  strokeWidth="16"
                  strokeDasharray="30 276"
                  strokeDashoffset="-232"
                  transform="rotate(-90 60 60)"
                />
                <text
                  x="60"
                  y="57"
                  textAnchor="middle"
                  className="text-[14px] font-bold fill-[#131b2e]"
                >
                  1,428
                </text>
                <text x="60" y="71" textAnchor="middle" className="text-[9px] fill-[#464555]">
                  NODES
                </text>
              </svg>
              <div className="flex-1 space-y-1.5 text-body-sm">
                {[
                  { label: 'Enterprise Tier', pct: '58% (828)', color: 'bg-primary' },
                  { label: 'Scale Custom', pct: '26% (371)', color: 'bg-primary-container' },
                  { label: 'Gov & HIPAA', pct: '11% (157)', color: 'bg-tertiary-container' },
                  { label: 'Starter Node', pct: '5% (72)', color: 'bg-surface-container-highest' },
                ].map((tier) => (
                  <div key={tier.label} className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-on-surface-variant">
                      <span className={`w-2 h-2 rounded-full ${tier.color}`} />
                      {tier.label}
                    </span>
                    <span className="font-mono-data text-on-surface font-medium">{tier.pct}</span>
                  </div>
                ))}
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('crm')}
              className="mt-3 w-full py-1.5 px-3 rounded-lg bg-surface-container-low hover:bg-surface-container text-primary text-label-sm font-medium text-left flex items-center justify-between transition-colors cursor-pointer"
            >
              <span>Upgrade Candidates: 42 Starter accounts</span>
              <span>→</span>
            </button>
          </div>

          {/* Core Infrastructure SLAs */}
          <div className="bg-surface-container-lowest rounded-xl p-space-md shadow-xs border border-surface-container/70">
            <div className="flex items-center justify-between mb-2.5">
              <h3 className="text-headline-sm font-semibold text-on-surface">
                Core Infrastructure SLAs
              </h3>
              <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-micro-badge">
                All Nominal
              </span>
            </div>
            <div className="space-y-2 text-body-sm">
              {[
                { name: 'API Gateway Edge (Envoy)', val: '99.99%' },
                { name: 'Distributed Worker Queues', val: '100.0%' },
                { name: 'OIDC / SAML Identity Service', val: '99.98%' },
                { name: 'Multi-Tenant Postgres Shards', val: '12/12 Sync' },
              ].map((sla) => (
                <div
                  key={sla.name}
                  className="flex items-center justify-between p-2 rounded-lg bg-surface-container-low/70"
                >
                  <span className="flex items-center gap-2 text-on-surface">
                    <span className="w-2 h-2 rounded-full bg-emerald-500" />
                    {sla.name}
                  </span>
                  <span className="font-mono-data font-semibold text-emerald-700">{sla.val}</span>
                </div>
              ))}
            </div>
            <p className="mt-2.5 text-[11px] font-mono-data text-on-surface-variant">
              Global latency: 14.2ms avg · All systems nominal
            </p>
          </div>
        </div>
      </section>

      {/* Bottom Operations Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-space-md">
        {/* Left 7 Cols: Critical Project Milestones */}
        <div className="lg:col-span-7 bg-surface-container-lowest rounded-xl p-space-md shadow-xs border border-surface-container/70">
          <div className="flex items-center justify-between pb-2.5 mb-2 border-b border-surface-container">
            <div>
              <h3 className="text-headline-sm text-on-surface font-semibold">
                Critical Project Milestones
              </h3>
              <p className="text-body-sm text-on-surface-variant">
                Cross-tenant delivery tracking for Q4 executive milestones
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('projects')}
              className="text-label-sm text-primary hover:underline cursor-pointer"
            >
              Open Sprint Board →
            </button>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="text-label-sm text-on-surface-variant border-b border-surface-container">
                  <th className="py-2 px-2">Milestone</th>
                  <th className="py-2 px-2">Lead</th>
                  <th className="py-2 px-2">Progress</th>
                  <th className="py-2 px-2">Target</th>
                  <th className="py-2 px-2">Priority</th>
                  <th className="py-2 px-2 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-container-low">
                {[
                  {
                    name: 'Global Identity SSO Rollout',
                    org: 'Acme Enterprise Core',
                    lead: 'SJ',
                    leadName: 'S. Jenkins',
                    pct: 94,
                    barColor: 'bg-emerald-500',
                    date: 'Nov 04',
                    prio: 'P0 Urgent',
                    prioCls: 'bg-rose-50 text-rose-700',
                    status: 'On Track',
                    statusCls: 'bg-emerald-50 text-emerald-700',
                    dotCls: 'bg-emerald-500',
                  },
                  {
                    name: 'Core Banking Microservices Migration',
                    org: 'Vanguard Bio-Technologies',
                    lead: 'DK',
                    leadName: 'D. Kim',
                    pct: 62,
                    barColor: 'bg-amber-500',
                    date: 'Nov 18',
                    prio: 'P1 High',
                    prioCls: 'bg-amber-50 text-amber-700',
                    status: 'At Risk',
                    statusCls: 'bg-amber-50 text-amber-700',
                    dotCls: 'bg-amber-500',
                  },
                  {
                    name: 'Omni-channel Checkout Engine',
                    org: 'OmniRetail Direct Group',
                    lead: 'AL',
                    leadName: 'A. Liu',
                    pct: 88,
                    barColor: 'bg-primary',
                    date: 'Nov 22',
                    prio: 'P1 High',
                    prioCls: 'bg-amber-50 text-amber-700',
                    status: 'On Track',
                    statusCls: 'bg-emerald-50 text-emerald-700',
                    dotCls: 'bg-emerald-500',
                  },
                  {
                    name: 'Automated Compliance Audit v2.4',
                    org: 'Internal SecOps & SOC2',
                    lead: 'MR',
                    leadName: 'M. Ross',
                    pct: 73,
                    barColor: 'bg-primary',
                    date: 'Dec 01',
                    prio: 'P2 Normal',
                    prioCls: 'bg-surface-container-high text-on-surface',
                    status: 'In Review',
                    statusCls: 'bg-sky-50 text-sky-700',
                    dotCls: 'bg-sky-500',
                  },
                ].map((row) => (
                  <tr
                    key={row.name}
                    onClick={() => onNavigate('projects')}
                    className="hover:bg-surface-container-low/60 transition-colors cursor-pointer"
                  >
                    <td className="py-3 px-2">
                      <div className="text-label-md text-on-surface font-semibold">{row.name}</div>
                      <div className="text-micro-badge text-on-surface-variant">{row.org}</div>
                    </td>
                    <td className="py-3 px-2">
                      <div className="flex items-center gap-1.5">
                        <div className="w-6 h-6 rounded-full bg-primary/15 text-primary flex items-center justify-center text-[10px] font-semibold">
                          {row.lead}
                        </div>
                        <span className="text-label-sm">{row.leadName}</span>
                      </div>
                    </td>
                    <td className="py-3 px-2">
                      <div className="w-24">
                        <div className="text-[11px] font-mono-data mb-1">{row.pct}%</div>
                        <div className="w-full bg-surface-container h-1.5 rounded-full overflow-hidden">
                          <div
                            className={`${row.barColor} h-1.5 rounded-full`}
                            style={{ width: `${row.pct}%` }}
                          />
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-2 font-mono-data text-on-surface-variant whitespace-nowrap">
                      {row.date}
                    </td>
                    <td className="py-3 px-2">
                      <span className={`px-2 py-0.5 rounded font-micro-badge ${row.prioCls}`}>
                        {row.prio}
                      </span>
                    </td>
                    <td className="py-3 px-2 text-right">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-micro-badge ${row.statusCls}`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${row.dotCls}`} />
                        {row.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right 5 Cols: Pending Executive Approvals & Executive Audit Log */}
        <div className="lg:col-span-5 flex flex-col gap-space-md">
          <div className="rounded-xl bg-surface-container-lowest p-space-md shadow-xs border border-surface-container/70">
            <div className="flex items-center justify-between pb-2 mb-2 border-b border-surface-container">
              <div className="flex items-center gap-2">
                <span className="flex items-center justify-center w-5 h-5 rounded-full bg-rose-100 text-rose-700 font-micro-badge font-bold">
                  {pendingCount}
                </span>
                <h3 className="text-headline-sm text-on-surface font-semibold">
                  Pending Executive Approvals
                </h3>
              </div>
              <span className="text-micro-badge text-rose-600 uppercase tracking-wider">
                {pendingCount > 0 ? 'Action Req.' : 'All Cleared'}
              </span>
            </div>
            <div className="space-y-2.5">
              {approvals.map((app) => (
                <div
                  key={app.id}
                  className="p-2.5 rounded-lg bg-surface-container-low flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-label-md text-on-surface font-semibold truncate">
                      {app.title}
                    </p>
                    <p className="text-body-sm text-on-surface-variant truncate">{app.meta}</p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {app.approved ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-100 text-emerald-800 text-label-sm font-semibold">
                        <Check className="w-3.5 h-3.5" /> Signed
                      </span>
                    ) : (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            onShowToast(`Opened review dossier for "${app.title}"`, 'info')
                          }
                          className="px-2.5 py-1 rounded bg-surface-container text-on-surface hover:bg-surface-container-high text-label-sm transition-colors cursor-pointer"
                        >
                          {app.secondaryLabel}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleApprove(app.id, app.title)}
                          className={`px-2.5 py-1 rounded text-on-primary text-label-sm shadow-xs transition-colors cursor-pointer ${
                            app.tone === 'emerald'
                              ? 'bg-emerald-600 hover:bg-emerald-700'
                              : 'bg-primary hover:bg-primary-container'
                          }`}
                        >
                          {app.actionLabel}
                        </button>
                      </>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl bg-surface-container-lowest p-space-md shadow-xs border border-surface-container/70">
            <div className="flex items-center justify-between pb-2 mb-2 border-b border-surface-container">
              <h3 className="text-headline-sm text-on-surface font-semibold">
                Executive Audit Log
              </h3>
              <span className="text-micro-badge text-on-surface-variant">Immutable Ledger</span>
            </div>
            <div className="space-y-3">
              <div className="flex items-start gap-2.5">
                <div className="w-7 h-7 rounded-full bg-primary text-on-primary flex items-center justify-center shrink-0 text-[11px] font-bold mt-0.5">
                  SJ
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-body-sm text-on-surface leading-tight">
                    <strong>Sarah Jenkins</strong> updated RBAC policy for European Tenant clusters.
                  </p>
                  <span className="font-mono-data text-on-surface-variant text-[11px]">
                    8 mins ago · SecOps Log #941
                  </span>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <div className="w-7 h-7 rounded-full bg-surface-container-highest text-primary flex items-center justify-center shrink-0 mt-0.5">
                  <CloudCog className="w-4 h-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-body-sm text-on-surface leading-tight">
                    <strong>System Daemon</strong> triggered Automated DB Snapshot (2.1TB
                    encrypted).
                  </p>
                  <span className="font-mono-data text-on-surface-variant text-[11px]">
                    24 mins ago · RDS Aurora US-East
                  </span>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <div className="w-7 h-7 rounded-full bg-secondary text-on-secondary flex items-center justify-center shrink-0 text-[11px] font-bold mt-0.5">
                  DK
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-body-sm text-on-surface leading-tight">
                    <strong>David Kim</strong> approved $140,000 procurement invoice for Datadog APM
                    renewal.
                  </p>
                  <span className="font-mono-data text-on-surface-variant text-[11px]">
                    1 hour ago · Finance Ledger #1184
                  </span>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <div className="w-7 h-7 rounded-full bg-surface-container-high text-on-surface-variant flex items-center justify-center shrink-0 mt-0.5">
                  <UserPlus className="w-4 h-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-body-sm text-on-surface leading-tight">
                    <strong>14 new SAML enterprise seats</strong> provisioned for HyperScale
                    Logistics.
                  </p>
                  <span className="font-mono-data text-on-surface-variant text-[11px]">
                    2.5 hours ago · Okta Directory Hook
                  </span>
                </div>
              </div>
            </div>
            <div className="mt-3 pt-2 border-t border-surface-container text-center">
              <button
                type="button"
                onClick={() => onNavigate('audit-logs')}
                className="text-label-sm text-primary hover:underline cursor-pointer"
              >
                Export Complete Compliance Audit Log →
              </button>
            </div>
          </div>
        </div>
      </section>

      <ModalShell
        open={metricModalOpen}
        onClose={() => setMetricModalOpen(false)}
        title="Pin Custom Executive KPI Tile"
        subtitle="Select a telemetry or financial formula to bind to the Executive Overview grid."
        maxWidth="max-w-md"
      >
        <div className="space-y-4">
          <div>
            <label className="text-label-sm font-semibold text-on-surface block mb-1">
              Metric Title
            </label>
            <input
              value={customMetricName}
              onChange={(e) => setCustomMetricName(e.target.value)}
              placeholder="e.g., Enterprise Net Dollar Retention (NDR)"
              className="w-full h-9 px-3 rounded-lg bg-surface-container-low border border-surface-container text-body-sm focus:outline-none focus:ring-2 focus:ring-primary/25"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setMetricModalOpen(false)}
              className="px-3.5 py-2 rounded-lg bg-surface-container text-on-surface text-label-sm cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                onShowToast(
                  `Pinned metric "${customMetricName || 'Enterprise Net Dollar Retention'}" to board`,
                  'success',
                );
                setCustomMetricName('');
                setMetricModalOpen(false);
              }}
              className="px-4 py-2 rounded-lg bg-primary text-on-primary text-label-sm font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5" /> Pin KPI Tile
            </button>
          </div>
        </div>
      </ModalShell>
    </div>
  );
}
