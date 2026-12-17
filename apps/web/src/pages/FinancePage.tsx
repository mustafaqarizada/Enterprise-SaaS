import React, { useMemo, useState } from 'react';
import {
  Download,
  Plus,
  Search,
  Send,
  CreditCard,
  Lock,
  Router,
  RefreshCw,
  TrendingUp,
} from 'lucide-react';
import { ToastType } from '../types';
import { ModalShell } from '../components/ui/SharedPrimitives';

type Currency = 'USD' | 'EUR' | 'GBP' | 'JPY';
const FX_RATES: Record<Currency, { symbol: string; mult: number }> = {
  USD: { symbol: '$', mult: 1 },
  EUR: { symbol: '€', mult: 0.9241 },
  GBP: { symbol: '£', mult: 0.7892 },
  JPY: { symbol: '¥', mult: 152.42 },
};

interface InvoiceRecord {
  id: string;
  tenant: string;
  po: string;
  method: string;
  issued: string;
  due: string;
  amountUsd: number;
  status: 'Paid & Cleared' | 'Pending & Due' | 'Overdue / Aging' | 'Draft';
  contact: string;
  items: { desc: string; qty: string; totalUsd: number }[];
}

const INITIAL_INVOICES: InvoiceRecord[] = [
  {
    id: 'INV-2024-0981',
    tenant: 'Acme Global Enterprise',
    po: 'PO #ACME-2024-1102',
    method: 'Wire Transfer',
    issued: 'Oct 01, 2024',
    due: 'Oct 31, 2024',
    amountUsd: 420000,
    status: 'Paid & Cleared',
    contact: 'Jonathan Drake',
    items: [
      { desc: 'Dedicated VPC Cluster (16 Nodes)', qty: '12 mo', totalUsd: 380000 },
      { desc: 'Enterprise SOC2 & HSM BYOK Add-on', qty: '1 yr', totalUsd: 40000 },
    ],
  },
  {
    id: 'INV-2024-0982',
    tenant: 'OmniRetail Direct Corp',
    po: 'PO #OMNI-8812',
    method: 'Auto-Debit ACH',
    issued: 'Oct 15, 2024',
    due: 'Nov 14, 2024',
    amountUsd: 74500,
    status: 'Paid & Cleared',
    contact: 'Dr. Aris Thorne',
    items: [{ desc: 'Scale Cluster + Event Gateway', qty: '1 mo', totalUsd: 74500 }],
  },
  {
    id: 'INV-2024-0983',
    tenant: 'HyperScale Logistics Ltd.',
    po: 'PO #HYP-2024-441',
    method: 'Net 30 Invoice',
    issued: 'Nov 01, 2024',
    due: 'Dec 01, 2024',
    amountUsd: 285400,
    status: 'Pending & Due',
    contact: 'Marcus Vance',
    items: [{ desc: 'Multi-Region Enterprise Mesh', qty: '1 yr', totalUsd: 285400 }],
  },
  {
    id: 'INV-2024-0984',
    tenant: 'Vanguard Bio-Technologies',
    po: 'PO #VNG-US-2024-9182',
    method: 'ACH Failed (Retry)',
    issued: 'Oct 18, 2024',
    due: 'Nov 01, 2024 (14d Overdue)',
    amountUsd: 194000,
    status: 'Overdue / Aging',
    contact: 'Elena Rostova',
    items: [
      { desc: 'HIPAA Dedicated Vault & Partition', qty: '1 yr', totalUsd: 168000 },
      { desc: 'VA Multi-Jurisdiction Compliance Tax', qty: '13.4%', totalUsd: 26000 },
    ],
  },
  {
    id: 'INV-2024-0985',
    tenant: 'FinWave Payments',
    po: 'PO #FIN-2024-009',
    method: 'Processing ACH',
    issued: 'Nov 08, 2024',
    due: 'Nov 28, 2024',
    amountUsd: 68100,
    status: 'Pending & Due',
    contact: 'Liam Gallagher',
    items: [{ desc: 'Standard Growth VPC Shard', qty: '1 qtr', totalUsd: 68100 }],
  },
  {
    id: 'INV-2024-0986',
    tenant: 'CloudCore Systems',
    po: 'PO #CCS-7710',
    method: 'Corporate Card',
    issued: 'Nov 12, 2024',
    due: 'Nov 12, 2024',
    amountUsd: 32450,
    status: 'Paid & Cleared',
    contact: 'Priya Patel',
    items: [{ desc: 'API Burst Capacity Package', qty: '1 mo', totalUsd: 32450 }],
  },
];

export function FinancePage({
  onShowToast,
}: {
  onShowToast: (msg: string, type?: ToastType) => void;
}) {
  const [invoices, setInvoices] = useState<InvoiceRecord[]>(INITIAL_INVOICES);
  const [currency, setCurrency] = useState<Currency>('USD');
  const [subTab, setSubTab] = useState('Invoices & Billing');
  const [statusFilter, setStatusFilter] = useState('All');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState('INV-2024-0984');
  const [createOpen, setCreateOpen] = useState(false);
  const [newTenant, setNewTenant] = useState('');
  const [newAmount, setNewAmount] = useState('48000');

  const formatMoney = (usd: number) => {
    const { symbol, mult } = FX_RATES[currency];
    const val = usd * mult;
    return `${symbol}${val.toLocaleString(undefined, {
      maximumFractionDigits: currency === 'JPY' ? 0 : 2,
      minimumFractionDigits: currency === 'JPY' ? 0 : 2,
    })}`;
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return invoices.filter((inv) => {
      if (statusFilter !== 'All' && inv.status !== statusFilter) return false;
      if (q && !inv.id.toLowerCase().includes(q) && !inv.tenant.toLowerCase().includes(q))
        return false;
      return true;
    });
  }, [invoices, statusFilter, search]);

  const selected = invoices.find((i) => i.id === selectedId) ?? filtered[0] ?? invoices[0];

  const handleCreateInvoice = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTenant.trim()) return;
    const amt = Math.max(1000, Number(newAmount) || 48000);
    const id = `INV-2024-${Math.floor(1010 + Math.random() * 800)}`;
    const created: InvoiceRecord = {
      id,
      tenant: newTenant.trim(),
      po: `PO #NX-${Math.floor(2000 + Math.random() * 900)}`,
      method: 'Net 30 Invoice',
      issued: 'Today',
      due: 'Dec 20, 2024',
      amountUsd: amt,
      status: 'Pending & Due',
      contact: 'Enterprise Billing',
      items: [{ desc: 'Enterprise Platform Subscription', qty: '1', totalUsd: amt }],
    };
    setInvoices((prev) => [created, ...prev]);
    setSelectedId(id);
    setCreateOpen(false);
    setNewTenant('');
    onShowToast(`Issued invoice ${id} (${formatMoney(amt)})`, 'success');
  };

  return (
    <div className="space-y-space-lg">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-space-md">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-headline-lg text-on-surface font-semibold">
              Finance, Invoicing &amp; Billing
            </h1>
            <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 text-micro-badge">
              SOX / GAAP
            </span>
            <span className="px-2 py-0.5 rounded bg-primary-fixed text-on-primary-fixed text-micro-badge">
              PCI-DSS L1 · Shards 100%
            </span>
          </div>
          <p className="text-body-sm text-on-surface-variant mt-1">
            Multi-currency AR ledger, automated dunning recovery, ASC 606 amortization, and NetSuite
            sync.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={currency}
            onChange={(e) => {
              const cur = e.target.value as Currency;
              setCurrency(cur);
              onShowToast(`Converted billing ledger display to ${cur}`, 'info');
            }}
            className="h-9 px-3 rounded-xl bg-surface-container-lowest border border-surface-container text-label-sm font-mono-data font-semibold cursor-pointer"
          >
            <option value="USD">USD ($)</option>
            <option value="EUR">EUR (€)</option>
            <option value="GBP">GBP (£)</option>
            <option value="JPY">JPY (¥)</option>
          </select>
          <button
            type="button"
            onClick={() =>
              onShowToast('Reconciled 1,842 invoices with Stripe & Plaid ACH feeds', 'success')
            }
            className="h-9 px-3 rounded-xl bg-surface-container-lowest border border-surface-container text-label-sm font-medium flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5 text-primary" /> Reconcile
          </button>
          <button
            type="button"
            onClick={() => onShowToast('Synced ASC 606 journals to NetSuite ERP', 'success')}
            className="h-9 px-3 rounded-xl bg-surface-container-lowest border border-surface-container text-label-sm font-medium flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> Export NetSuite
          </button>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="h-9 px-4 rounded-xl bg-primary hover:bg-primary-container text-on-primary text-label-sm font-semibold flex items-center gap-1.5 shadow-xs cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Create Invoice
          </button>
        </div>
      </div>

      {/* Sub-tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto border-b border-surface-container pb-1">
        {[
          'Invoices & Billing',
          'Revenue Recognition (ASC 606)',
          'Subscription Contracts (148)',
          'Payment Gateways & Shards',
        ].map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setSubTab(tab)}
            className={`px-3 py-2 text-label-sm font-medium rounded-t-lg border-b-2 whitespace-nowrap cursor-pointer ${
              subTab === tab
                ? 'border-primary text-primary bg-surface-container-lowest font-semibold'
                : 'border-transparent text-on-surface-variant hover:text-on-surface'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* 4 KPIs */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-space-md">
        <div className="bg-surface-container-lowest rounded-xl p-space-md shadow-xs border border-surface-container/70">
          <span className="text-label-sm text-on-surface-variant font-medium">
            Total AR Outstanding
          </span>
          <div className="text-headline-md font-bold text-on-surface mt-1 tabular-nums">
            {formatMoney(4892140)}
          </div>
          <div className="text-body-sm text-on-surface-variant mt-0.5">
            DSO: 24 Days · Avg Tier Net 30
          </div>
        </div>
        <div className="bg-surface-container-lowest rounded-xl p-space-md shadow-xs border border-surface-container/70">
          <span className="text-label-sm text-on-surface-variant font-medium">
            Overdue &amp; Aging Pool
          </span>
          <div className="text-headline-md font-bold text-rose-700 mt-1 tabular-nums">
            {formatMoney(482150)}
          </div>
          <div className="grid grid-cols-3 gap-1 mt-1 text-[10px] font-mono-data text-on-surface-variant">
            <span>1-30d: {formatMoney(280000)}</span>
            <span>31-60d: {formatMoney(142000)}</span>
            <span>&gt;60d: {formatMoney(60150)}</span>
          </div>
        </div>
        <div className="bg-surface-container-lowest rounded-xl p-space-md shadow-xs border border-surface-container/70">
          <span className="text-label-sm text-on-surface-variant font-medium">
            Net Recurring Run-Rate
          </span>
          <div className="text-headline-md font-bold text-on-surface mt-1 tabular-nums">
            {formatMoney(14892400)}
          </div>
          <div className="text-body-sm text-emerald-700 mt-0.5">+18.4% YoY Net Expansion</div>
        </div>
        <div className="bg-surface-container-lowest rounded-xl p-space-md shadow-xs border border-surface-container/70">
          <span className="text-label-sm text-on-surface-variant font-medium">
            Auto-Pay &amp; Recovery
          </span>
          <div className="text-headline-md font-bold text-emerald-700 mt-1 tabular-nums">98.4%</div>
          <div className="text-body-sm text-on-surface-variant mt-0.5">Smart ACH retry active</div>
        </div>
      </section>

      {/* Filter Pills + Search */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {[
            { id: 'All', label: 'All Invoices (1,842)' },
            { id: 'Paid & Cleared', label: 'Paid & Cleared (1,520)' },
            { id: 'Pending & Due', label: 'Pending & Due (244)' },
            { id: 'Overdue / Aging', label: 'Overdue / Aging (58)' },
          ].map((pill) => (
            <button
              key={pill.id}
              type="button"
              onClick={() => setStatusFilter(pill.id)}
              className={`px-3 py-1.5 rounded-xl text-label-sm font-medium cursor-pointer ${
                statusFilter === pill.id
                  ? 'bg-primary text-on-primary font-semibold'
                  : 'bg-surface-container-lowest border border-surface-container text-on-surface-variant hover:text-on-surface'
              }`}
            >
              {pill.label}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-64">
          <Search className="w-3.5 h-3.5 text-on-surface-variant absolute left-3 top-2.5" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter invoice # or tenant..."
            className="w-full h-8 pl-8 pr-3 rounded-lg bg-surface-container-lowest border border-surface-container text-body-sm"
          />
        </div>
      </div>

      {/* 8/4 Split */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-space-md items-start">
        <div className="xl:col-span-8 bg-surface-container-lowest rounded-xl shadow-xs border border-surface-container/70 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="bg-surface-container-low text-label-sm text-on-surface-variant border-b border-surface-container">
                  <th className="py-2.5 px-4">Invoice ID</th>
                  <th className="py-2.5 px-3">Tenant / Entity</th>
                  <th className="py-2.5 px-3">Settlement</th>
                  <th className="py-2.5 px-3">Due Date</th>
                  <th className="py-2.5 px-3 text-right">Amount</th>
                  <th className="py-2.5 px-4 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-container-low">
                {filtered.map((inv) => {
                  const isSel = inv.id === selected.id;
                  const isOverdue = inv.status === 'Overdue / Aging';
                  return (
                    <tr
                      key={inv.id}
                      onClick={() => setSelectedId(inv.id)}
                      className={`cursor-pointer transition-colors ${
                        isSel ? 'bg-primary-fixed/35' : 'hover:bg-surface-container-low/70'
                      }`}
                    >
                      <td className="py-3 px-4 font-mono-data font-bold text-primary">{inv.id}</td>
                      <td className="py-3 px-3">
                        <div className="text-label-md font-semibold text-on-surface">
                          {inv.tenant}
                        </div>
                        <div className="font-mono-data text-[11px] text-on-surface-variant">
                          {inv.po}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-body-sm text-on-surface">{inv.method}</td>
                      <td
                        className={`py-3 px-3 font-mono-data text-[11px] ${isOverdue ? 'text-rose-700 font-semibold' : 'text-on-surface-variant'}`}
                      >
                        {inv.due}
                      </td>
                      <td className="py-3 px-3 text-right font-mono-data font-semibold text-on-surface">
                        {formatMoney(inv.amountUsd)}
                      </td>
                      <td className="py-3 px-4 text-right">
                        <span
                          className={`px-2 py-0.5 rounded-full text-micro-badge ${
                            inv.status === 'Paid & Cleared'
                              ? 'bg-emerald-50 text-emerald-800'
                              : isOverdue
                                ? 'bg-rose-50 text-rose-800'
                                : 'bg-amber-50 text-amber-800'
                          }`}
                        >
                          {inv.status}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right 4 Cols: Invoice Dossier */}
        <div className="xl:col-span-4 bg-surface-container-lowest rounded-xl shadow-xs border border-surface-container/70 p-4 space-y-4 sticky top-20">
          <div className="flex items-start justify-between pb-3 border-b border-surface-container">
            <div>
              <span className="font-mono-data text-primary font-bold">{selected.id}</span>
              <h3 className="text-headline-sm font-semibold text-on-surface">{selected.tenant}</h3>
              <p className="font-mono-data text-[11px] text-on-surface-variant">{selected.po}</p>
            </div>
            <span className="font-mono-data text-headline-sm font-bold text-on-surface">
              {formatMoney(selected.amountUsd)}
            </span>
          </div>

          {/* Line Items */}
          <div className="p-3 rounded-xl bg-surface-container-low space-y-2 text-body-sm">
            <span className="text-label-sm uppercase tracking-wider text-on-surface-variant font-semibold">
              Itemized Ledger Breakdown
            </span>
            {selected.items.map((item, idx) => (
              <div key={idx} className="flex justify-between gap-2">
                <span className="text-on-surface">
                  {item.desc} <span className="text-on-surface-variant">({item.qty})</span>
                </span>
                <span className="font-mono-data font-semibold shrink-0">
                  {formatMoney(item.totalUsd)}
                </span>
              </div>
            ))}
          </div>

          {/* Dunning Timeline */}
          <div className="space-y-2.5">
            <span className="text-label-sm uppercase tracking-wider text-on-surface-variant font-semibold">
              Dunning &amp; Audit Trail
            </span>
            <div className="space-y-2.5 pl-4 border-l-2 border-surface-container text-body-sm">
              <div>
                <div className="text-micro-badge font-semibold text-on-surface">
                  Oct 18 · Automated Generation
                </div>
                <div className="text-on-surface-variant">
                  Generated via Billing Engine shard #2.
                </div>
              </div>
              <div>
                <div className="text-micro-badge font-semibold text-on-surface">
                  Oct 25 · Email Reminder Dispatched
                </div>
                <div className="text-on-surface-variant">
                  Notice opened by {selected.contact} (3 times).
                </div>
              </div>
              {selected.status === 'Overdue / Aging' && (
                <div>
                  <div className="text-micro-badge font-semibold text-rose-700">
                    Nov 02 · Auto-Debit Failed
                  </div>
                  <div className="text-rose-700">
                    Insufficient Wire Authorization Token from Org Bank.
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Action Buttons */}
          <div className="grid grid-cols-2 gap-2 pt-2 border-t border-surface-container">
            <button
              type="button"
              onClick={() =>
                onShowToast(`Dispatched dunning notice to ${selected.contact}`, 'info')
              }
              className="py-2 px-2.5 rounded-lg bg-primary hover:bg-primary-container text-on-primary text-label-sm font-semibold flex items-center justify-center gap-1 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" /> Send Reminder
            </button>
            <button
              type="button"
              onClick={() => {
                setInvoices((prev) =>
                  prev.map((inv) =>
                    inv.id === selected.id
                      ? { ...inv, status: 'Paid & Cleared', method: 'ACH Cleared' }
                      : inv,
                  ),
                );
                onShowToast(`ACH retry succeeded for ${selected.id}`, 'success');
              }}
              className="py-2 px-2.5 rounded-lg bg-surface-container hover:bg-surface-container-high text-on-surface text-label-sm font-medium flex items-center justify-center gap-1 cursor-pointer"
            >
              <CreditCard className="w-3.5 h-3.5" /> Retry Bank ACH
            </button>
          </div>

          <div className="flex items-center justify-between p-2.5 rounded-lg bg-rose-50 text-rose-900 text-micro-badge">
            <span className="flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-rose-600" />
              Auto-downgrade to Read-Only in 72h
            </span>
            <button
              type="button"
              onClick={() =>
                onShowToast(`Extended payment grace window by +14 days for ${selected.id}`, 'info')
              }
              className="px-2 py-0.5 rounded bg-white text-rose-700 font-bold hover:bg-rose-100 cursor-pointer"
            >
              Extend Grace
            </button>
          </div>
        </div>
      </div>

      {/* Bottom 3 Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-space-md">
        <div className="p-space-md rounded-xl bg-surface-container-lowest shadow-xs border border-surface-container/70 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-label-md font-semibold flex items-center gap-1.5">
              <Router className="w-4 h-4 text-primary" /> Payment Processor Health
            </span>
            <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 text-micro-badge">
              All Operational
            </span>
          </div>
          <div className="space-y-1.5 text-body-sm">
            <div className="flex justify-between p-2 rounded bg-surface-container-low">
              <span>Stripe Connect Shard</span>
              <span className="font-mono-data">100% · 180ms</span>
            </div>
            <div className="flex justify-between p-2 rounded bg-surface-container-low">
              <span>Plaid Direct Bank Auth</span>
              <span className="font-mono-data">99.98% · 240ms</span>
            </div>
          </div>
        </div>

        <div className="p-space-md rounded-xl bg-surface-container-lowest shadow-xs border border-surface-container/70 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-label-md font-semibold">Multi-Currency FX Feeds</span>
            <span className="font-mono-data text-[11px] text-on-surface-variant">
              Synced 4m ago
            </span>
          </div>
          <div className="space-y-1.5 text-body-sm font-mono-data">
            <div className="flex justify-between p-2 rounded bg-surface-container-low">
              <span>USD / EUR</span>
              <span className="font-bold">
                0.9241 <span className="text-emerald-700">+0.04%</span>
              </span>
            </div>
            <div className="flex justify-between p-2 rounded bg-surface-container-low">
              <span>USD / GBP</span>
              <span className="font-bold">
                0.7892 <span className="text-rose-700">-0.01%</span>
              </span>
            </div>
          </div>
        </div>

        <div className="p-space-md rounded-xl bg-surface-container-lowest shadow-xs border border-surface-container/70 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-label-md font-semibold flex items-center gap-1.5">
              <TrendingUp className="w-4 h-4 text-primary" /> ASC 606 Amortization
            </span>
            <span className="px-2 py-0.5 rounded bg-blue-50 text-blue-800 text-micro-badge">
              GAAP Validated
            </span>
          </div>
          <div className="p-2.5 rounded-lg bg-surface-container-low space-y-2">
            <div className="flex justify-between text-body-sm">
              <span className="text-on-surface-variant">Recognized Nov 2024</span>
              <span className="font-mono-data font-bold text-on-surface">
                {formatMoney(1241000)}
              </span>
            </div>
            <div className="w-full bg-surface-container h-2 rounded-full overflow-hidden">
              <div className="bg-primary h-full rounded-full" style={{ width: '74%' }} />
            </div>
          </div>
        </div>
      </div>

      <ModalShell
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Issue Enterprise Invoice"
        subtitle="Generates a GAAP-compliant invoice and schedules NetSuite journal synchronization."
        maxWidth="max-w-md"
      >
        <form onSubmit={handleCreateInvoice} className="space-y-4">
          <div>
            <label className="text-label-sm font-semibold text-on-surface block mb-1">
              Tenant / Entity
            </label>
            <input
              required
              value={newTenant}
              onChange={(e) => setNewTenant(e.target.value)}
              placeholder="e.g., Stark Industries LLC"
              className="w-full h-9 px-3 rounded-lg bg-surface-container-low border border-surface-container text-body-sm"
            />
          </div>
          <div>
            <label className="text-label-sm font-semibold text-on-surface block mb-1">
              Amount (USD)
            </label>
            <input
              required
              type="number"
              value={newAmount}
              onChange={(e) => setNewAmount(e.target.value)}
              className="w-full h-9 px-3 rounded-lg bg-surface-container-low border border-surface-container font-mono-data text-body-sm"
            />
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
              Issue Invoice
            </button>
          </div>
        </form>
      </ModalShell>
    </div>
  );
}
