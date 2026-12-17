import React, { useMemo, useState } from 'react';
import {
  FolderLock,
  ShieldCheck,
  Upload,
  Search,
  LayoutGrid,
  List,
  Lock,
  Copy,
  CheckCircle2,
  Download,
  FileText,
} from 'lucide-react';
import { ToastType } from '../types';
import { ModalShell } from '../components/ui/SharedPrimitives';

interface VaultAsset {
  id: string;
  filename: string;
  folder: string;
  format: 'PDF' | 'XLSX' | 'DWG' | 'DOCX' | 'JSON';
  version: string;
  size: string;
  date: string;
  sha256: string;
  certAuthority: string;
  signer: string;
  wormLocked: boolean;
  status: 'Executed' | 'WORM Locked' | 'In Review';
  summary: string;
}

const INITIAL_ASSETS: VaultAsset[] = [
  {
    id: 'doc-1',
    filename: 'Enterprise Master Services Agreement 2025 - Weyland-Yutani.pdf',
    folder: 'Enterprise Contracts & MSAs',
    format: 'PDF',
    version: 'v3.4',
    size: '4.2 MB',
    date: 'Jan 18, 2025',
    sha256: 'sha256:4a8f90bd1928374e6f9104dcba0182471',
    certAuthority: 'DigiCert Global Root G2',
    signer: 'Elena Rostova (CLO)',
    wormLocked: true,
    status: 'Executed',
    summary:
      'Multi-tenant software licensing SLA and global cross-border IP indemnification clauses.',
  },
  {
    id: 'doc-2',
    filename: 'SOC 2 Type II Final Report 2024.pdf',
    folder: 'Auditor Packs & SOC2 Workpapers',
    format: 'PDF',
    version: 'v1.0',
    size: '18.9 MB',
    date: 'Dec 30, 2024',
    sha256: 'sha256:8c7b41e881210ba47a9d03221e09dfa99',
    certAuthority: 'PwC Cyber Trust CA',
    signer: 'Marcus Vance (CCO)',
    wormLocked: true,
    status: 'WORM Locked',
    summary:
      'Independent service auditor report on Security, Availability, and Confidentiality controls.',
  },
  {
    id: 'doc-3',
    filename: 'Q3 Financial Statement & 10-Q Annex.xlsx',
    folder: 'Board Decks & Financial Models',
    format: 'XLSX',
    version: 'v2.1',
    size: '7.1 MB',
    date: 'Nov 12, 2024',
    sha256: 'sha256:10e9f0293da2774a819bce321019df01',
    certAuthority: 'Kantara Identity Assurance CA',
    signer: 'Julian Croft (VP Finance)',
    wormLocked: false,
    status: 'In Review',
    summary:
      'Quarterly balance sheet, income statements, operating margin breakdowns, and compliance notes.',
  },
  {
    id: 'doc-4',
    filename: 'Product Architecture Blueprints v4.2.dwg',
    folder: 'Engineering Schemas & APIs',
    format: 'DWG',
    version: 'v4.2',
    size: '124.5 MB',
    date: 'Feb 01, 2025',
    sha256: 'sha256:99ff301ae45091bd12048f88764aee991',
    certAuthority: 'Enterprise Hardware HSM Token',
    signer: 'Sarah Jenkins (Sys Admin)',
    wormLocked: true,
    status: 'Executed',
    summary:
      'Microservices schematic, zero-trust perimeter network diagrams, and cross-region replication routes.',
  },
  {
    id: 'doc-5',
    filename: 'GDPR Standard Contractual Clauses & DPA - Acme.docx',
    folder: 'Enterprise Contracts & MSAs',
    format: 'DOCX',
    version: 'v2.0',
    size: '2.8 MB',
    date: 'Jan 24, 2025',
    sha256: 'sha256:7f19c204ab8819e2094a7180c228e910',
    certAuthority: 'GlobalSign EU Qualified CA',
    signer: 'Claire Lefebvre (DPO)',
    wormLocked: true,
    status: 'WORM Locked',
    summary: 'EU Data Processing Addendum aligned with Schrems II and EU-Central-1 data residency.',
  },
];

const FOLDERS = [
  { name: 'All Documents', count: '18.4k' },
  { name: 'Enterprise Contracts & MSAs', count: '482' },
  { name: 'Auditor Packs & SOC2 Workpapers', count: '1.2k' },
  { name: 'Engineering Schemas & APIs', count: '6,310' },
  { name: 'Board Decks & Financial Models', count: '294' },
];

export function DocumentsPage({
  onShowToast,
}: {
  onShowToast: (msg: string, type?: ToastType) => void;
}) {
  const [assets, setAssets] = useState<VaultAsset[]>(INITIAL_ASSETS);
  const [activeFolder, setActiveFolder] = useState('All Documents');
  const [formatChip, setFormatChip] = useState('All');
  const [viewMode, setViewMode] = useState<'table' | 'grid'>('table');
  const [search, setSearch] = useState('');
  const [verifyingAsset, setVerifyingAsset] = useState<VaultAsset | null>(null);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [exportOpen, setExportOpen] = useState(false);
  const [uploadName, setUploadName] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return assets.filter((a) => {
      if (activeFolder !== 'All Documents' && a.folder !== activeFolder) return false;
      if (formatChip === 'WORM' && !a.wormLocked) return false;
      if (formatChip !== 'All' && formatChip !== 'WORM' && a.format !== formatChip) return false;
      if (q && !a.filename.toLowerCase().includes(q) && !a.signer.toLowerCase().includes(q))
        return false;
      return true;
    });
  }, [assets, activeFolder, formatChip, search]);

  const handleCopyHash = (hash: string) => {
    navigator.clipboard?.writeText(hash).catch(() => {});
    onShowToast('SHA-256 cryptographic digest copied', 'success');
  };

  const handleUpload = (e: React.FormEvent) => {
    e.preventDefault();
    const fname = uploadName.trim() || 'Zero_Trust_Security_Addendum_2025.pdf';
    const created: VaultAsset = {
      id: `doc-${Date.now()}`,
      filename: fname,
      folder: activeFolder === 'All Documents' ? 'Enterprise Contracts & MSAs' : activeFolder,
      format: 'PDF',
      version: 'v1.0',
      size: '3.6 MB',
      date: 'Just now',
      sha256: `sha256:${Math.random().toString(16).slice(2, 18)}91a04f`,
      certAuthority: 'Enterprise Hardware HSM Token',
      signer: 'Sarah Jenkins (Super Admin)',
      wormLocked: true,
      status: 'WORM Locked',
      summary: 'Cryptographically notarized and sealed with SEC 17a-4 WORM object retention.',
    };
    setAssets((prev) => [created, ...prev]);
    setUploadName('');
    setUploadOpen(false);
    onShowToast(`Attested & sealed ${created.filename} into Vault`, 'success');
  };

  return (
    <div className="space-y-space-lg">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-space-md">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-headline-lg text-on-surface font-semibold">
              Documents &amp; Digital Asset Repository
            </h1>
            <span className="px-2 py-0.5 rounded-full bg-primary-fixed text-on-primary-fixed text-micro-badge">
              Module 09 · Attestation Engine
            </span>
            <span className="font-mono-data text-[11px] text-on-surface-variant bg-surface-container px-2 py-0.5 rounded">
              Vault ID: VLT-SEC-0994
            </span>
          </div>
          <p className="text-body-sm text-on-surface-variant mt-1">
            SEC 17a-4 cryptographic WORM storage, PKCS#7 detached signatures, and RFC 3161
            notarization.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setExportOpen(true)}
            className="h-9 px-3.5 rounded-xl bg-surface-container-lowest border border-surface-container text-on-surface hover:bg-surface-container-low text-label-sm font-medium flex items-center gap-1.5 cursor-pointer"
          >
            <ShieldCheck className="w-4 h-4 text-primary" /> Generate Compliance Export
          </button>
          <button
            type="button"
            onClick={() => setUploadOpen(true)}
            className="h-9 px-4 rounded-xl bg-primary hover:bg-primary-container text-on-primary text-label-sm font-semibold flex items-center gap-1.5 shadow-xs cursor-pointer"
          >
            <Upload className="w-3.5 h-3.5" /> Upload Document
          </button>
        </div>
      </div>

      {/* 4 KPIs */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-space-md">
        {[
          {
            label: 'Total Managed Assets',
            val: '18,420 / 48.6 TB',
            sub: 'Replicated across 3 availability zones',
          },
          {
            label: 'Pending Legal & C-Level',
            val: '14 contracts',
            sub: 'Awaiting HSM countersignature',
          },
          {
            label: 'Cryptographic WORM Locked',
            val: '6,190 assets',
            sub: 'SEC Rule 17a-4 Immutable Compliance',
          },
          {
            label: 'Storage Quota Consumed',
            val: '68% of 75 TB',
            sub: 'Auto-tiering archival active',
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

      {/* 3/9 Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-space-md items-start">
        {/* Left 3 Cols: Vault Folders + KMS Card */}
        <div className="lg:col-span-3 space-y-space-md">
          <div className="bg-surface-container-lowest rounded-xl p-3 shadow-xs border border-surface-container/70 space-y-1">
            <div className="px-2 py-1.5 text-label-sm uppercase tracking-wider text-on-surface-variant font-semibold">
              Vault Structure
            </div>
            {FOLDERS.map((f) => (
              <button
                key={f.name}
                type="button"
                onClick={() => setActiveFolder(f.name)}
                className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-left text-label-sm transition-colors cursor-pointer ${
                  activeFolder === f.name
                    ? 'bg-primary-fixed/60 text-on-primary-fixed font-semibold'
                    : 'text-on-surface hover:bg-surface-container-low'
                }`}
              >
                <span className="truncate">{f.name}</span>
                <span className="font-mono-data text-[11px] text-on-surface-variant shrink-0">
                  {f.count}
                </span>
              </button>
            ))}
          </div>

          <div className="bg-surface-container-lowest rounded-xl p-4 shadow-xs border border-surface-container/70 space-y-2">
            <div className="flex items-center gap-2">
              <FolderLock className="w-4 h-4 text-primary" />
              <span className="text-label-md font-semibold text-on-surface">
                Cryptographic Vault Status
              </span>
            </div>
            <div className="p-2.5 rounded-lg bg-surface-container-low font-mono-data text-[11px] space-y-1">
              <div className="flex justify-between">
                <span className="text-on-surface-variant">HSM Module</span>
                <span className="text-on-surface font-semibold">HSM-KMS-US-01</span>
              </div>
              <div className="flex justify-between">
                <span className="text-on-surface-variant">Root Fingerprint</span>
                <span className="text-primary font-semibold">0x9df8...2a11</span>
              </div>
            </div>
          </div>
        </div>

        {/* Right 9 Cols */}
        <div className="lg:col-span-9 space-y-3">
          {/* Toolbar */}
          <div className="bg-surface-container-lowest rounded-xl p-3 shadow-xs border border-surface-container/70 flex flex-wrap items-center justify-between gap-2.5">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-on-surface-variant absolute left-3 top-2.5" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search filenames, SHA-256 digests, or signers..."
                className="w-full h-9 pl-9 pr-3 rounded-lg bg-surface-container-low text-body-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { id: 'All', label: 'All Formats' },
                { id: 'PDF', label: 'PDF' },
                { id: 'DOCX', label: 'Word (DOCX)' },
                { id: 'XLSX', label: 'Excel' },
                { id: 'WORM', label: 'WORM Locked Only' },
              ].map((chip) => (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => setFormatChip(chip.id)}
                  className={`px-2.5 py-1 rounded-lg text-label-sm font-medium cursor-pointer ${
                    formatChip === chip.id
                      ? 'bg-primary text-on-primary'
                      : 'bg-surface-container-low text-on-surface-variant hover:text-on-surface'
                  }`}
                >
                  {chip.label}
                </button>
              ))}
              <div className="inline-flex p-0.5 rounded-lg bg-surface-container-low ml-1">
                <button
                  type="button"
                  onClick={() => setViewMode('table')}
                  className={`p-1.5 rounded-md cursor-pointer ${
                    viewMode === 'table'
                      ? 'bg-surface-container-lowest text-primary shadow-2xs'
                      : 'text-on-surface-variant'
                  }`}
                  title="Table View"
                >
                  <List className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('grid')}
                  className={`p-1.5 rounded-md cursor-pointer ${
                    viewMode === 'grid'
                      ? 'bg-surface-container-lowest text-primary shadow-2xs'
                      : 'text-on-surface-variant'
                  }`}
                  title="Grid View"
                >
                  <LayoutGrid className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>

          {viewMode === 'table' ? (
            <div className="bg-surface-container-lowest rounded-xl shadow-xs border border-surface-container/70 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead>
                    <tr className="bg-surface-container-low text-label-sm text-on-surface-variant border-b border-surface-container">
                      <th className="py-2.5 px-4">Asset Filename</th>
                      <th className="py-2.5 px-3">SHA-256 Digest</th>
                      <th className="py-2.5 px-3">Signer</th>
                      <th className="py-2.5 px-3">Status</th>
                      <th className="py-2.5 px-4 text-right">Attestation</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-surface-container-low">
                    {filtered.map((doc) => (
                      <tr key={doc.id} className="hover:bg-surface-container-low/60">
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-lg bg-primary-fixed/60 text-primary flex items-center justify-center shrink-0">
                              <FileText className="w-4 h-4" />
                            </div>
                            <div className="min-w-0">
                              <div className="text-label-md font-semibold text-on-surface truncate max-w-xs">
                                {doc.filename}
                              </div>
                              <div className="font-mono-data text-[11px] text-on-surface-variant">
                                {doc.version} · {doc.size} · {doc.date}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-3">
                          <div className="flex items-center gap-1.5 font-mono-data text-[11px] text-primary">
                            <span className="truncate max-w-[140px]">{doc.sha256}</span>
                            <button
                              type="button"
                              onClick={() => handleCopyHash(doc.sha256)}
                              className="p-1 rounded hover:bg-surface-container text-on-surface-variant cursor-pointer"
                              title="Copy SHA-256"
                            >
                              <Copy className="w-3 h-3" />
                            </button>
                          </div>
                        </td>
                        <td className="py-3 px-3 text-body-sm text-on-surface">{doc.signer}</td>
                        <td className="py-3 px-3">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-micro-badge ${
                              doc.status === 'Executed'
                                ? 'bg-emerald-50 text-emerald-800'
                                : doc.status === 'WORM Locked'
                                  ? 'bg-secondary-fixed text-on-secondary-fixed'
                                  : 'bg-amber-50 text-amber-800'
                            }`}
                          >
                            {doc.wormLocked && <Lock className="w-3 h-3" />}
                            {doc.status}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => setVerifyingAsset(doc)}
                            className="px-2.5 py-1 rounded-lg bg-primary-fixed/60 hover:bg-primary text-on-primary-fixed hover:text-on-primary text-label-sm font-semibold transition-colors cursor-pointer"
                          >
                            Verify Integrity
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-space-md">
              {filtered.map((doc) => (
                <div
                  key={doc.id}
                  className="p-space-lg rounded-xl bg-surface-container-lowest shadow-xs border border-surface-container/70 flex flex-col justify-between space-y-3"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="px-2 py-0.5 rounded bg-surface-container font-mono-data text-[11px] font-semibold">
                        {doc.version} · {doc.size}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 text-micro-badge">
                        {doc.status}
                      </span>
                    </div>
                    <h3 className="text-headline-sm font-semibold text-on-surface line-clamp-1">
                      {doc.filename}
                    </h3>
                    <p className="text-body-sm text-on-surface-variant line-clamp-2">
                      {doc.summary}
                    </p>
                    <div className="p-2.5 rounded-lg bg-surface-container-low font-mono-data text-[11px] space-y-1">
                      <div className="flex justify-between">
                        <span className="text-on-surface-variant">SHA-256</span>
                        <span className="text-primary font-semibold truncate max-w-[160px]">
                          {doc.sha256}
                        </span>
                      </div>
                      <div className="flex justify-between">
                        <span className="text-on-surface-variant">Signer</span>
                        <span className="text-on-surface">{doc.signer}</span>
                      </div>
                    </div>
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="button"
                      onClick={() => setVerifyingAsset(doc)}
                      className="text-primary hover:underline text-label-md font-semibold cursor-pointer"
                    >
                      Verify Integrity →
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Cryptographic Verifier Modal */}
      <ModalShell
        open={Boolean(verifyingAsset)}
        onClose={() => setVerifyingAsset(null)}
        title="Cryptographic Attestation & Integrity"
        subtitle="Detached digital signature analysis, cryptographic notarization certificate, and hash matching."
      >
        {verifyingAsset && (
          <div className="space-y-4">
            <div className="p-4 rounded-xl bg-emerald-50 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <CheckCircle2 className="w-7 h-7 text-emerald-700 shrink-0" />
                <div>
                  <h4 className="text-label-md font-semibold text-emerald-900">
                    Cryptographic Attestation Succeeded
                  </h4>
                  <p className="text-micro-badge text-emerald-800">
                    Zero bits altered since initial cryptographic notarization timestamp
                  </p>
                </div>
              </div>
              <span className="px-2 py-1 rounded bg-emerald-700/10 text-emerald-900 font-mono-data font-bold">
                BIT-PERFECT
              </span>
            </div>

            <div className="p-3 rounded-lg bg-surface-container-low space-y-1">
              <span className="text-label-sm uppercase tracking-wider text-on-surface-variant">
                Asset Target
              </span>
              <p className="font-mono-data font-semibold text-on-surface">
                {verifyingAsset.filename}
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <div className="p-3 rounded-lg bg-surface-container-low space-y-1">
                <span className="text-label-sm uppercase tracking-wider text-on-surface-variant">
                  Calculated SHA-256 Digest
                </span>
                <p className="font-mono-data text-primary break-all">{verifyingAsset.sha256}</p>
              </div>
              <div className="p-3 rounded-lg bg-surface-container-low space-y-1">
                <span className="text-label-sm uppercase tracking-wider text-on-surface-variant">
                  RFC 3161 Timestamp Proof
                </span>
                <p className="font-mono-data text-on-surface">
                  2025-01-18T14:32:09.112Z (Stratum-1)
                </p>
              </div>
            </div>

            <div className="p-3.5 rounded-lg bg-surface-container-low space-y-1.5 border-l-2 border-primary">
              <div className="flex justify-between font-mono-data">
                <span className="font-semibold text-on-surface">
                  {verifyingAsset.certAuthority}
                </span>
                <span className="text-primary">Valid (RSA-4096 / SHA-256)</span>
              </div>
              <div className="flex justify-between font-mono-data text-on-surface-variant">
                <span>Signer: {verifyingAsset.signer}</span>
                <span>OCSP: Good (Live)</span>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setVerifyingAsset(null)}
                className="px-4 py-2 rounded-xl bg-surface-container text-on-surface text-label-md cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  onShowToast(
                    `Downloaded signed PKCS#7 receipt for ${verifyingAsset.filename}`,
                    'success',
                  );
                  setVerifyingAsset(null);
                }}
                className="px-4 py-2 rounded-xl bg-primary text-on-primary text-label-md font-semibold flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-4 h-4" /> Download Audit Receipt
              </button>
            </div>
          </div>
        )}
      </ModalShell>

      {/* Upload Modal */}
      <ModalShell
        open={uploadOpen}
        onClose={() => setUploadOpen(false)}
        title="Secure Ingestion & Attestation"
        subtitle="Asset will be hashed (SHA-256) and sealed with SEC 17a-4 WORM retention."
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleUpload} className="space-y-4">
          <div>
            <label className="text-label-sm font-semibold text-on-surface block mb-1">
              Document Filename
            </label>
            <input
              value={uploadName}
              onChange={(e) => setUploadName(e.target.value)}
              placeholder="e.g., ISO_27001_Surveillance_Audit_2025.pdf"
              className="w-full h-9 px-3 rounded-lg bg-surface-container-low border border-surface-container text-body-sm"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setUploadOpen(false)}
              className="px-4 py-2 rounded-lg bg-surface-container text-on-surface text-label-sm cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-primary text-on-primary text-label-sm font-semibold cursor-pointer"
            >
              Start Attested Ingestion
            </button>
          </div>
        </form>
      </ModalShell>

      {/* Compliance Export Modal */}
      <ModalShell
        open={exportOpen}
        onClose={() => setExportOpen(false)}
        title="Generate Compliance Export"
        subtitle="Compile zero-knowledge cryptographic proof bundle for SEC / FINRA / SOC2."
        maxWidth="max-w-md"
      >
        <div className="space-y-4">
          <div className="p-3 bg-surface-container-low rounded-xl font-mono-data text-body-sm space-y-1">
            <div className="flex justify-between">
              <span>Target Bundle</span>
              <span className="font-bold">ALL_DOCS_Q4_2024.zip</span>
            </div>
            <div className="flex justify-between text-on-surface-variant">
              <span>Merkle Proof Tree</span>
              <span>1.4 MB (6,190 WORM hashes)</span>
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setExportOpen(false)}
              className="px-4 py-2 rounded-lg bg-surface-container text-on-surface text-label-sm cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                onShowToast(
                  'Compiled & exported Auditor Compliance Pack (ALL_DOCS_Q4_2024.zip)',
                  'success',
                );
                setExportOpen(false);
              }}
              className="px-4 py-2 rounded-lg bg-primary text-on-primary text-label-sm font-semibold cursor-pointer"
            >
              Generate Auditor Token
            </button>
          </div>
        </div>
      </ModalShell>
    </div>
  );
}
