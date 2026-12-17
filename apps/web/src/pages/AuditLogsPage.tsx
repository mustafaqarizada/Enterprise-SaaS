import React, { useEffect, useMemo, useState } from 'react';
import {
  Play,
  Pause,
  ShieldCheck,
  Download,
  Search,
  Copy,
  FileCheck,
  CheckCircle2,
  Gavel,
} from 'lucide-react';
import { ToastType } from '../types';

interface AuditEntry {
  id: string;
  action: string;
  category: 'Auth & IAM' | 'Data Access' | 'Policy & Config' | 'Financial' | 'High-Risk';
  actor: string;
  actorId: string;
  actorInitials: string;
  actorTitle: string;
  target: string;
  outcome: 'REMEDIATED' | 'BLOCKED' | 'SUCCESS' | 'DUAL AUTH';
  severity: 'HIGH RISK' | 'MEDIUM' | 'LOW';
  timestamp: string;
  blockHeight: string;
  merkleRoot: string;
  sha256: string;
  traceId: string;
  ip: string;
  token: string;
  payloadJson: string;
}

const INITIAL_LOGS: AuditEntry[] = [
  {
    id: 'evt_99f82d-41a2',
    action: 'iam.apikey.emergency_revoked',
    category: 'High-Risk',
    actor: 'Sarah Jenkins',
    actorId: 'usr_99214a',
    actorInitials: 'SJ',
    actorTitle: 'Principal Enterprise Super Administrator',
    target: 'api-key-analytics-prod-02',
    outcome: 'REMEDIATED',
    severity: 'HIGH RISK',
    timestamp: 'Nov 20, 2024 14:32:08.412 UTC',
    blockHeight: '#8,941,209',
    merkleRoot: '0x7f83b16527a2e9b8c04901f4c914',
    sha256: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
    traceId: 'trace_88192a_secops',
    ip: '198.51.100.24 (Cloudflare Magic WAN #SFO-01)',
    token: 'YubiKey 5C FIDO2 + PIN (Validated)',
    payloadJson: `{
  "target_role": "role.custom.grc_auditor",
  "mutation_type": "PRIVILEGE_EXPANSION_REVOKED",
  "added_scopes": ["scope.admin.root_bypass", "scope.vault.unmasked_pii_read"],
  "approver_dual_auth": "usr_99812_secops_director",
  "soc2_exception_ticket": "SEC-8491",
  "lease_duration_sec": 3600
}`,
  },
  {
    id: 'evt_99f82c-10b9',
    action: 'finance.invoice.payment_override',
    category: 'Financial',
    actor: 'Julian Croft',
    actorId: 'usr_44102c',
    actorInitials: 'JC',
    actorTitle: 'VP Global Treasury & Finance',
    target: 'INV-2024-0984 (Vanguard Bio)',
    outcome: 'DUAL AUTH',
    severity: 'MEDIUM',
    timestamp: 'Nov 20, 2024 14:21:44.104 UTC',
    blockHeight: '#8,941,204',
    merkleRoot: '0x4a90c11820eb4f100a21c840a119',
    sha256: '9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08',
    traceId: 'trace_77412b_fin',
    ip: '198.51.100.41 (Corporate VPN #NYC-02)',
    token: 'YubiKey 5C NFC (Validated)',
    payloadJson: `{
  "invoice_id": "INV-2024-0984",
  "grace_period_extended_hours": 72,
  "reason": "Bank Wire Confirmation Pending",
  "amount_usd": 194000
}`,
  },
  {
    id: 'evt_99f82b-88c1',
    action: 'auth.saml.sso_login_success',
    category: 'Auth & IAM',
    actor: 'Dr. Sarah Chen',
    actorId: 'usr_10491s',
    actorInitials: 'SC',
    actorTitle: 'VP of Information Security',
    target: 'Okta SAML 2.0 Assertion',
    outcome: 'SUCCESS',
    severity: 'LOW',
    timestamp: 'Nov 20, 2024 14:15:02.008 UTC',
    blockHeight: '#8,941,198',
    merkleRoot: '0x11c8a9910f32b4d9081e77c2301a',
    sha256: '4b227777d4dd1fc61c6f884f48641d02b4d121d3fd328cb08b5531fcacdabf8a',
    traceId: 'trace_55129c_sso',
    ip: '198.51.100.18 (Okta IdP Verified)',
    token: 'Passkey TouchID (FIDO2)',
    payloadJson: `{
  "idp": "okta_enterprise_prod",
  "assertion_id": "saml_991042_v2",
  "mfa_verified": true
}`,
  },
  {
    id: 'evt_99f82a-54e0',
    action: 'crm.bulk_export.attempt_blocked',
    category: 'Data Access',
    actor: 'David Kalu',
    actorId: 'usr_88310k',
    actorInitials: 'DK',
    actorTitle: 'Treasury Analyst (Locked)',
    target: 'crm_contacts_84k.csv',
    outcome: 'BLOCKED',
    severity: 'HIGH RISK',
    timestamp: 'Nov 20, 2024 13:58:19.992 UTC',
    blockHeight: '#8,941,182',
    merkleRoot: '0x88f2d110c4a9128e044a1102fe9c',
    sha256: 'd4735e3a265e16eee03f59718b9b5d03019c07d8b6c51f90da3a666eec13ab35',
    traceId: 'trace_90011z_dlp',
    ip: '185.220.101.44 (Tor Exit Node — Blocked)',
    token: 'Blocked by Zero-Trust Policy',
    payloadJson: `{
  "dlp_rule": "DLP-POL-108",
  "blocked_reason": "Tor egress + unapproved PII export",
  "records_requested": 84290
}`,
  },
  {
    id: 'evt_99f829-30a7',
    action: 'rbac.policy.sync_propagated',
    category: 'Policy & Config',
    actor: 'System Daemon',
    actorId: 'svc_iam_sync',
    actorInitials: 'SD',
    actorTitle: 'Automated Control Plane',
    target: '18 Envoy Edge Clusters',
    outcome: 'SUCCESS',
    severity: 'LOW',
    timestamp: 'Nov 20, 2024 13:45:00.110 UTC',
    blockHeight: '#8,941,170',
    merkleRoot: '0x55a9c002e4b1987d32a1109ce812',
    sha256: 'ef2d127de37b942baad06145e54b0c619a1f22327b2ebbcfbec78f5564afe39d',
    traceId: 'trace_44108_xds',
    ip: '10.0.14.8 (Internal Mesh)',
    token: 'SPIFFE mTLS Workload Identity',
    payloadJson: `{
  "clusters_synced": 18,
  "convergence_ms": 142,
  "drift_detected": 0
}`,
  },
];

export function AuditLogsPage({
  onShowToast,
}: {
  onShowToast: (msg: string, type?: ToastType) => void;
}) {
  const [logs, setLogs] = useState<AuditEntry[]>(INITIAL_LOGS);
  const [streaming, setStreaming] = useState(true);
  const [category, setCategory] = useState('All');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState('evt_99f82d-41a2');

  useEffect(() => {
    if (!streaming) return;
    const timer = setInterval(() => {
      const id = `evt_${Math.random().toString(16).slice(2, 8)}-live`;
      const newEntry: AuditEntry = {
        id,
        action: 'telemetry.heartbeat.merkle_seal',
        category: 'Policy & Config',
        actor: 'System Daemon',
        actorId: 'svc_qldb_sealer',
        actorInitials: 'SD',
        actorTitle: 'Immutable Ledger Anchor Service',
        target: 'QLDB Block Chain Head',
        outcome: 'SUCCESS',
        severity: 'LOW',
        timestamp: new Date().toISOString().replace('T', ' ').slice(0, 23) + ' UTC',
        blockHeight: `#8,941,${Math.floor(210 + Math.random() * 90)}`,
        merkleRoot: `0x${Math.random().toString(16).slice(2, 14)}...9a01`,
        sha256: 'a665a45920422f9d417e4867efdc4fb8a04a1f3fff1fa07e998e86f7f7a27ae3',
        traceId: `trace_${Math.floor(10000 + Math.random() * 89999)}_seal`,
        ip: '10.0.12.4 (AWS KMS Enclave)',
        token: 'HSM Hardware Attestation',
        payloadJson: `{
  "seal_status": "VERIFIED",
  "zero_tamper_anomalies": true
}`,
      };
      setLogs((prev) => [newEntry, ...prev].slice(0, 12));
    }, 9000);
    return () => clearInterval(timer);
  }, [streaming]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return logs.filter((l) => {
      if (category !== 'All' && l.category !== category) return false;
      if (
        q &&
        !l.action.toLowerCase().includes(q) &&
        !l.actor.toLowerCase().includes(q) &&
        !l.target.toLowerCase().includes(q) &&
        !l.id.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [logs, category, search]);

  const selected = logs.find((l) => l.id === selectedId) ?? filtered[0] ?? logs[0];

  return (
    <div className="space-y-space-lg">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-space-md">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-headline-lg text-on-surface font-semibold">
              Audit Logs &amp; Cryptographic Ledger
            </h1>
            <span className="px-2 py-0.5 rounded bg-secondary-fixed text-on-secondary-fixed text-micro-badge">
              WORM SEC Rule 17a-4
            </span>
          </div>
          <p className="text-body-sm text-on-surface-variant mt-1">
            Tamper-evident Merkle hash chain, actor FIDO2 device telemetry, and real-time mutation
            diffs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setStreaming((s) => !s)}
            className={`h-9 px-3 rounded-xl text-label-sm font-medium flex items-center gap-2 border cursor-pointer ${
              streaming
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-surface-container-high border-surface-container text-on-surface-variant'
            }`}
          >
            {streaming ? (
              <>
                <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                <Pause className="w-3.5 h-3.5" />
                <span>Live Tail [Streaming]</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5" />
                <span>Resume Stream</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={() =>
              onShowToast(
                'Verified ECDSA P-256 Merkle proofs across 4,819,204 events (100% Valid)',
                'success',
              )
            }
            className="h-9 px-3 rounded-xl bg-surface-container-lowest border border-surface-container text-label-sm font-medium flex items-center gap-1.5 cursor-pointer"
          >
            <ShieldCheck className="w-4 h-4 text-emerald-600" /> Verify Merkle Proofs
          </button>
          <button
            type="button"
            onClick={() => onShowToast('Exported signed WORM Audit Pack (ZIP/JSON)', 'success')}
            className="h-9 px-4 rounded-xl bg-primary hover:bg-primary-container text-on-primary text-label-sm font-semibold flex items-center gap-1.5 shadow-xs cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> Export Audit Pack
          </button>
        </div>
      </div>

      {/* 4 KPIs */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-space-md">
        {[
          {
            label: 'Total Recorded Events (24h)',
            val: '4,819,204',
            sub: '12ms cross-Atlantic replication',
          },
          {
            label: 'Security & Policy Anomalies',
            val: '0 Active',
            sub: '2 High-Risk Remediated Today',
          },
          {
            label: 'Cryptographic Integrity',
            val: '100.0% Valid',
            sub: 'Chain Head: Block #8,941,209',
          },
          {
            label: 'Retention & Legal Hold',
            val: '7 Years',
            sub: 'AWS S3 Object Lock Compliance Mode',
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

      {/* Filter Pills + Search */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {['All', 'Auth & IAM', 'Data Access', 'Policy & Config', 'Financial', 'High-Risk'].map(
            (c) => (
              <button
                key={c}
                type="button"
                onClick={() => setCategory(c)}
                className={`px-3 py-1.5 rounded-xl text-label-sm font-medium cursor-pointer ${
                  category === c
                    ? 'bg-primary text-on-primary font-semibold'
                    : 'bg-surface-container-lowest border border-surface-container text-on-surface-variant hover:text-on-surface'
                }`}
              >
                {c}
              </button>
            ),
          )}
        </div>
        <div className="relative w-full md:w-72">
          <Search className="w-3.5 h-3.5 text-on-surface-variant absolute left-3 top-2.5" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter event ID, action, or actor..."
            className="w-full h-8 pl-8 pr-3 rounded-lg bg-surface-container-lowest border border-surface-container text-body-sm"
          />
        </div>
      </div>

      {/* 7/5 Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-space-md items-start">
        <div className="lg:col-span-7 bg-surface-container-lowest rounded-xl shadow-xs border border-surface-container/70 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="bg-surface-container-low text-label-sm text-on-surface-variant border-b border-surface-container">
                  <th className="py-2.5 px-4">Event Action &amp; ID</th>
                  <th className="py-2.5 px-3">Actor</th>
                  <th className="py-2.5 px-3">Target</th>
                  <th className="py-2.5 px-4 text-right">Outcome</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-container-low">
                {filtered.map((entry) => {
                  const isSel = entry.id === selected.id;
                  return (
                    <tr
                      key={entry.id}
                      onClick={() => setSelectedId(entry.id)}
                      className={`cursor-pointer transition-colors ${
                        isSel ? 'bg-primary-fixed/35' : 'hover:bg-surface-container-low/60'
                      }`}
                    >
                      <td className="py-3 px-4">
                        <div className="font-mono-data font-semibold text-on-surface">
                          {entry.action}
                        </div>
                        <div className="font-mono-data text-[11px] text-primary">
                          {entry.id} · {entry.blockHeight}
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="text-label-sm font-semibold text-on-surface">
                          {entry.actor}
                        </div>
                        <div className="font-mono-data text-[11px] text-on-surface-variant">
                          {entry.actorId}
                        </div>
                      </td>
                      <td className="py-3 px-3 font-mono-data text-[11px] text-on-surface-variant truncate max-w-[160px]">
                        {entry.target}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <span
                          className={`px-2 py-0.5 rounded-full text-micro-badge ${
                            entry.outcome === 'BLOCKED' || entry.outcome === 'REMEDIATED'
                              ? 'bg-error-container text-on-error-container'
                              : entry.outcome === 'DUAL AUTH'
                                ? 'bg-amber-50 text-amber-800'
                                : 'bg-emerald-50 text-emerald-800'
                          }`}
                        >
                          {entry.outcome}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right 5 Cols: Forensic Ledger Dossier */}
        <div className="lg:col-span-5 bg-surface-container-lowest rounded-xl shadow-xs border border-surface-container/70 p-5 space-y-4 sticky top-20">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-mono-data font-semibold text-primary">{selected.id}</span>
              <span
                className={`px-2 py-0.5 rounded-full text-micro-badge font-bold ${
                  selected.severity === 'HIGH RISK'
                    ? 'bg-error-container text-on-error-container'
                    : 'bg-surface-container text-on-surface'
                }`}
              >
                {selected.severity}
              </span>
            </div>
            <h2 className="text-headline-sm font-semibold text-on-surface mt-1">
              Forensic Ledger Dossier
            </h2>
            <p className="text-body-sm text-on-surface-variant">
              Selected Record Merkle Proof &amp; Immutable Evidence Chain
            </p>
          </div>

          {/* Merkle Seal Card */}
          <div className="p-3.5 rounded-xl bg-surface-container-low space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-label-md font-semibold text-on-surface flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" /> Merkle Cryptographic Seal
              </span>
              <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-mono-data text-[10px]">
                ECDSA P-256 Validated
              </span>
            </div>
            <div className="grid grid-cols-2 gap-2 font-mono-data">
              <div className="p-2 rounded bg-surface-container-lowest">
                <span className="text-on-surface-variant text-[10px] block">Block Height</span>
                <span className="text-on-surface font-semibold">{selected.blockHeight}</span>
              </div>
              <div className="p-2 rounded bg-surface-container-lowest">
                <span className="text-on-surface-variant text-[10px] block">Merkle Root</span>
                <span className="text-on-surface font-semibold truncate block">
                  {selected.merkleRoot}
                </span>
              </div>
            </div>
            <div className="flex items-center justify-between gap-2 font-mono-data text-[11px] text-on-surface-variant">
              <span className="truncate">SHA-256: {selected.sha256}</span>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(selected.sha256).catch(() => {});
                  onShowToast('SHA-256 digest copied', 'success');
                }}
                className="text-primary hover:underline shrink-0 cursor-pointer"
              >
                Copy Hash
              </button>
            </div>
          </div>

          {/* Actor Card */}
          <div className="p-3 rounded-xl bg-surface-container-low/70 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-label-sm font-semibold text-on-surface">
                Actor Identity &amp; Device Trust
              </span>
              <span className="px-1.5 py-0.5 rounded bg-primary-fixed text-on-primary-fixed text-[10px] font-semibold">
                Zero Trust Verified
              </span>
            </div>
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-full bg-primary text-on-primary flex items-center justify-center font-semibold text-xs shrink-0">
                {selected.actorInitials}
              </div>
              <div className="min-w-0">
                <div className="text-label-md font-semibold text-on-surface">{selected.actor}</div>
                <div className="text-body-sm text-on-surface-variant truncate">
                  {selected.actorTitle}
                </div>
              </div>
            </div>
            <div className="text-[11px] font-mono-data text-on-surface-variant space-y-0.5 pt-1">
              <div>
                Token: <span className="text-on-surface">{selected.token}</span>
              </div>
              <div>
                Ingress: <span className="text-on-surface">{selected.ip}</span>
              </div>
              <div>
                Time: <span className="text-on-surface">{selected.timestamp}</span>
              </div>
            </div>
          </div>

          {/* JSON Diff */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-label-sm font-semibold text-on-surface">
                Payload Mutation Delta
              </span>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(selected.payloadJson).catch(() => {});
                  onShowToast('Clean JSON payload copied', 'success');
                }}
                className="text-primary text-label-sm hover:underline flex items-center gap-1 cursor-pointer"
              >
                <Copy className="w-3 h-3" /> Copy Clean JSON
              </button>
            </div>
            <pre className="p-3 rounded-lg bg-inverse-surface text-emerald-300 font-mono-data text-[11px] overflow-x-auto leading-relaxed">
              {selected.payloadJson}
            </pre>
          </div>

          {/* Actions */}
          <div className="space-y-2 pt-1">
            <button
              type="button"
              onClick={() =>
                onShowToast(`Downloaded signed evidence pack for ${selected.id}`, 'success')
              }
              className="w-full py-2 px-3 rounded-lg bg-primary hover:bg-primary-container text-on-primary text-label-md font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <FileCheck className="w-4 h-4" /> Download Signed Evidence Pack
            </button>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onShowToast(`SecOps acknowledged ${selected.id}`, 'info')}
                className="py-1.5 px-3 rounded-lg bg-surface-container-low hover:bg-surface-container text-on-surface text-label-sm font-medium cursor-pointer"
              >
                Acknowledge SecOps
              </button>
              <button
                type="button"
                onClick={() => onShowToast(`Quarantined session for ${selected.actor}`, 'warning')}
                className="py-1.5 px-3 rounded-lg bg-error-container text-on-error-container hover:bg-error hover:text-on-error text-label-sm font-semibold flex items-center justify-center gap-1 cursor-pointer"
              >
                <Gavel className="w-3.5 h-3.5" /> Quarantine Session
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
