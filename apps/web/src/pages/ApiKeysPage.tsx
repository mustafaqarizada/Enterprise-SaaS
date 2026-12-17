import React, { useMemo, useState } from 'react';
import {
  KeyRound,
  AlertTriangle,
  Plus,
  X,
  ShieldAlert,
  Verified,
  FileDown,
  Lock,
} from 'lucide-react';
import { PageId, ToastType } from '../types';
import { DeveloperSubNav, ModalShell } from '../components/ui/SharedPrimitives';

interface CredentialItem {
  id: string;
  keyId: string;
  name: string;
  type: 'API Key' | 'mTLS SPIRE' | 'OAuth2';
  env: 'Production' | 'Staging';
  owner: string;
  qps: string;
  status: 'REVOKED' | 'ACTIVE' | 'EXPIRING';
  reason?: string;
  maskedPrefix: string;
  merkleBlock: string;
}

const INITIAL_CREDS: CredentialItem[] = [
  {
    id: 'cred-1',
    keyId: 'kid_2024_rev_8839_02',
    name: 'api-key-analytics-prod-02',
    type: 'API Key',
    env: 'Production',
    owner: 'Analytics Eng Team',
    qps: '0.00 / 0 QPS',
    status: 'REVOKED',
    reason: 'DLP-POL-108: Massive PII Export Threshold Exceeded',
    maskedPrefix: 'apex_sec_8839912048aa7c02a••••••••',
    merkleBlock: '#8,941,211',
  },
  {
    id: 'cred-2',
    keyId: 'kid_2024_rev_8810_01',
    name: 'cluster_root_tok_88f912',
    type: 'API Key',
    env: 'Production',
    owner: 'Platform SRE',
    qps: '0.00 / 0 QPS',
    status: 'REVOKED',
    reason: 'GitGuardian Entropy Alert — Quarantined in 40ms',
    maskedPrefix: 'apex_root_88f9120021ca9b1••••••••',
    merkleBlock: '#8,941,190',
  },
  {
    id: 'cred-3',
    keyId: 'spiffe://nexus.io/ns/prod/sa/etl',
    name: 'svc_etl_stream_prod',
    type: 'mTLS SPIRE',
    env: 'Production',
    owner: 'Data Mesh Squad',
    qps: '4,820 QPS',
    status: 'ACTIVE',
    maskedPrefix: 'X.509 ECDSA P-384 (Auto-rotates 12h)',
    merkleBlock: '#8,941,120',
  },
  {
    id: 'cred-4',
    keyId: 'oauth_cli_sf_99184',
    name: 'svc_salesforce_sync',
    type: 'OAuth2',
    env: 'Production',
    owner: 'RevOps Platform',
    qps: '412 QPS',
    status: 'ACTIVE',
    maskedPrefix: 'nx_oauth_55c12a889b01••••',
    merkleBlock: '#8,940,884',
  },
  {
    id: 'cred-5',
    keyId: 'kid_2024_fin_4410',
    name: 'key_billing_live_prod',
    type: 'API Key',
    env: 'Production',
    owner: 'Billing Engine',
    qps: '1,180 QPS',
    status: 'ACTIVE',
    maskedPrefix: 'nx_live_4410f92b81c4••••',
    merkleBlock: '#8,940,512',
  },
  {
    id: 'cred-6',
    keyId: 'spiffe://nexus.io/ns/obs/sa/dd',
    name: 'svc_datadog_agent',
    type: 'mTLS SPIRE',
    env: 'Staging',
    owner: 'Observability Team',
    qps: '920 QPS',
    status: 'EXPIRING',
    maskedPrefix: 'X.509 RSA-4096 (TTL 4 days)',
    merkleBlock: '#8,940,101',
  },
];

export function ApiKeysPage({
  activePage,
  onNavigate,
  onShowToast,
}: {
  activePage: PageId;
  onNavigate: (page: PageId) => void;
  onShowToast: (msg: string, type?: ToastType) => void;
}) {
  const [creds, setCreds] = useState<CredentialItem[]>(INITIAL_CREDS);
  const [selectedId, setSelectedId] = useState('cred-1');
  const [typeFilter, setTypeFilter] = useState<'All' | 'API Key' | 'mTLS SPIRE' | 'REVOKED'>('All');
  const [bannerOpen, setBannerOpen] = useState(true);
  const [mintOpen, setMintOpen] = useState(false);
  const [newKeyName, setNewKeyName] = useState('');

  const filtered = useMemo(() => {
    return creds.filter((c) => {
      if (typeFilter === 'REVOKED') return c.status === 'REVOKED';
      if (typeFilter !== 'All' && c.type !== typeFilter) return false;
      return true;
    });
  }, [creds, typeFilter]);

  const selected = creds.find((c) => c.id === selectedId) ?? filtered[0] ?? creds[0];

  const handleMintKey = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newKeyName.trim()) return;
    const created: CredentialItem = {
      id: `cred-${Date.now()}`,
      keyId: `kid_2025_new_${Math.floor(1000 + Math.random() * 8999)}`,
      name: newKeyName.trim(),
      type: 'API Key',
      env: 'Production',
      owner: 'Sarah Jenkins (Dual-Admin)',
      qps: '0 / 5,000 QPS',
      status: 'ACTIVE',
      maskedPrefix: `nx_live_${Math.random().toString(16).slice(2, 12)}••••`,
      merkleBlock: '#8,941,215',
    };
    setCreds((prev) => [created, ...prev]);
    setSelectedId(created.id);
    setMintOpen(false);
    setNewKeyName('');
    onShowToast(`Minted HSM-backed key "${created.name}" across 18 Envoy clusters`, 'success');
  };

  return (
    <div className="space-y-space-lg">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-space-md">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-headline-lg text-on-surface font-semibold">
              API Keys &amp; Service Accounts
            </h1>
            <span className="px-2 py-0.5 rounded bg-surface-container font-mono-data text-[11px] text-primary">
              Sub-module 15B
            </span>
          </div>
          <p className="text-body-sm text-on-surface-variant mt-1">
            FIPS 140-2 Level 3 HSM machine credentials, SPIFFE/SPIRE mTLS identities, and emergency
            DLP quarantine.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setMintOpen(true)}
          className="h-9 px-4 rounded-xl bg-primary hover:bg-primary-container text-on-primary text-label-sm font-semibold flex items-center gap-1.5 shadow-xs self-start cursor-pointer"
        >
          <Plus className="w-3.5 h-3.5" /> Mint New API Key
        </button>
      </div>

      <DeveloperSubNav activePage={activePage} onNavigate={onNavigate} onShowToast={onShowToast} />

      {/* Dismissible Security Alert Banner */}
      {bannerOpen && (
        <div className="p-3.5 rounded-xl bg-error-container/70 border border-error/25 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <AlertTriangle className="w-5 h-5 text-error shrink-0" />
            <div>
              <p className="text-label-md font-semibold text-on-error-container">
                2 Compromised Credentials Globally Quarantined &amp; Revoked across 18 Envoy Edge
                Clusters
              </p>
              <p className="text-body-sm text-on-error-container/85">
                DLP-POL-108 &amp; GitGuardian automated enforcement purged hardware HSM key material
                with 0 downstream leaks.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setBannerOpen(false)}
            className="p-1 rounded-lg text-on-error-container hover:bg-error/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* 4 KPIs */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-space-md">
        {[
          {
            label: 'Active Credentials',
            val: '16 Keys',
            sub: '6 HMAC Keys · 6 SPIRE mTLS · 4 OAuth2',
          },
          {
            label: 'API Volume (30d)',
            val: '148.6M req',
            sub: '99.999% signature validation rate',
          },
          { label: 'Rotation Hygiene', val: '94.4%', sub: 'Strict 90-day lifecycle active' },
          {
            label: 'Anomalies & Revocations',
            val: '2 Quarantined',
            sub: 'Enforced 0 QPS Hard Drop',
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

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center gap-1.5">
        {[
          { id: 'All', label: 'All Credentials (18)' },
          { id: 'API Key', label: 'API Keys (6)' },
          { id: 'mTLS SPIRE', label: 'mTLS Certificates & SPIRE (6)' },
          { id: 'REVOKED', label: 'Quarantined (2)' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setTypeFilter(tab.id as typeof typeFilter)}
            className={`px-3 py-1.5 rounded-xl text-label-sm font-medium cursor-pointer ${
              typeFilter === tab.id
                ? 'bg-primary text-on-primary font-semibold'
                : 'bg-surface-container-lowest border border-surface-container text-on-surface-variant hover:text-on-surface'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* 7/5 Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-space-md items-start">
        <div className="lg:col-span-7 bg-surface-container-lowest rounded-xl shadow-xs border border-surface-container/70 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="bg-surface-container-low text-label-sm text-on-surface-variant border-b border-surface-container">
                  <th className="py-2.5 px-4">Principal / Key Name</th>
                  <th className="py-2.5 px-3">Type</th>
                  <th className="py-2.5 px-3">Throughput</th>
                  <th className="py-2.5 px-4 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-container-low">
                {filtered.map((cred) => {
                  const isSel = cred.id === selected.id;
                  return (
                    <tr
                      key={cred.id}
                      onClick={() => setSelectedId(cred.id)}
                      className={`cursor-pointer transition-colors ${
                        isSel ? 'bg-primary-fixed/35' : 'hover:bg-surface-container-low/60'
                      }`}
                    >
                      <td className="py-3 px-4">
                        <div className="font-mono-data font-semibold text-on-surface">
                          {cred.name}
                        </div>
                        <div className="font-mono-data text-[11px] text-on-surface-variant truncate max-w-[220px]">
                          {cred.keyId}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-body-sm">{cred.type}</td>
                      <td className="py-3 px-3 font-mono-data text-[11px]">{cred.qps}</td>
                      <td className="py-3 px-4 text-right">
                        <span
                          className={`px-2 py-0.5 rounded-full text-micro-badge font-semibold ${
                            cred.status === 'REVOKED'
                              ? 'bg-error text-on-error'
                              : cred.status === 'EXPIRING'
                                ? 'bg-amber-50 text-amber-800'
                                : 'bg-emerald-50 text-emerald-800'
                          }`}
                        >
                          {cred.status}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right 5 Cols: Credential Dossier */}
        <div className="lg:col-span-5 bg-surface-container-lowest rounded-xl p-5 shadow-xs border border-surface-container/70 space-y-4 sticky top-20">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="font-mono-data text-headline-sm font-bold text-on-surface truncate">
                {selected.name}
              </h2>
              <p className="font-mono-data text-[11px] text-on-surface-variant">
                Key ID:{' '}
                <strong className={selected.status === 'REVOKED' ? 'text-error' : 'text-primary'}>
                  {selected.keyId}
                </strong>
              </p>
            </div>
            <div
              className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 ${
                selected.status === 'REVOKED'
                  ? 'bg-error-container text-error'
                  : 'bg-primary-fixed text-primary'
              }`}
            >
              {selected.status === 'REVOKED' ? (
                <ShieldAlert className="w-5 h-5" />
              ) : (
                <KeyRound className="w-5 h-5" />
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 bg-surface-container-low p-3.5 rounded-xl text-body-sm">
            <div>
              <span className="text-label-sm text-on-surface-variant block">Auth Mechanism</span>
              <span className="font-medium text-on-surface">{selected.type}</span>
            </div>
            <div>
              <span className="text-label-sm text-on-surface-variant block">Created By</span>
              <span className="font-medium text-on-surface">{selected.owner}</span>
            </div>
            {selected.reason && (
              <div className="col-span-2 pt-2 border-t border-surface-container">
                <span className="text-label-sm text-on-surface-variant block">
                  Policy Trigger &amp; Reason
                </span>
                <span className="text-label-md text-error font-semibold">{selected.reason}</span>
              </div>
            )}
          </div>

          {/* Key Material Status */}
          <div
            className={`p-3.5 rounded-xl space-y-2 border ${
              selected.status === 'REVOKED'
                ? 'bg-error-container/25 border-error/25'
                : 'bg-surface-container-low border-surface-container'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-label-sm uppercase tracking-wider font-semibold text-on-surface">
                Secret Key Material Status
              </span>
              <span
                className={`text-micro-badge font-semibold ${
                  selected.status === 'REVOKED' ? 'text-error' : 'text-emerald-700'
                }`}
              >
                {selected.status === 'REVOKED' ? 'REVOKED & PURGED FROM HSM' : 'ACTIVE IN HSM'}
              </span>
            </div>
            <div className="bg-surface-container-lowest px-3 py-2 rounded-lg font-mono-data text-[11px] flex items-center justify-between gap-2">
              <span
                className={
                  selected.status === 'REVOKED' ? 'text-error line-through' : 'text-on-surface'
                }
              >
                {selected.maskedPrefix}
              </span>
              <Lock className="w-3.5 h-3.5 text-on-surface-variant shrink-0" />
            </div>
            <p className="text-[11px] text-on-surface-variant">
              Edge Propagation: 18 / 18 Envoy Clusters Enforced.
            </p>
          </div>

          {/* Compliance Proof */}
          <div className="bg-surface-container-low p-3.5 rounded-xl flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Verified className="w-4 h-4 text-primary shrink-0" />
              <div>
                <p className="font-mono-data text-on-surface font-medium">
                  Sealed in Merkle Block {selected.merkleBlock}
                </p>
                <p className="text-[11px] text-on-surface-variant">RFC 6962 Verified</p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('audit-logs')}
              className="px-2.5 py-1 rounded bg-surface-container text-primary text-label-sm font-semibold cursor-pointer"
            >
              Ledger →
            </button>
          </div>

          {/* Actions */}
          <div className="space-y-2 pt-1">
            <button
              type="button"
              onClick={() =>
                onShowToast(
                  `Downloaded signed revocation/attestation certificate for ${selected.keyId}`,
                  'success',
                )
              }
              className="w-full py-2 bg-surface-container hover:bg-surface-container-high text-on-surface rounded-lg text-label-md font-medium flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <FileDown className="w-4 h-4" /> Download Revocation Certificate
            </button>
            <button
              type="button"
              onClick={() => setMintOpen(true)}
              className="w-full py-2 bg-primary hover:bg-primary-container text-on-primary rounded-lg text-label-md font-semibold cursor-pointer"
            >
              Generate Replacement Key (Dual-Admin Approval)
            </button>
          </div>
        </div>
      </div>

      <ModalShell
        open={mintOpen}
        onClose={() => setMintOpen(false)}
        title="Generate HSM Replacement Credential"
        subtitle="Mints a FIPS 140-2 Level 3 API key and logs dual-admin quorum to the Merkle Ledger."
        maxWidth="max-w-md"
      >
        <form onSubmit={handleMintKey} className="space-y-4">
          <div>
            <label className="text-label-sm font-semibold text-on-surface block mb-1">
              Credential / Service Name
            </label>
            <input
              required
              value={newKeyName}
              onChange={(e) => setNewKeyName(e.target.value)}
              placeholder="e.g., api-key-analytics-prod-03"
              className="w-full h-9 px-3 rounded-lg bg-surface-container-low border border-surface-container font-mono-data text-body-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setMintOpen(false)}
              className="px-4 py-2 rounded-lg bg-surface-container text-on-surface text-label-sm cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-primary text-on-primary text-label-sm font-semibold cursor-pointer"
            >
              Mint &amp; Propagate to Envoy
            </button>
          </div>
        </form>
      </ModalShell>
    </div>
  );
}
