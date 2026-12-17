import React, { useState } from 'react';
import {
  BarChart3,
  Download,
  Plus,
  TrendingUp,
  Activity,
  Server,
  CalendarClock,
  ArrowUpRight,
} from 'lucide-react';
import { ToastType } from '../types';
import { ModalShell } from '../components/ui/SharedPrimitives';

const COHORT_MOM = [
  { month: 'Jun 24', newArr: 1.4, expansion: 0.9, contraction: 0.15 },
  { month: 'Jul 24', newArr: 1.6, expansion: 1.05, contraction: 0.12 },
  { month: 'Aug 24', newArr: 1.85, expansion: 1.2, contraction: 0.1 },
  { month: 'Sep 24', newArr: 2.1, expansion: 1.35, contraction: 0.08 },
  { month: 'Oct 24', newArr: 2.35, expansion: 1.5, contraction: 0.09 },
  { month: 'Nov 24', newArr: 2.6, expansion: 1.72, contraction: 0.07 },
  { month: 'Dec 24', newArr: 2.9, expansion: 1.95, contraction: 0.05 },
  { month: 'Jan 25 (AI)', newArr: 3.3, expansion: 2.2, contraction: 0.04, forecast: true },
];

export function AnalyticsPage({
  onShowToast,
}: {
  onShowToast: (msg: string, type?: ToastType) => void;
}) {
  const [timeframe, setTimeframe] = useState('Last 30 Days');
  const [cadence, setCadence] = useState<'MoM' | 'QoQ'>('MoM');
  const [reportOpen, setReportOpen] = useState(false);
  const [reportTitle, setReportTitle] = useState('');
  const [reports, setReports] = useState([
    {
      name: 'Executive SaaS Unit Economics & NRR Cohort',
      freq: 'Every Monday · 07:00 UTC',
      recipients: 'Board & C-Suite (8)',
      format: 'PDF + Parquet',
      status: 'Active',
    },
    {
      name: 'Multi-Tenant Seat Saturation & Overages',
      freq: 'Daily · 00:15 UTC',
      recipients: 'RevOps & Account Execs (14)',
      format: 'CSV + Slack',
      status: 'Active',
    },
    {
      name: 'Regional Latency p95/p99 Infrastructure Digest',
      freq: 'Hourly Rollup',
      recipients: 'SRE On-Call Pager',
      format: 'JSON Webhook',
      status: 'Active',
    },
  ]);

  const handleCreateReport = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportTitle.trim()) return;
    setReports((prev) => [
      {
        name: reportTitle.trim(),
        freq: 'Weekly · Fridays 09:00 UTC',
        recipients: 'Sarah Jenkins + SecOps',
        format: 'PDF + CSV',
        status: 'Active',
      },
      ...prev,
    ]);
    setReportTitle('');
    setReportOpen(false);
    onShowToast('Scheduled custom BI report pipeline', 'success');
  };

  return (
    <div className="space-y-space-lg">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-space-md">
        <div>
          <h1 className="text-headline-lg text-on-surface font-semibold">
            Analytics &amp; Executive Business Intelligence
          </h1>
          <p className="text-body-sm text-on-surface-variant mt-1">
            Cohort retention physics, expansion ARR attribution, cluster latency p95/p99, and
            scheduled BI exports.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={timeframe}
            onChange={(e) => setTimeframe(e.target.value)}
            className="h-9 px-3 rounded-xl bg-surface-container-lowest border border-surface-container text-label-sm font-medium cursor-pointer"
          >
            <option>Last 30 Days</option>
            <option>Last 90 Days</option>
            <option>Fiscal Year 2024</option>
          </select>
          <span className="h-9 px-3 rounded-xl bg-surface-container-low text-label-sm font-medium flex items-center text-on-surface-variant">
            All Tenants (142)
          </span>
          <button
            type="button"
            onClick={() =>
              onShowToast('Exported Executive BI Pack (PDF + CSV + Parquet)', 'success')
            }
            className="h-9 px-3.5 rounded-xl bg-surface-container-lowest border border-surface-container text-label-sm font-medium flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> Export BI Pack
          </button>
          <button
            type="button"
            onClick={() => setReportOpen(true)}
            className="h-9 px-4 rounded-xl bg-primary hover:bg-primary-container text-on-primary text-label-sm font-semibold flex items-center gap-1.5 shadow-xs cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Create Custom Report
          </button>
        </div>
      </div>

      {/* 4 KPIs */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-space-md">
        {[
          {
            label: 'Net ARR Growth',
            val: '$12.45M',
            delta: '+18.4%',
            sub: 'Net new + expansion minus contraction',
          },
          {
            label: 'Gross Retention (GRR)',
            val: '98.4%',
            delta: 'Top Decile',
            sub: 'Enterprise SLA renewal velocity',
          },
          {
            label: 'Net Retention (NRR)',
            val: '134.2%',
            delta: '+4.1% YoY',
            sub: 'Driven by seat & throughput upgrades',
          },
          {
            label: 'Efficiency & Uptime',
            val: '99.994%',
            delta: '18ms p50',
            sub: 'Global Envoy + Aurora multi-AZ',
          },
        ].map((k) => (
          <div
            key={k.label}
            className="bg-surface-container-lowest rounded-xl p-space-md shadow-xs border border-surface-container/70"
          >
            <div className="flex items-center justify-between">
              <span className="text-label-sm text-on-surface-variant font-medium">{k.label}</span>
              <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-mono-data text-[10px]">
                {k.delta}
              </span>
            </div>
            <div className="text-headline-md font-bold text-on-surface mt-1 tabular-nums">
              {k.val}
            </div>
            <div className="text-body-sm text-on-surface-variant mt-0.5">{k.sub}</div>
          </div>
        ))}
      </section>

      {/* 7/5 Split: Cohort Stacked Chart + Tenant Saturation */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-space-md">
        <div className="lg:col-span-7 bg-surface-container-lowest rounded-xl p-space-lg shadow-xs border border-surface-container/70 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-headline-sm font-semibold text-on-surface">
                Revenue Cohorts &amp; ARR Trajectory
              </h2>
              <p className="text-body-sm text-on-surface-variant">
                New ARR vs Expansion ARR vs Contraction ({cadence})
              </p>
            </div>
            <div className="inline-flex p-0.5 rounded-lg bg-surface-container-low">
              {(['MoM', 'QoQ'] as const).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCadence(c)}
                  className={`px-2.5 py-1 rounded text-label-sm font-medium cursor-pointer ${
                    cadence === c
                      ? 'bg-surface-container-lowest text-primary shadow-2xs font-semibold'
                      : 'text-on-surface-variant'
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>

          {/* Stacked Bar Chart */}
          <div className="grid grid-cols-8 gap-2.5 items-end h-52 pt-4 pb-2 border-b border-surface-container">
            {COHORT_MOM.map((bar) => {
              const mult = cadence === 'QoQ' ? 1.15 : 1;
              const newH = Math.round(bar.newArr * 30 * mult);
              const expH = Math.round(bar.expansion * 30 * mult);
              return (
                <div
                  key={bar.month}
                  className="flex flex-col items-center gap-1.5 h-full justify-end"
                >
                  <div className="w-full max-w-[38px] flex flex-col justify-end rounded-t-lg overflow-hidden">
                    <div
                      className={`w-full ${bar.forecast ? 'bg-primary-container/60 border border-dashed border-primary' : 'bg-emerald-500'}`}
                      style={{ height: `${expH}px` }}
                      title={`Expansion: $${bar.expansion}M`}
                    />
                    <div
                      className={`w-full ${bar.forecast ? 'bg-primary/50' : 'bg-primary'}`}
                      style={{ height: `${newH}px` }}
                      title={`New ARR: $${bar.newArr}M`}
                    />
                  </div>
                  <span className="font-mono-data text-[10px] text-on-surface-variant text-center leading-tight">
                    {bar.month}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-4 text-label-sm text-on-surface-variant">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-primary" /> New ARR
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-emerald-500" /> Expansion ARR
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-primary/40 border border-dashed border-primary" />{' '}
              AI Projected
            </span>
          </div>
        </div>

        {/* Right 5 Cols: Tenant Revenue & Seat Saturation */}
        <div className="lg:col-span-5 bg-surface-container-lowest rounded-xl p-space-lg shadow-xs border border-surface-container/70 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-headline-sm font-semibold text-on-surface">
              Tenant Revenue &amp; Seat Saturation
            </h2>
            <BarChart3 className="w-4 h-4 text-primary" />
          </div>
          <div className="space-y-3">
            {[
              { name: 'Acme Global Inc.', arrShare: '28% ARR', seatPct: 96, tone: 'bg-rose-500' },
              {
                name: 'Weyland-Yutani Corp',
                arrShare: '22% ARR',
                seatPct: 88,
                tone: 'bg-amber-500',
              },
              {
                name: 'Cyberdyne Systems GmbH',
                arrShare: '18% ARR',
                seatPct: 74,
                tone: 'bg-primary',
              },
              {
                name: 'Stark Industries LLC',
                arrShare: '15% ARR',
                seatPct: 62,
                tone: 'bg-emerald-500',
              },
            ].map((t) => (
              <div key={t.name} className="p-3 rounded-xl bg-surface-container-low space-y-1.5">
                <div className="flex items-center justify-between text-label-md">
                  <span className="font-semibold text-on-surface">{t.name}</span>
                  <span className="font-mono-data text-primary">
                    {t.arrShare} · {t.seatPct}% seats
                  </span>
                </div>
                <div className="w-full h-2 rounded-full bg-surface-container overflow-hidden">
                  <div
                    className={`h-full rounded-full ${t.tone}`}
                    style={{ width: `${t.seatPct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Forecast & Telemetry 2-col */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-space-md">
        <div className="bg-surface-container-lowest rounded-xl p-space-lg shadow-xs border border-surface-container/70 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-headline-sm font-semibold text-on-surface flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-primary" /> Customer Churn &amp; Expansion
              Forecast
            </h3>
            <span className="font-mono-data text-[11px] text-emerald-700">Net +$780k Pipeline</span>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="p-3 rounded-xl bg-rose-50/70">
              <span className="text-micro-badge text-rose-800 block">3 Downsell Risks</span>
              <span className="text-headline-sm font-bold text-rose-900 tabular-nums">
                $340,000
              </span>
            </div>
            <div className="p-3 rounded-xl bg-emerald-50/70">
              <span className="text-micro-badge text-emerald-800 block">8 Expansion Signals</span>
              <span className="text-headline-sm font-bold text-emerald-900 tabular-nums">
                +$1,120,000
              </span>
            </div>
          </div>
          <div className="space-y-2 text-body-sm">
            <div className="flex items-center justify-between p-2.5 rounded-lg bg-surface-container-low">
              <span>Stark Dynamics · Seat Utilization 41%</span>
              <button
                type="button"
                onClick={() =>
                  onShowToast('Triggered CSM retention playbook for Stark Dynamics', 'info')
                }
                className="px-2.5 py-1 rounded bg-rose-100 text-rose-800 text-label-sm font-semibold cursor-pointer"
              >
                Mitigate
              </button>
            </div>
            <div className="flex items-center justify-between p-2.5 rounded-lg bg-surface-container-low">
              <span>Massive Dynamic &amp; Initech · 98% Quota</span>
              <button
                type="button"
                onClick={() =>
                  onShowToast('Generated Enterprise Platinum upgrade quote', 'success')
                }
                className="px-2.5 py-1 rounded bg-primary text-on-primary text-label-sm font-semibold flex items-center gap-1 cursor-pointer"
              >
                Upgrade Tier <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        <div className="bg-surface-container-lowest rounded-xl p-space-lg shadow-xs border border-surface-container/70 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-headline-sm font-semibold text-on-surface flex items-center gap-2">
              <Activity className="w-4 h-4 text-primary" /> Cluster Telemetry &amp; Resource
              Footprint
            </h3>
            <span className="font-mono-data text-[11px] text-on-surface-variant">
              p50 18ms · p95 42ms · p99 68ms
            </span>
          </div>
          <div className="space-y-2.5">
            {[
              { region: 'US-East-1 (N. Virginia)', load: 68, latency: '14ms' },
              { region: 'EU-Central-1 (Frankfurt)', load: 41, latency: '21ms' },
              { region: 'AP-Southeast-1 (Singapore)', load: 24, latency: '29ms' },
            ].map((reg) => (
              <div key={reg.region} className="p-2.5 rounded-lg bg-surface-container-low space-y-1">
                <div className="flex justify-between text-label-sm">
                  <span className="font-medium text-on-surface flex items-center gap-1.5">
                    <Server className="w-3.5 h-3.5 text-primary" /> {reg.region}
                  </span>
                  <span className="font-mono-data text-on-surface-variant">
                    {reg.load}% CPU · {reg.latency}
                  </span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-surface-container overflow-hidden">
                  <div
                    className="bg-primary h-full rounded-full"
                    style={{ width: `${reg.load}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Scheduled Reports Ledger */}
      <div className="bg-surface-container-lowest rounded-xl shadow-xs border border-surface-container/70 overflow-hidden">
        <div className="px-4 py-3 bg-surface-container-low/60 border-b border-surface-container flex items-center gap-2">
          <CalendarClock className="w-4 h-4 text-primary" />
          <h3 className="text-headline-sm font-semibold text-on-surface">
            Scheduled Reports &amp; Automated Subscriptions Ledger
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-surface-container-low/40 text-label-sm text-on-surface-variant border-b border-surface-container">
                <th className="py-2.5 px-4">Report Name</th>
                <th className="py-2.5 px-3">Cadence</th>
                <th className="py-2.5 px-3">Recipients</th>
                <th className="py-2.5 px-3">Format</th>
                <th className="py-2.5 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-surface-container-low">
              {reports.map((rep) => (
                <tr key={rep.name} className="hover:bg-surface-container-low/50">
                  <td className="py-3 px-4 text-label-md font-semibold text-on-surface">
                    {rep.name}
                  </td>
                  <td className="py-3 px-3 font-mono-data text-[11px] text-on-surface-variant">
                    {rep.freq}
                  </td>
                  <td className="py-3 px-3 text-body-sm text-on-surface">{rep.recipients}</td>
                  <td className="py-3 px-3 font-mono-data text-[11px]">{rep.format}</td>
                  <td className="py-3 px-4 text-right">
                    <button
                      type="button"
                      onClick={() =>
                        onShowToast(`Triggered on-demand dispatch for "${rep.name}"`, 'success')
                      }
                      className="text-label-sm text-primary hover:underline font-medium cursor-pointer"
                    >
                      Run Now
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <ModalShell
        open={reportOpen}
        onClose={() => setReportOpen(false)}
        title="Schedule Custom Executive BI Report"
        subtitle="Creates an automated snapshot delivered via encrypted email or S3."
        maxWidth="max-w-md"
      >
        <form onSubmit={handleCreateReport} className="space-y-4">
          <div>
            <label className="text-label-sm font-semibold text-on-surface block mb-1">
              Report Title
            </label>
            <input
              required
              value={reportTitle}
              onChange={(e) => setReportTitle(e.target.value)}
              placeholder="e.g., Q4 Net Retention by Cloud Region"
              className="w-full h-9 px-3 rounded-lg bg-surface-container-low border border-surface-container text-body-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setReportOpen(false)}
              className="px-4 py-2 rounded-lg bg-surface-container text-on-surface text-label-sm cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-primary text-on-primary text-label-sm font-semibold cursor-pointer"
            >
              Save Schedule
            </button>
          </div>
        </form>
      </ModalShell>
    </div>
  );
}
