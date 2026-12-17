import React, { useState } from 'react';
import { Gauge, Zap, Plus, RefreshCw } from 'lucide-react';
import { PageId, ToastType } from '../types';
import { DeveloperSubNav, ModalShell } from '../components/ui/SharedPrimitives';

interface RouteQuota {
  id: string;
  method: 'POST' | 'GET';
  path: string;
  routeKey: string;
  boundSa: string;
  limitRpm: number;
  currentRpm: number;
  burstReservePct: number;
  status: 'Optimal' | 'Near Limit' | 'Throttling';
  policies: { name: string; desc: string; enabled: boolean }[];
}

const INITIAL_ROUTES: RouteQuota[] = [
  {
    id: 'rt-1',
    method: 'POST',
    path: '/v1/events/ingest',
    routeKey: 'route_events_ingest_v1',
    boundSa: 'svc_etl_stream_prod',
    limitRpm: 50000,
    currentRpm: 48200,
    burstReservePct: 18,
    status: 'Throttling',
    policies: [
      {
        name: 'Spillover DLQ Queueing',
        desc: 'Spool excess overflow to Kafka DLQ instead of 429',
        enabled: true,
      },
      {
        name: 'Strict IP CIDR Partitioning',
        desc: 'Isolate token buckets per subnet',
        enabled: true,
      },
    ],
  },
  {
    id: 'rt-2',
    method: 'GET',
    path: '/v1/crm/contacts',
    routeKey: 'route_crm_contacts_v1',
    boundSa: 'svc_salesforce_sync',
    limitRpm: 25000,
    currentRpm: 9400,
    burstReservePct: 86,
    status: 'Optimal',
    policies: [
      {
        name: 'Spillover DLQ Queueing',
        desc: 'Spool excess overflow to Kafka DLQ',
        enabled: false,
      },
      {
        name: 'Strict IP CIDR Partitioning',
        desc: 'Isolate token buckets per subnet',
        enabled: true,
      },
    ],
  },
  {
    id: 'rt-3',
    method: 'POST',
    path: '/v1/billing/invoices/reconcile',
    routeKey: 'route_billing_reconcile_v1',
    boundSa: 'key_billing_live_prod',
    limitRpm: 10000,
    currentRpm: 8420,
    burstReservePct: 32,
    status: 'Near Limit',
    policies: [
      { name: 'Spillover DLQ Queueing', desc: 'Spool excess overflow to Kafka DLQ', enabled: true },
      {
        name: 'Strict IP CIDR Partitioning',
        desc: 'Isolate token buckets per subnet',
        enabled: true,
      },
    ],
  },
  {
    id: 'rt-4',
    method: 'GET',
    path: '/v1/analytics/export/parquet',
    routeKey: 'route_analytics_parquet_v1',
    boundSa: 'NEXUS_BI_WRITER',
    limitRpm: 5000,
    currentRpm: 1200,
    burstReservePct: 92,
    status: 'Optimal',
    policies: [
      { name: 'Spillover DLQ Queueing', desc: 'Spool excess overflow', enabled: true },
      {
        name: 'Strict IP CIDR Partitioning',
        desc: 'Isolate token buckets per subnet',
        enabled: true,
      },
    ],
  },
  {
    id: 'rt-5',
    method: 'POST',
    path: '/v1/webhooks/dispatch',
    routeKey: 'route_webhooks_dispatch_v1',
    boundSa: 'Apex-Webhook-Broker/4.18',
    limitRpm: 40000,
    currentRpm: 11800,
    burstReservePct: 94,
    status: 'Optimal',
    policies: [
      {
        name: 'Spillover DLQ Queueing',
        desc: 'Pass transactional overflow to dead-letter queue spool',
        enabled: true,
      },
      {
        name: 'Strict IP CIDR Partitioning',
        desc: 'Segregate bucket per client IP subnet to prevent noisy neighbors',
        enabled: true,
      },
    ],
  },
];

export function RateLimitsPage({
  activePage,
  onNavigate,
  onShowToast,
}: {
  activePage: PageId;
  onNavigate: (page: PageId) => void;
  onShowToast: (msg: string, type?: ToastType) => void;
}) {
  const [routes, setRoutes] = useState<RouteQuota[]>(INITIAL_ROUTES);
  const [selectedId, setSelectedId] = useState('rt-5');
  const [ruleOpen, setRuleOpen] = useState(false);
  const [newPath, setNewPath] = useState('');
  const [newLimit, setNewLimit] = useState('30000');

  const selected = routes.find((r) => r.id === selectedId) ?? routes[0];

  const simulateBurst = () => {
    setRoutes((prev) =>
      prev.map((r) => {
        if (r.id !== selected.id) return r;
        const bumped = Math.min(r.limitRpm, Math.round(r.currentRpm + r.limitRpm * 0.22));
        const ratio = bumped / r.limitRpm;
        return {
          ...r,
          currentRpm: bumped,
          burstReservePct: Math.max(8, Math.round((1 - ratio) * 100)),
          status: ratio > 0.9 ? 'Throttling' : ratio > 0.75 ? 'Near Limit' : 'Optimal',
        };
      }),
    );
    onShowToast(`Simulated +22% burst load on ${selected.path} via Redis Shard #4`, 'warning');
  };

  const togglePolicy = (policyName: string) => {
    setRoutes((prev) =>
      prev.map((r) =>
        r.id === selected.id
          ? {
              ...r,
              policies: r.policies.map((p) =>
                p.name === policyName ? { ...p, enabled: !p.enabled } : p,
              ),
            }
          : r,
      ),
    );
  };

  const handleCreateRule = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPath.trim()) return;
    const lim = Math.max(1000, Number(newLimit) || 30000);
    const created: RouteQuota = {
      id: `rt-${Date.now()}`,
      method: 'POST',
      path: newPath.trim(),
      routeKey: `route_custom_${Date.now().toString().slice(-4)}`,
      boundSa: 'nexus-gateway-default',
      limitRpm: lim,
      currentRpm: Math.round(lim * 0.15),
      burstReservePct: 95,
      status: 'Optimal',
      policies: [
        {
          name: 'Spillover DLQ Queueing',
          desc: 'Pass overflow to dead-letter queue',
          enabled: true,
        },
        { name: 'Strict IP CIDR Partitioning', desc: 'Segregate bucket per subnet', enabled: true },
      ],
    };
    setRoutes((prev) => [created, ...prev]);
    setSelectedId(created.id);
    setNewPath('');
    setRuleOpen(false);
    onShowToast(`Created Redis token-bucket rule for ${created.path}`, 'success');
  };

  return (
    <div className="space-y-space-lg">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-space-md">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-headline-lg text-on-surface font-semibold">
              Rate Limits &amp; Tier Quotas
            </h1>
            <span className="px-2 py-0.5 rounded bg-surface-container font-mono-data text-[11px] text-primary">
              Sub-module 15E
            </span>
          </div>
          <p className="text-body-sm text-on-surface-variant mt-1">
            Distributed Redis token-bucket enforcement, Envoy edge WAF throttling, and burst reserve
            governance.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={simulateBurst}
            className="h-9 px-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 hover:bg-amber-100 text-label-sm font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <Zap className="w-3.5 h-3.5" /> Simulate Burst Load
          </button>
          <button
            type="button"
            onClick={() =>
              onShowToast('Submitted quota ceiling increase request (+50M/mo)', 'info')
            }
            className="h-9 px-3 rounded-xl bg-surface-container-lowest border border-surface-container text-label-sm font-medium cursor-pointer"
          >
            Request Quota Increase
          </button>
          <button
            type="button"
            onClick={() => setRuleOpen(true)}
            className="h-9 px-4 rounded-xl bg-primary hover:bg-primary-container text-on-primary text-label-sm font-semibold flex items-center gap-1.5 shadow-xs cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Create Policy Rule
          </button>
        </div>
      </div>

      <DeveloperSubNav activePage={activePage} onNavigate={onNavigate} onShowToast={onShowToast} />

      {/* 4 KPIs */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-space-md">
        {[
          {
            label: 'Aggregate Ingestion',
            val: '148.6M / 200M',
            sub: '74.3% of Enterprise Platinum ceiling',
          },
          {
            label: '429 Rate-Limited (24h)',
            val: '1,284 req',
            sub: '0.0008% of total edge traffic',
          },
          {
            label: 'Token Bucket Reserve',
            val: '98.4%',
            sub: '9 Active AWS ElastiCache Redis Shards',
          },
          { label: 'Concurrency Sockets', val: '420 / 500', sub: 'HTTP/2 gRPC multiplexed pools' },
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

      {/* 7/5 Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-space-md items-start">
        <div className="lg:col-span-7 bg-surface-container-lowest rounded-xl shadow-xs border border-surface-container/70 overflow-hidden">
          <div className="px-4 py-3 bg-surface-container-low/60 border-b border-surface-container flex items-center justify-between">
            <span className="text-headline-sm font-semibold text-on-surface flex items-center gap-2">
              <Gauge className="w-4 h-4 text-primary" /> Route Enforcement Ledger
            </span>
            <span className="font-mono-data text-[11px] text-on-surface-variant">
              Click a route to inspect token bucket
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="bg-surface-container-low/40 text-label-sm text-on-surface-variant border-b border-surface-container">
                  <th className="py-2.5 px-4">Endpoint Route</th>
                  <th className="py-2.5 px-3">Throughput</th>
                  <th className="py-2.5 px-3">Reserve</th>
                  <th className="py-2.5 px-4 text-right">State</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-container-low">
                {routes.map((r) => {
                  const isSel = r.id === selected.id;
                  return (
                    <tr
                      key={r.id}
                      onClick={() => setSelectedId(r.id)}
                      className={`cursor-pointer transition-colors ${
                        isSel ? 'bg-primary-fixed/35' : 'hover:bg-surface-container-low/60'
                      }`}
                    >
                      <td className="py-3 px-4">
                        <div className="font-mono-data text-on-surface font-semibold">
                          <span className="text-primary mr-1.5">{r.method}</span>
                          {r.path}
                        </div>
                        <div className="font-mono-data text-[11px] text-on-surface-variant">
                          {r.boundSa}
                        </div>
                      </td>
                      <td className="py-3 px-3 font-mono-data text-[11px]">
                        {r.currentRpm.toLocaleString()} / {r.limitRpm.toLocaleString()} rpm
                      </td>
                      <td className="py-3 px-3 font-mono-data text-[11px]">{r.burstReservePct}%</td>
                      <td className="py-3 px-4 text-right">
                        <span
                          className={`px-2 py-0.5 rounded-full text-micro-badge font-semibold ${
                            r.status === 'Throttling'
                              ? 'bg-rose-50 text-rose-800'
                              : r.status === 'Near Limit'
                                ? 'bg-amber-50 text-amber-800'
                                : 'bg-emerald-50 text-emerald-800'
                          }`}
                        >
                          {r.status}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right 5 Cols: Route Quota Inspector */}
        <div className="lg:col-span-5 bg-surface-container-lowest rounded-xl p-5 shadow-xs border border-surface-container/70 space-y-4 sticky top-20">
          <div>
            <span className="font-mono-data text-primary font-semibold">{selected.routeKey}</span>
            <h2 className="font-mono-data text-headline-sm font-bold text-on-surface mt-0.5">
              {selected.method} {selected.path}
            </h2>
            <p className="text-body-sm text-on-surface-variant">
              Bound Service Account:{' '}
              <span className="font-mono-data text-on-surface">{selected.boundSa}</span>
            </p>
          </div>

          {/* Token Bucket Gauge */}
          <div className="p-3.5 rounded-xl bg-surface-container-low space-y-2">
            <div className="flex justify-between text-label-sm">
              <span className="font-semibold text-on-surface">Token-Bucket Live State</span>
              <span className="font-mono-data text-primary font-bold">
                {selected.burstReservePct}% Tokens Available
              </span>
            </div>
            <div className="w-full h-2.5 rounded-full bg-surface-container overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${
                  selected.burstReservePct < 25 ? 'bg-rose-500' : 'bg-primary'
                }`}
                style={{ width: `${selected.burstReservePct}%` }}
              />
            </div>
            <div className="flex justify-between font-mono-data text-[11px] text-on-surface-variant">
              <span>Current: {selected.currentRpm.toLocaleString()} rpm</span>
              <span>Ceiling: {selected.limitRpm.toLocaleString()} rpm</span>
            </div>
          </div>

          {/* Dynamic Response Headers */}
          <div className="p-3 rounded-lg bg-inverse-surface text-emerald-300 font-mono-data text-[11px] space-y-1">
            <div>X-RateLimit-Limit: {selected.limitRpm}</div>
            <div>X-RateLimit-Remaining: {Math.max(0, selected.limitRpm - selected.currentRpm)}</div>
            <div>X-RateLimit-Reset: 14s (Sliding Window)</div>
          </div>

          {/* Behavioral Policies */}
          <div className="space-y-2">
            <span className="text-label-sm font-semibold text-on-surface">
              Algorithmic Behavioral Policies
            </span>
            {selected.policies.map((pol) => (
              <label
                key={pol.name}
                className="flex items-center justify-between p-2.5 rounded-lg bg-surface-container-low hover:bg-surface-container cursor-pointer"
              >
                <div className="pr-3">
                  <span className="text-label-sm font-semibold text-on-surface block">
                    {pol.name}
                  </span>
                  <span className="text-body-sm text-on-surface-variant">{pol.desc}</span>
                </div>
                <input
                  type="checkbox"
                  checked={pol.enabled}
                  onChange={() => togglePolicy(pol.name)}
                  className="rounded accent-primary w-4 h-4 cursor-pointer"
                />
              </label>
            ))}
          </div>

          <div className="flex items-center gap-2 pt-2 border-t border-surface-container">
            <button
              type="button"
              onClick={() => {
                setRoutes((prev) =>
                  prev.map((r) =>
                    r.id === selected.id
                      ? {
                          ...r,
                          currentRpm: Math.round(r.limitRpm * 0.15),
                          burstReservePct: 95,
                          status: 'Optimal',
                        }
                      : r,
                  ),
                );
                onShowToast(`Flushed Redis token-bucket cache for ${selected.path}`, 'success');
              }}
              className="flex-1 py-2 rounded-lg bg-surface-container hover:bg-surface-container-high text-on-surface text-label-sm font-medium flex items-center justify-center gap-1 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Flush Bucket Cache
            </button>
            <button
              type="button"
              onClick={() => {
                setRoutes((prev) =>
                  prev.map((r) =>
                    r.id === selected.id
                      ? { ...r, limitRpm: r.limitRpm + 15000, status: 'Optimal' }
                      : r,
                  ),
                );
                onShowToast(`Applied +15,000 rpm temporary override on ${selected.path}`, 'info');
              }}
              className="flex-1 py-2 rounded-lg bg-primary hover:bg-primary-container text-on-primary text-label-sm font-semibold cursor-pointer"
            >
              Apply Temp Override
            </button>
          </div>
        </div>
      </div>

      {/* Bottom 3 Infrastructure Cards */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-space-md">
        <div className="bg-surface-container-lowest rounded-xl p-space-md shadow-xs border border-surface-container/70 space-y-2">
          <div className="flex justify-between items-center">
            <span className="text-label-sm uppercase text-on-surface-variant font-semibold">
              Distributed Redis Cluster
            </span>
            <span className="px-2 py-0.5 rounded-full bg-secondary-container text-on-secondary-fixed text-micro-badge">
              AWS ElastiCache
            </span>
          </div>
          <h4 className="text-headline-sm font-semibold">9 Active Redis Shards</h4>
          <p className="text-body-sm text-on-surface-variant">
            Cross-AZ sync latency stable at 1.4ms · 99.999% Read SLA.
          </p>
        </div>
        <div className="bg-surface-container-lowest rounded-xl p-space-md shadow-xs border border-surface-container/70 space-y-2">
          <div className="flex justify-between items-center">
            <span className="text-label-sm uppercase text-on-surface-variant font-semibold">
              Tier Quota Contract
            </span>
            <span className="px-2 py-0.5 rounded-full bg-primary-fixed text-on-primary-fixed text-micro-badge">
              Enterprise Platinum
            </span>
          </div>
          <h4 className="text-headline-sm font-semibold">200.0M Ingestion Base</h4>
          <p className="text-body-sm text-on-surface-variant">
            Soft threshold 80% · Hard ceiling 220M · Auto-burst enabled.
          </p>
        </div>
        <div className="bg-surface-container-lowest rounded-xl p-space-md shadow-xs border border-surface-container/70 space-y-2">
          <div className="flex justify-between items-center">
            <span className="text-label-sm uppercase text-on-surface-variant font-semibold">
              Edge WAF Throttling
            </span>
            <span className="px-2 py-0.5 rounded-full bg-secondary-container text-on-secondary-fixed text-micro-badge">
              Cloudflare + Envoy
            </span>
          </div>
          <h4 className="text-headline-sm font-semibold">Zero Bypass Events</h4>
          <p className="text-body-sm text-on-surface-variant">
            Distributed edge PoPs absorb spikes before internal buses.
          </p>
        </div>
      </section>

      <ModalShell
        open={ruleOpen}
        onClose={() => setRuleOpen(false)}
        title="Create Rate-Limit Enforcement Rule"
        subtitle="Deploys sliding-window token bucket rule to all 18 Envoy Edge PoPs."
        maxWidth="max-w-md"
      >
        <form onSubmit={handleCreateRule} className="space-y-4">
          <div>
            <label className="text-label-sm font-semibold text-on-surface block mb-1">
              Route Path
            </label>
            <input
              required
              value={newPath}
              onChange={(e) => setNewPath(e.target.value)}
              placeholder="/v1/audit/stream"
              className="w-full h-9 px-3 rounded-lg bg-surface-container-low border border-surface-container font-mono-data text-body-sm"
            />
          </div>
          <div>
            <label className="text-label-sm font-semibold text-on-surface block mb-1">
              Ceiling (req/min)
            </label>
            <input
              required
              type="number"
              value={newLimit}
              onChange={(e) => setNewLimit(e.target.value)}
              className="w-full h-9 px-3 rounded-lg bg-surface-container-low border border-surface-container font-mono-data text-body-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setRuleOpen(false)}
              className="px-4 py-2 rounded-lg bg-surface-container text-on-surface text-label-sm cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-primary text-on-primary text-label-sm font-semibold cursor-pointer"
            >
              Deploy Rule
            </button>
          </div>
        </form>
      </ModalShell>
    </div>
  );
}
