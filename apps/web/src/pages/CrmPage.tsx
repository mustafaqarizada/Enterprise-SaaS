import React, { useMemo, useState } from 'react';
import {
  Briefcase,
  Download,
  Plus,
  Search,
  Mail,
  Video,
  Phone,
  CheckSquare,
  Verified,
  Building2,
  ArrowUpRight,
  ArrowDownRight,
} from 'lucide-react';
import { CRM_PORTRAITS } from '../data/nexusData';
import { ToastType } from '../types';
import { AvatarWithFallback, ModalShell } from '../components/ui/SharedPrimitives';

interface CrmContact {
  id: string;
  uid: string;
  name: string;
  initials: string;
  avatar?: string;
  title: string;
  company: string;
  companyCode: string;
  industry: string;
  segment: 'Enterprise' | 'High-Value Lead' | 'Partner' | 'At-Risk';
  stage: string;
  score: number;
  arr: string;
  arrNum: number;
  nps: number;
  owner: string;
  email: string;
  phone: string;
  timezone: string;
  lastTouch: string;
  touchNote: string;
}

const INITIAL_CONTACTS: CrmContact[] = [
  {
    id: 'aris',
    uid: '#CT-8491',
    name: 'Dr. Aris Thorne',
    initials: 'AT',
    avatar: CRM_PORTRAITS.aris,
    title: 'VP Infrastructure & Data Architect',
    company: 'OmniRetail Direct Corp',
    companyCode: 'OR',
    industry: 'Global Commerce',
    segment: 'Enterprise',
    stage: 'Expansion Active',
    score: 96,
    arr: '$420,000',
    arrNum: 420000,
    nps: 10,
    owner: 'Sarah Jenkins',
    email: 'a.thorne@omniretail.io',
    phone: '+1 (415) 890-2341',
    timezone: 'PST (UTC-8) · San Francisco',
    lastTouch: '2d ago',
    touchNote: 'MSA Renewal Signed',
  },
  {
    id: 'elena',
    uid: '#CT-8504',
    name: 'Elena Rostova',
    initials: 'ER',
    avatar: CRM_PORTRAITS.elena,
    title: 'VP Engineering',
    company: 'Vanguard Bio Labs',
    companyCode: 'VB',
    industry: 'Biotech / HIPAA',
    segment: 'High-Value Lead',
    stage: 'Security Review',
    score: 88,
    arr: '$185,000',
    arrNum: 185000,
    nps: 9,
    owner: 'Marcus Vance',
    email: 'e.rostova@vanguardbio.com',
    phone: '+1 (617) 492-8812',
    timezone: 'EST (UTC-5) · Boston',
    lastTouch: '3d ago',
    touchNote: 'SOC2 Packet Sent',
  },
  {
    id: 'marcus',
    uid: '#CT-8519',
    name: 'Marcus Vance',
    initials: 'MV',
    avatar: CRM_PORTRAITS.marcus,
    title: 'Head of Infrastructure',
    company: 'HyperScale Cloud',
    companyCode: 'HC',
    industry: 'Cloud Infrastructure',
    segment: 'Partner',
    stage: 'Negotiation',
    score: 92,
    arr: '$310,000',
    arrNum: 310000,
    nps: 9,
    owner: 'Sarah Jenkins',
    email: 'm.vance@hyperscale.ai',
    phone: '+1 (206) 912-3304',
    timezone: 'PST (UTC-8) · Seattle',
    lastTouch: 'Yesterday',
    touchNote: 'Node Expansion Quote',
  },
  {
    id: 'priya',
    uid: '#CT-8532',
    name: 'Priya Patel',
    initials: 'PP',
    avatar: CRM_PORTRAITS.priya,
    title: 'Director of Security & GRC',
    company: 'CloudCore Systems',
    companyCode: 'CC',
    industry: 'Enterprise SaaS',
    segment: 'Enterprise',
    stage: 'Enterprise Tier 1',
    score: 94,
    arr: '$540,000',
    arrNum: 540000,
    nps: 10,
    owner: 'Amara Patel',
    email: 'p.patel@cloudcore.net',
    phone: '+44 20 7946 0912',
    timezone: 'GMT (UTC+0) · London',
    lastTouch: '4h ago',
    touchNote: 'QBR Completed',
  },
  {
    id: 'liam',
    uid: '#CT-8548',
    name: 'Liam Gallagher',
    initials: 'LG',
    title: 'Chief Technology Officer',
    company: 'FinWave Payments',
    companyCode: 'FW',
    industry: 'FinTech Clearing',
    segment: 'At-Risk',
    stage: 'Renewal at Risk',
    score: 68,
    arr: '$120,000',
    arrNum: 120000,
    nps: 6,
    owner: 'David Kim',
    email: 'liam@finwavepay.com',
    phone: '+353 1 496 0123',
    timezone: 'GMT (UTC+0) · Dublin',
    lastTouch: 'Oct 21, 4:40 PM',
    touchNote: 'Escalation Ticket #482',
  },
  {
    id: 'chantal',
    uid: '#CT-8561',
    name: 'Chantal Dubois',
    initials: 'CD',
    title: 'Global Head of Procurement',
    company: 'Synthetix Logistics',
    companyCode: 'SL',
    industry: 'Global Freight',
    segment: 'Enterprise',
    stage: 'Enterprise Tier 1',
    score: 91,
    arr: '$680,000',
    arrNum: 680000,
    nps: 9,
    owner: 'Sarah Jenkins',
    email: 'c.dubois@synthetix.fr',
    phone: '+33 1 42 68 55 00',
    timezone: 'CET (UTC+1) · Paris',
    lastTouch: 'Oct 19, 10:00 AM',
    touchNote: 'MSA Addendum Signed',
  },
];

export function CrmPage({ onShowToast }: { onShowToast: (msg: string, type?: ToastType) => void }) {
  const [contacts, setContacts] = useState<CrmContact[]>(INITIAL_CONTACTS);
  const [selectedId, setSelectedId] = useState<string>('aris');
  const [segmentTab, setSegmentTab] = useState<string>('All');
  const [viewMode, setViewMode] = useState<'Table' | 'Pipeline' | 'Activity'>('Table');
  const [search, setSearch] = useState('');
  const [inspectorTab, setInspectorTab] = useState<'Timeline' | 'Deals' | 'Documents' | 'Notes'>(
    'Timeline',
  );
  const [noteInput, setNoteInput] = useState('');
  const [notesMap, setNotesMap] = useState<
    Record<string, { author: string; text: string; time: string }[]>
  >({
    aris: [
      {
        author: 'Sarah Jenkins',
        text: 'Completed Q3 latency QBR; approved 50k req/min burst ceiling.',
        time: '2d ago',
      },
    ],
  });
  const [addOpen, setAddOpen] = useState(false);
  const [newName, setNewName] = useState('');
  const [newCompany, setNewCompany] = useState('');
  const [newEmail, setNewEmail] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return contacts.filter((c) => {
      if (segmentTab !== 'All' && c.segment !== segmentTab) return false;
      if (
        q &&
        !c.name.toLowerCase().includes(q) &&
        !c.company.toLowerCase().includes(q) &&
        !c.email.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [contacts, segmentTab, search]);

  const selected = contacts.find((c) => c.id === selectedId) ?? filtered[0] ?? contacts[0];

  const handlePostNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteInput.trim()) return;
    setNotesMap((prev) => ({
      ...prev,
      [selected.id]: [
        { author: 'Sarah Jenkins', text: noteInput.trim(), time: 'Just now' },
        ...(prev[selected.id] ?? []),
      ],
    }));
    setNoteInput('');
    setInspectorTab('Notes');
    onShowToast(`Saved internal note on ${selected.name}`, 'success');
  };

  const handleAddContact = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim() || !newCompany.trim()) return;
    const initials = newName
      .trim()
      .split(' ')
      .map((s) => s[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();
    const created: CrmContact = {
      id: `ct-${Date.now()}`,
      uid: `#CT-${Math.floor(8600 + Math.random() * 399)}`,
      name: newName.trim(),
      initials,
      title: 'VP Technology',
      company: newCompany.trim(),
      companyCode: newCompany.trim().slice(0, 2).toUpperCase(),
      industry: 'Enterprise',
      segment: 'High-Value Lead',
      stage: 'Discovery',
      score: 85,
      arr: '$160,000',
      arrNum: 160000,
      nps: 9,
      owner: 'Sarah Jenkins',
      email: newEmail.trim() || 'contact@enterprise.io',
      phone: '+1 (415) 555-0192',
      timezone: 'PST (UTC-8)',
      lastTouch: 'Just now',
      touchNote: 'Newly Added Contact',
    };
    setContacts((prev) => [created, ...prev]);
    setSelectedId(created.id);
    setAddOpen(false);
    setNewName('');
    setNewCompany('');
    setNewEmail('');
    onShowToast(`Added ${created.name} (${created.company}) to CRM`, 'success');
  };

  return (
    <div className="space-y-space-lg">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-space-md">
        <div>
          <h1 className="text-headline-lg text-on-surface font-semibold">
            CRM &amp; Customer Intelligence
          </h1>
          <p className="text-body-sm text-on-surface-variant mt-1">
            Relational account intelligence, health telemetry, multi-year ARR expansion pipeline,
            and QBR timeline.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onShowToast('Exported 84,290 CRM contacts CSV ledger', 'success')}
            className="h-9 px-3.5 rounded-xl bg-surface-container-lowest border border-surface-container text-on-surface hover:bg-surface-container-low text-label-sm font-medium flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> Export CSV
          </button>
          <button
            type="button"
            onClick={() => setAddOpen(true)}
            className="h-9 px-4 rounded-xl bg-primary hover:bg-primary-container text-on-primary text-label-sm font-semibold flex items-center gap-1.5 shadow-xs cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Add Contact
          </button>
        </div>
      </div>

      {/* 4 KPIs */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-space-md">
        {[
          {
            label: 'Total Tracked Contacts',
            val: '84,290',
            sub: '+5.8% MoM · Synced with Salesforce',
          },
          {
            label: 'Active Accounts & Leads',
            val: '3,420',
            sub: '1,240 Enterprise · 2,180 Mid-Market',
          },
          { label: 'Pipeline Deal Value', val: '$38.4M', sub: '$14.2M Closing in Q4 Commit' },
          {
            label: 'Pending Touchpoints',
            val: '148 Open',
            sub: '32 Overdue QBRs requiring review',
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

      {/* Segment Tabs + View Switcher + Search */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {[
            { id: 'All', label: 'All Contacts (84,290)' },
            { id: 'Enterprise', label: 'Enterprise Customers (18,420)' },
            { id: 'High-Value Lead', label: 'High-Value Leads (4,150)' },
            { id: 'Partner', label: 'Partner Accounts (1,280)' },
            { id: 'At-Risk', label: 'At-Risk Churn (340)' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSegmentTab(tab.id)}
              className={`px-3 py-1.5 rounded-xl text-label-sm font-medium whitespace-nowrap transition-colors cursor-pointer ${
                segmentTab === tab.id
                  ? 'bg-primary text-on-primary shadow-xs font-semibold'
                  : 'bg-surface-container-lowest text-on-surface-variant hover:text-on-surface border border-surface-container'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-on-surface-variant absolute left-2.5 top-2.5" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter contact or company..."
              className="h-8 pl-8 pr-3 rounded-lg bg-surface-container-lowest border border-surface-container text-body-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
          </div>
          <div className="inline-flex p-0.5 rounded-lg bg-surface-container-low border border-surface-container">
            {(['Table', 'Pipeline', 'Activity'] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setViewMode(m)}
                className={`px-2.5 py-1 rounded-md text-label-sm font-medium cursor-pointer ${
                  viewMode === m
                    ? 'bg-surface-container-lowest text-primary shadow-2xs font-semibold'
                    : 'text-on-surface-variant'
                }`}
              >
                {m}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 8/4 Split */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-space-md items-start">
        <div className="xl:col-span-8">
          {viewMode === 'Pipeline' ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-space-md">
              {['Security Review', 'Negotiation', 'Enterprise Tier 1'].map((stage) => (
                <div key={stage} className="bg-surface-container-low rounded-xl p-3 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-label-md font-semibold text-on-surface">{stage}</span>
                    <span className="font-mono-data text-[11px] text-primary">
                      {filtered.filter((c) => c.stage.includes(stage.split(' ')[0])).length} deals
                    </span>
                  </div>
                  {filtered
                    .filter(
                      (c) =>
                        c.stage.includes(stage.split(' ')[0]) ||
                        (stage === 'Enterprise Tier 1' && c.stage === 'Expansion Active'),
                    )
                    .map((c) => (
                      <div
                        key={c.id}
                        onClick={() => setSelectedId(c.id)}
                        className={`p-3 rounded-xl bg-surface-container-lowest shadow-xs border cursor-pointer transition-all ${
                          c.id === selected.id
                            ? 'border-primary ring-1 ring-primary/30'
                            : 'border-surface-container'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-label-md font-semibold text-on-surface">
                            {c.company}
                          </span>
                          <span className="font-mono-data font-bold text-primary">{c.arr}</span>
                        </div>
                        <p className="text-body-sm text-on-surface-variant mt-0.5">
                          {c.name} · {c.title}
                        </p>
                        <div className="mt-2 flex items-center justify-between text-[11px] font-mono-data">
                          <span className="text-emerald-700">Health {c.score}/100</span>
                          <span className="text-on-surface-variant">{c.lastTouch}</span>
                        </div>
                      </div>
                    ))}
                </div>
              ))}
            </div>
          ) : (
            <div className="bg-surface-container-lowest rounded-xl shadow-xs border border-surface-container/70 overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead>
                    <tr className="bg-surface-container-low/60 text-label-sm text-on-surface-variant border-b border-surface-container">
                      <th className="py-2.5 px-4">Contact</th>
                      <th className="py-2.5 px-3">Account</th>
                      <th className="py-2.5 px-3">Health</th>
                      <th className="py-2.5 px-3">Stage</th>
                      <th className="py-2.5 px-3">Owner</th>
                      <th className="py-2.5 px-3 text-right">ARR</th>
                      <th className="py-2.5 px-4">Last Touchpoint</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-surface-container-low">
                    {filtered.map((c) => {
                      const isSel = c.id === selected.id;
                      const isRisk = c.score < 75;
                      return (
                        <tr
                          key={c.id}
                          onClick={() => setSelectedId(c.id)}
                          className={`transition-colors cursor-pointer ${
                            isSel ? 'bg-primary-fixed/35' : 'hover:bg-surface-container-low/70'
                          }`}
                        >
                          <td className="py-3 px-4">
                            <div className="flex items-center gap-2.5">
                              <AvatarWithFallback
                                src={c.avatar}
                                name={c.name}
                                initials={c.initials}
                                sizeClass="w-8 h-8"
                                bgClass="bg-secondary-container text-on-secondary-fixed"
                              />
                              <div className="min-w-0">
                                <div className="text-label-md font-semibold text-on-surface truncate">
                                  {c.name}
                                </div>
                                <div className="text-[11px] text-on-surface-variant truncate">
                                  {c.title}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-3">
                            <div className="flex items-center gap-2">
                              <span className="w-6 h-6 rounded bg-primary-fixed text-on-primary-fixed flex items-center justify-center text-[11px] font-bold shrink-0">
                                {c.companyCode}
                              </span>
                              <div className="min-w-0">
                                <div className="text-label-sm font-medium text-on-surface truncate">
                                  {c.company}
                                </div>
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-surface-container text-on-surface-variant">
                                  {c.industry}
                                </span>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-3">
                            <div className="flex items-center gap-1.5">
                              <span
                                className={`inline-flex items-center gap-0.5 px-2 py-0.5 rounded-full font-mono-data text-[11px] font-semibold ${
                                  isRisk
                                    ? 'bg-error-container text-on-error-container'
                                    : 'bg-secondary-container text-on-secondary-fixed'
                                }`}
                              >
                                {isRisk ? (
                                  <ArrowDownRight className="w-3 h-3 text-error" />
                                ) : (
                                  <ArrowUpRight className="w-3 h-3 text-primary" />
                                )}
                                {c.score}/100
                              </span>
                            </div>
                          </td>
                          <td className="py-3 px-3">
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-micro-badge ${
                                isRisk
                                  ? 'bg-error-container text-on-error-container'
                                  : 'bg-surface-container-high text-primary'
                              }`}
                            >
                              {c.stage}
                            </span>
                          </td>
                          <td className="py-3 px-3 text-body-sm text-on-surface">{c.owner}</td>
                          <td className="py-3 px-3 text-right font-mono-data font-semibold text-on-surface">
                            {c.arr}
                          </td>
                          <td className="py-3 px-4">
                            <div className="text-body-sm text-on-surface">{c.lastTouch}</div>
                            <div className="text-[11px] text-on-surface-variant">{c.touchNote}</div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Right 4 Cols: Contact Dossier Inspector */}
        <div className="xl:col-span-4 bg-surface-container-lowest rounded-xl shadow-xs border border-surface-container/70 overflow-hidden sticky top-20">
          <div className="px-4 py-3 bg-surface-container-low border-b border-surface-container flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Briefcase className="w-4 h-4 text-primary" />
              <span className="text-label-sm font-semibold uppercase tracking-wider text-on-surface">
                Contact Dossier
              </span>
            </div>
            <span className="px-2 py-0.5 rounded bg-surface-container-highest text-primary font-mono-data text-[11px]">
              UID: {selected.uid}
            </span>
          </div>

          <div className="p-4 space-y-4">
            <div className="flex items-start gap-3">
              <AvatarWithFallback
                src={selected.avatar}
                name={selected.name}
                initials={selected.initials}
                sizeClass="w-14 h-14"
                bgClass="bg-primary text-on-primary text-base"
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <h2 className="text-headline-sm font-semibold text-on-surface truncate">
                    {selected.name}
                  </h2>
                  <Verified className="w-4 h-4 text-primary shrink-0" />
                </div>
                <p className="text-body-sm text-on-surface-variant">{selected.title}</p>
                <div className="flex items-center gap-1 mt-1 text-label-sm font-medium text-on-surface">
                  <Building2 className="w-3.5 h-3.5 text-on-surface-variant" />
                  <span>{selected.company}</span>
                </div>
              </div>
            </div>

            {/* Quick Actions */}
            <div className="grid grid-cols-4 gap-2">
              {[
                { label: 'Email', icon: <Mail className="w-4 h-4" /> },
                { label: 'Meet', icon: <Video className="w-4 h-4" /> },
                { label: 'Call', icon: <Phone className="w-4 h-4" /> },
                { label: 'Task', icon: <CheckSquare className="w-4 h-4" /> },
              ].map((act) => (
                <button
                  key={act.label}
                  type="button"
                  onClick={() =>
                    onShowToast(`Initiated ${act.label} workflow for ${selected.name}`, 'info')
                  }
                  className="flex flex-col items-center justify-center p-2 rounded-lg bg-surface-container-low hover:bg-primary hover:text-on-primary text-on-surface transition-colors cursor-pointer"
                >
                  {act.icon}
                  <span className="text-micro-badge mt-1">{act.label}</span>
                </button>
              ))}
            </div>

            {/* Metrics Strip */}
            <div className="grid grid-cols-3 gap-2 p-2.5 rounded-lg bg-surface-container-low text-center">
              <div>
                <div className="text-micro-badge text-on-surface-variant">Health Index</div>
                <div className="text-headline-sm font-bold text-primary tabular-nums">
                  {selected.score}
                  <span className="text-label-sm font-normal text-on-surface-variant">/100</span>
                </div>
              </div>
              <div className="border-x border-surface-container">
                <div className="text-micro-badge text-on-surface-variant">ARR Yield</div>
                <div className="text-headline-sm font-bold text-on-surface tabular-nums">
                  ${Math.round(selected.arrNum / 1000)}k
                </div>
              </div>
              <div>
                <div className="text-micro-badge text-on-surface-variant">NPS Rating</div>
                <div className="text-headline-sm font-bold text-primary tabular-nums">
                  {selected.nps}
                  <span className="text-label-sm font-normal text-on-surface-variant">/10</span>
                </div>
              </div>
            </div>

            {/* Meta Rows */}
            <div className="space-y-1.5 text-body-sm">
              <div className="flex justify-between py-1 border-b border-surface-container-low">
                <span className="text-on-surface-variant">Email</span>
                <span className="font-mono-data text-on-surface">{selected.email}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-surface-container-low">
                <span className="text-on-surface-variant">Direct Line</span>
                <span className="font-mono-data text-on-surface">{selected.phone}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-surface-container-low">
                <span className="text-on-surface-variant">Timezone</span>
                <span className="text-on-surface">{selected.timezone}</span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-on-surface-variant">Account Owner</span>
                <span className="font-medium text-on-surface">{selected.owner}</span>
              </div>
            </div>

            {/* Inspector Tabs */}
            <div>
              <div className="flex items-center gap-3 border-b border-surface-container">
                {(['Timeline', 'Deals', 'Documents', 'Notes'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setInspectorTab(t)}
                    className={`pb-2 text-label-sm font-medium border-b-2 transition-colors cursor-pointer ${
                      inspectorTab === t
                        ? 'border-primary text-primary font-semibold'
                        : 'border-transparent text-on-surface-variant hover:text-on-surface'
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>

              <div className="mt-3 space-y-2.5 text-body-sm">
                {inspectorTab === 'Timeline' && (
                  <div className="space-y-2.5">
                    <div className="p-2.5 rounded-lg bg-surface-container-low">
                      <div className="flex justify-between font-semibold text-on-surface">
                        <span>Contract Renewal Executed</span>
                        <span className="text-[11px] text-on-surface-variant">2d ago</span>
                      </div>
                      <p className="text-on-surface-variant mt-0.5">
                        Multi-Year Dedicated Cluster agreement ({selected.arr} ARR, DocuSign
                        #8841-A).
                      </p>
                    </div>
                    <div className="p-2.5 rounded-lg bg-surface-container-low">
                      <div className="flex justify-between font-semibold text-on-surface">
                        <span>Executive QBR Call</span>
                        <span className="text-[11px] text-on-surface-variant">5d ago</span>
                      </div>
                      <p className="text-on-surface-variant mt-0.5">
                        Evaluated Q3 throughput latencies; 99.99% uptime SLA verified.
                      </p>
                    </div>
                  </div>
                )}

                {inspectorTab === 'Deals' && (
                  <div className="p-3 rounded-lg bg-surface-container-low space-y-1">
                    <div className="flex justify-between font-semibold text-on-surface">
                      <span>{selected.company} FY25 Expansion</span>
                      <span className="font-mono-data text-primary">{selected.arr}</span>
                    </div>
                    <p className="text-on-surface-variant">
                      Stage: {selected.stage} · Close Date: Dec 15, 2024
                    </p>
                  </div>
                )}

                {inspectorTab === 'Documents' && (
                  <div className="p-3 rounded-lg bg-surface-container-low space-y-1 font-mono-data text-[11px]">
                    <div className="text-on-surface font-semibold">
                      MSA_2025_Executed.pdf (4.2 MB)
                    </div>
                    <div className="text-on-surface-variant">
                      SHA256: 4a8f90bd...82471 · WORM Verified
                    </div>
                  </div>
                )}

                {inspectorTab === 'Notes' && (
                  <div className="space-y-2">
                    {(notesMap[selected.id] ?? []).length === 0 ? (
                      <p className="text-on-surface-variant">No internal notes recorded yet.</p>
                    ) : (
                      (notesMap[selected.id] ?? []).map((n, i) => (
                        <div key={i} className="p-2.5 rounded-lg bg-surface-container-low">
                          <div className="flex justify-between text-[11px] text-on-surface-variant">
                            <span className="font-semibold text-on-surface">{n.author}</span>
                            <span>{n.time}</span>
                          </div>
                          <p className="text-on-surface mt-0.5">{n.text}</p>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Post Note */}
            <form
              onSubmit={handlePostNote}
              className="flex items-center gap-2 pt-2 border-t border-surface-container"
            >
              <input
                value={noteInput}
                onChange={(e) => setNoteInput(e.target.value)}
                placeholder="Add an internal note or @mention..."
                className="h-8 px-2.5 flex-1 bg-surface-container-low rounded-lg text-body-sm focus:outline-none focus:ring-1 focus:ring-primary"
              />
              <button
                type="submit"
                className="h-8 px-3 rounded-lg bg-primary text-on-primary text-label-sm font-semibold hover:bg-primary-container cursor-pointer"
              >
                Post
              </button>
            </form>
          </div>
        </div>
      </div>

      {/* Add Contact Modal */}
      <ModalShell
        open={addOpen}
        onClose={() => setAddOpen(false)}
        title="Add Enterprise CRM Contact"
        subtitle="Creates a synced contact record linked to Salesforce Enterprise."
        maxWidth="max-w-md"
      >
        <form onSubmit={handleAddContact} className="space-y-4">
          <div>
            <label className="text-label-sm font-semibold text-on-surface block mb-1">
              Contact Name
            </label>
            <input
              required
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g., Clara Oswald"
              className="w-full h-9 px-3 rounded-lg bg-surface-container-low border border-surface-container text-body-sm"
            />
          </div>
          <div>
            <label className="text-label-sm font-semibold text-on-surface block mb-1">
              Company / Account
            </label>
            <input
              required
              value={newCompany}
              onChange={(e) => setNewCompany(e.target.value)}
              placeholder="e.g., Horizon Quantum Inc."
              className="w-full h-9 px-3 rounded-lg bg-surface-container-low border border-surface-container text-body-sm"
            />
          </div>
          <div>
            <label className="text-label-sm font-semibold text-on-surface block mb-1">
              Work Email
            </label>
            <input
              type="email"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              placeholder="c.oswald@horizonq.io"
              className="w-full h-9 px-3 rounded-lg bg-surface-container-low border border-surface-container text-body-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setAddOpen(false)}
              className="px-4 py-2 rounded-lg bg-surface-container text-on-surface text-label-sm cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-primary text-on-primary text-label-sm font-semibold cursor-pointer"
            >
              Save Contact
            </button>
          </div>
        </form>
      </ModalShell>
    </div>
  );
}
