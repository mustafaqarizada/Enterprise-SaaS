import React, { useState } from 'react';
import {
  Plug,
  RefreshCw,
  KeyRound,
  PauseCircle,
  LayoutGrid,
  List,
  ShieldCheck,
  Router,
} from 'lucide-react';
import { PageId, ToastType } from '../types';
import { DeveloperSubNav } from '../components/ui/SharedPrimitives';

interface IntegrationConnector {
  id: string;
  name: string;
  category: string;
  version: string;
  auth: string;
  serviceAcct: string;
  orgId: string;
  quotaUsed: number;
  quotaMax: number;
  status: 'Connected' | 'Paused';
  rules: { name: string; mode: string; enabled: boolean }[];
}

const INITIAL_CONNECTORS: IntegrationConnector[] = [
  {
    id: 'sf',
    name: 'Salesforce Enterprise',
    category: 'CRM & Pipeline',
    version: 'v58.0 API · Production Org',
    auth: 'OAuth 2.0 PKCE',
    serviceAcct: 'admin-secops@acme.com',
    orgId: '00D800000000abcAAA',
    quotaUsed: 42800,
    quotaMax: 100000,
    status: 'Connected',
    rules: [
      { name: 'Accounts & Orgs', mode: 'Two-way Sync', enabled: true },
      { name: 'Contacts & Leads', mode: 'Two-way Sync', enabled: true },
      { name: 'Pipeline Deals', mode: 'Nexus → Salesforce', enabled: true },
      { name: 'Invoices & Billing', mode: 'Read-only Sync', enabled: false },
    ],
  },
  {
    id: 'ns',
    name: 'NetSuite ERP',
    category: 'Finance & GL',
    version: 'SuiteCloud RESTlet v2',
    auth: 'TBA OAuth 1.0 HMAC-SHA256',
    serviceAcct: 'netsuite-sync@acme.com',
    orgId: 'NS_PROD_88120',
    quotaUsed: 18400,
    quotaMax: 50000,
    status: 'Connected',
    rules: [
      { name: 'ASC 606 Journal Entries', mode: 'Automated Daily', enabled: true },
      { name: 'Vendor Bills & POs', mode: 'Two-way Sync', enabled: true },
    ],
  },
  {
    id: 'okta',
    name: 'Okta Workforce',
    category: 'Identity & SCIM',
    version: 'SCIM 2.0 + SAML',
    auth: 'Bearer + RSA Cert',
    serviceAcct: 'scim-provisioning@acme.com',
    orgId: '0oa91288acmeprod',
    quotaUsed: 9120,
    quotaMax: 50000,
    status: 'Connected',
    rules: [
      { name: 'User Provisioning', mode: 'Real-time Push', enabled: true },
      { name: 'Group RBAC Mapping', mode: 'Enforced', enabled: true },
    ],
  },
  {
    id: 'aws',
    name: 'AWS CloudTrail',
    category: 'SIEM & Compliance',
    version: 'S3 + EventBridge',
    auth: 'IAM Role STS AssumeRole',
    serviceAcct: 'arn:aws:iam::991204:role/nexus-audit',
    orgId: 'us-east-1-secops',
    quotaUsed: 64100,
    quotaMax: 150000,
    status: 'Connected',
    rules: [{ name: 'WORM Ledger Mirror', mode: 'Continuous Stream', enabled: true }],
  },
  {
    id: 'slack',
    name: 'Slack Enterprise Grid',
    category: 'Ops Alerts',
    version: 'Socket Mode v3',
    auth: 'OAuth 2.0 Bot Token',
    serviceAcct: 'nexus-secops-bot',
    orgId: 'E02ACMEGRID',
    quotaUsed: 12300,
    quotaMax: 100000,
    status: 'Connected',
    rules: [{ name: 'P0 Approval Escalations', mode: 'Instant Alert', enabled: true }],
  },
  {
    id: 'snow',
    name: 'Snowflake Data Hub',
    category: 'BI & Warehouse',
    version: 'Snowpipe Streaming',
    auth: 'Key-Pair RSA-2048',
    serviceAcct: 'NEXUS_BI_WRITER',
    orgId: 'ACME_US_EAST.PROD',
    quotaUsed: 81400,
    quotaMax: 120000,
    status: 'Connected',
    rules: [{ name: 'Cohort Parquet Sink', mode: 'Every 15 mins', enabled: true }],
  },
  {
    id: 'dd',
    name: 'Datadog APM',
    category: 'Observability',
    version: 'OTLP gRPC v1.4',
    auth: 'DD-API-KEY + mTLS',
    serviceAcct: 'dd-telemetry-ingest',
    orgId: 'dd-us1-acme',
    quotaUsed: 48200,
    quotaMax: 100000,
    status: 'Connected',
    rules: [{ name: 'Envoy Edge Traces', mode: '10% Tail Sample', enabled: true }],
  },
  {
    id: 'gh',
    name: 'GitHub Enterprise',
    category: 'Engineering & PRs',
    version: 'GitHub App v3',
    auth: 'JWT RS256 App Auth',
    serviceAcct: 'nexus-sprint-sync[bot]',
    orgId: 'acme-enterprise-org',
    quotaUsed: 15600,
    quotaMax: 75000,
    status: 'Connected',
    rules: [{ name: 'Sprint PR Linker', mode: 'Webhook Push', enabled: true }],
  },
];

export function SettingsHubPage({
  activePage,
  onNavigate,
  onShowToast,
}: {
  activePage: PageId;
  onNavigate: (page: PageId) => void;
  onShowToast: (msg: string, type?: ToastType) => void;
}) {
  const [connectors, setConnectors] = useState<IntegrationConnector[]>(INITIAL_CONNECTORS);
  const [selectedId, setSelectedId] = useState('sf');
  const [viewMode, setViewMode] = useState<'grid' | 'ledger'>('grid');

  const selected = connectors.find((c) => c.id === selectedId) ?? connectors[0];
  const quotaPct = ((selected.quotaUsed / selected.quotaMax) * 100).toFixed(1);

  const toggleRule = (ruleName: string) => {
    setConnectors((prev) =>
      prev.map((c) =>
        c.id === selected.id
          ? {
              ...c,
              rules: c.rules.map((r) => (r.name === ruleName ? { ...r, enabled: !r.enabled } : r)),
            }
          : c,
      ),
    );
    onShowToast(`Updated mapping rule "${ruleName}" on ${selected.name}`, 'info');
  };

  return (
    <div className="space-y-space-lg">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-space-md">
        <div>
          <h1 className="text-headline-lg text-on-surface font-semibold">
            Settings &amp; Integrations Hub
          </h1>
          <p className="text-body-sm text-on-surface-variant mt-1">
            Connected SaaS connectors, OAuth PKCE tunnels, hardware KMS vaults, and egress WAF
            infrastructure.
          </p>
        </div>

        <div className="inline-flex p-0.5 rounded-lg bg-surface-container-low border border-surface-container self-start">
          <button
            type="button"
            onClick={() => setViewMode('grid')}
            className={`px-2.5 py-1 rounded text-label-sm flex items-center gap-1 cursor-pointer ${
              viewMode === 'grid'
                ? 'bg-surface-container-lowest text-primary font-semibold shadow-2xs'
                : 'text-on-surface-variant'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" /> Grid
          </button>
          <button
            type="button"
            onClick={() => setViewMode('ledger')}
            className={`px-2.5 py-1 rounded text-label-sm flex items-center gap-1 cursor-pointer ${
              viewMode === 'ledger'
                ? 'bg-surface-container-lowest text-primary font-semibold shadow-2xs'
                : 'text-on-surface-variant'
            }`}
          >
            <List className="w-3.5 h-3.5" /> Ledger
          </button>
        </div>
      </div>

      <DeveloperSubNav activePage={activePage} onNavigate={onNavigate} onShowToast={onShowToast} />

      {/* 4 KPIs */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-space-md">
        {[
          { label: 'Active Ecosystem', val: '24 Connected', sub: '8 Core Enterprise · 16 Custom' },
          {
            label: 'API Throughput (30d)',
            val: '148.6M calls',
            sub: 'Zero rate-limit drops across connectors',
          },
          {
            label: 'Webhook Delivery Health',
            val: '99.98%',
            sub: '14 DLQ NetSuite events replayed',
          },
          {
            label: 'Security & Secret Posture',
            val: '0 Leaked',
            sub: 'FIPS 140-2 Level 3 KMS Backing',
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

      {/* 8/4 Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-space-md items-start">
        <div className="lg:col-span-8">
          {viewMode === 'grid' ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-space-md">
              {connectors.map((c) => {
                const isSel = c.id === selected.id;
                return (
                  <div
                    key={c.id}
                    onClick={() => setSelectedId(c.id)}
                    className={`p-4 rounded-xl bg-surface-container-lowest shadow-xs border cursor-pointer transition-all ${
                      isSel
                        ? 'border-primary ring-1 ring-primary/30'
                        : 'border-surface-container hover:border-outline-variant'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-lg bg-primary-fixed text-primary flex items-center justify-center font-bold text-xs">
                          <Plug className="w-4 h-4" />
                        </div>
                        <div>
                          <h3 className="text-headline-sm font-semibold text-on-surface">
                            {c.name}
                          </h3>
                          <p className="text-[11px] text-on-surface-variant">{c.category}</p>
                        </div>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded-full text-micro-badge ${
                          c.status === 'Connected'
                            ? 'bg-emerald-50 text-emerald-800'
                            : 'bg-amber-50 text-amber-800'
                        }`}
                      >
                        {c.status}
                      </span>
                    </div>
                    <div className="mt-3 pt-2.5 border-t border-surface-container-low flex items-center justify-between text-[11px] font-mono-data text-on-surface-variant">
                      <span>{c.auth}</span>
                      <span>{c.quotaUsed.toLocaleString()} calls</span>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="bg-surface-container-lowest rounded-xl shadow-xs border border-surface-container/70 overflow-hidden">
              <table className="w-full text-left">
                <thead>
                  <tr className="bg-surface-container-low text-label-sm text-on-surface-variant border-b border-surface-container">
                    <th className="py-2.5 px-4">Connector</th>
                    <th className="py-2.5 px-3">Auth Protocol</th>
                    <th className="py-2.5 px-3 text-right">Daily Calls</th>
                    <th className="py-2.5 px-4 text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-surface-container-low">
                  {connectors.map((c) => (
                    <tr
                      key={c.id}
                      onClick={() => setSelectedId(c.id)}
                      className={`cursor-pointer ${
                        c.id === selected.id
                          ? 'bg-primary-fixed/35'
                          : 'hover:bg-surface-container-low/60'
                      }`}
                    >
                      <td className="py-3 px-4 font-semibold text-on-surface">{c.name}</td>
                      <td className="py-3 px-3 font-mono-data text-[11px]">{c.auth}</td>
                      <td className="py-3 px-3 text-right font-mono-data">
                        {c.quotaUsed.toLocaleString()}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 text-micro-badge">
                          {c.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Right 4 Cols: Connector Inspector */}
        <div className="lg:col-span-4 bg-surface-container-lowest rounded-xl p-4 shadow-xs border border-surface-container/70 space-y-4 sticky top-20">
          <div className="p-3 -mx-4 -mt-4 rounded-t-xl bg-surface-container-low border-b border-surface-container flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-primary text-on-primary flex items-center justify-center shrink-0">
              <RefreshCw className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h2 className="text-headline-sm font-semibold text-on-surface truncate">
                {selected.name}
              </h2>
              <span className="font-mono-data text-[11px] text-on-surface-variant">
                {selected.version}
              </span>
            </div>
          </div>

          <div className="space-y-1.5 text-body-sm">
            <div className="flex justify-between">
              <span className="text-on-surface-variant">Auth Method</span>
              <span className="font-mono-data font-medium">{selected.auth}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-on-surface-variant">Service Account</span>
              <span className="font-mono-data truncate max-w-[170px]">{selected.serviceAcct}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-on-surface-variant">Org Identifier</span>
              <span className="font-mono-data">{selected.orgId}</span>
            </div>
          </div>

          {/* Quota */}
          <div className="bg-surface-container-low rounded-xl p-3 space-y-1.5">
            <div className="flex justify-between text-label-sm">
              <span className="font-semibold text-on-surface">Daily Quota Gauge</span>
              <span className="font-mono-data text-on-surface-variant">Resets in 6h 18m</span>
            </div>
            <div className="w-full bg-surface-container-high h-2 rounded-full overflow-hidden">
              <div className="bg-primary h-full rounded-full" style={{ width: `${quotaPct}%` }} />
            </div>
            <div className="flex justify-between font-mono-data text-[11px] text-on-surface-variant">
              <span>{selected.quotaUsed.toLocaleString()} calls</span>
              <span className="text-on-surface font-semibold">
                {selected.quotaMax.toLocaleString()} max ({quotaPct}%)
              </span>
            </div>
          </div>

          {/* Mapping Rules */}
          <div className="space-y-2">
            <span className="text-label-sm font-semibold text-on-surface">
              Entity Mapping Rules
            </span>
            {selected.rules.map((rule) => (
              <div
                key={rule.name}
                onClick={() => toggleRule(rule.name)}
                className="flex items-center justify-between p-2 rounded-lg bg-surface-container-low cursor-pointer hover:bg-surface-container"
              >
                <div>
                  <p className="text-body-sm font-medium text-on-surface">{rule.name}</p>
                  <p className="text-[11px] text-on-surface-variant">{rule.mode}</p>
                </div>
                <div
                  className={`w-8 h-4 rounded-full relative transition-colors ${
                    rule.enabled ? 'bg-primary' : 'bg-outline-variant'
                  }`}
                >
                  <div
                    className={`w-3 h-3 bg-white rounded-full absolute top-0.5 transition-all ${
                      rule.enabled ? 'right-0.5' : 'left-0.5'
                    }`}
                  />
                </div>
              </div>
            ))}
          </div>

          {/* Actions */}
          <div className="space-y-2 pt-2">
            <button
              type="button"
              onClick={() => onShowToast(`Forced manual sync on ${selected.name}`, 'success')}
              className="w-full py-2 px-3 bg-primary hover:bg-primary-container text-on-primary rounded-lg text-label-md font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" /> Force Manual Sync Now
            </button>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() =>
                  onShowToast(`Rotated OAuth secret token for ${selected.name}`, 'info')
                }
                className="py-1.5 px-2 bg-surface-container-low hover:bg-surface-container rounded-lg text-label-sm font-medium flex items-center justify-center gap-1 cursor-pointer"
              >
                <KeyRound className="w-3.5 h-3.5" /> Rotate Token
              </button>
              <button
                type="button"
                onClick={() => {
                  setConnectors((prev) =>
                    prev.map((c) =>
                      c.id === selected.id
                        ? { ...c, status: c.status === 'Connected' ? 'Paused' : 'Connected' }
                        : c,
                    ),
                  );
                  onShowToast(`Toggled sync state for ${selected.name}`, 'warning');
                }}
                className="py-1.5 px-2 bg-error-container text-on-error-container rounded-lg text-label-sm font-semibold flex items-center justify-center gap-1 cursor-pointer"
              >
                <PauseCircle className="w-3.5 h-3.5" />{' '}
                {selected.status === 'Connected' ? 'Pause Sync' : 'Resume Sync'}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Infrastructure Strip */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-space-md">
        <div className="bg-surface-container-lowest rounded-xl p-4 shadow-xs border border-surface-container/70 flex items-start gap-3">
          <KeyRound className="w-5 h-5 text-primary shrink-0 mt-0.5" />
          <div className="min-w-0">
            <h4 className="text-headline-sm font-semibold text-on-surface">
              Global KMS Key Manager
            </h4>
            <p className="font-mono-data text-[11px] text-on-surface-variant truncate">
              arn:aws:kms:us-east-1:991204:key/8821-apex
            </p>
            <span className="text-micro-badge text-primary">HSM Level 3 · Auto-rotate 90d</span>
          </div>
        </div>
        <div className="bg-surface-container-lowest rounded-xl p-4 shadow-xs border border-surface-container/70 flex items-start gap-3">
          <Router className="w-5 h-5 text-tertiary shrink-0 mt-0.5" />
          <div className="min-w-0">
            <h4 className="text-headline-sm font-semibold text-on-surface">
              Egress IP Proxy Cluster
            </h4>
            <p className="font-mono-data text-[11px] text-on-surface-variant truncate">
              Pool: 198.51.100.12 – 198.51.100.16
            </p>
            <span className="text-micro-badge text-on-surface-variant">
              Firewall whitelist certified
            </span>
          </div>
        </div>
        <div className="bg-surface-container-lowest rounded-xl p-4 shadow-xs border border-surface-container/70 flex items-start gap-3">
          <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
          <div className="min-w-0">
            <h4 className="text-headline-sm font-semibold text-on-surface">Edge WAF Shield</h4>
            <p className="font-mono-data text-[11px] text-on-surface-variant truncate">
              Threshold: 10,000 req/min/tenant
            </p>
            <span className="text-micro-badge text-emerald-700">DDoS Active · Zero drops 30d</span>
          </div>
        </div>
      </div>
    </div>
  );
}
