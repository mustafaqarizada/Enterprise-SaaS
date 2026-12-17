import React, { useMemo, useState } from 'react';
import {
  Users,
  RefreshCw,
  UserPlus,
  Search,
  ShieldCheck,
  KeyRound,
  LogOut,
  History,
  Lock,
  CheckCircle2,
  Clock,
  Ban,
} from 'lucide-react';
import { ToastType } from '../types';
import { ModalShell } from '../components/ui/SharedPrimitives';

interface WorkforceUser {
  id: string;
  empId: string;
  initials: string;
  name: string;
  email: string;
  dept: 'Security & GRC' | 'Platform Eng' | 'Finance Ops' | 'Enterprise Sales';
  role: string;
  idp: 'Okta SCIM' | 'Azure AD' | 'Hardware FIDO2';
  mfa: 'Passkey + FIDO2' | 'Pending Enroll' | 'Hardware Blocked';
  status: 'Active' | 'Pending MFA' | 'Locked' | 'Inactive';
  manager: string;
  location: string;
  scopes: string[];
  cliKey: string;
}

const INITIAL_USERS: WorkforceUser[] = [
  {
    id: 'usr-1',
    empId: 'EMP-4891',
    initials: 'SC',
    name: 'Dr. Sarah Chen',
    email: 's.chen@acme-global.com',
    dept: 'Security & GRC',
    role: 'VP of Information Security',
    idp: 'Okta SCIM',
    mfa: 'Passkey + FIDO2',
    status: 'Active',
    manager: 'Board CISO Committee',
    location: 'San Francisco · US-West',
    scopes: ['iam:admin', 'vault:hsm_sign', 'audit:export', 'tenant:global'],
    cliKey: 'sec-vp-cli-01 (nx_live_77a1...44c0)',
  },
  {
    id: 'usr-2',
    empId: 'EMP-3042',
    initials: 'MV',
    name: 'Marcus Vance',
    email: 'm.vance@acme-global.com',
    dept: 'Security & GRC',
    role: 'SecOps Auditor',
    idp: 'Okta SCIM',
    mfa: 'Passkey + FIDO2',
    status: 'Active',
    manager: 'Dr. Sarah Chen',
    location: 'London · EMEA',
    scopes: ['audit:read', 'compliance:export', 'siem:stream', 'tenant:emea-all'],
    cliKey: 'secops-cli-prod (nx_live_99f2...8e21)',
  },
  {
    id: 'usr-3',
    empId: 'EMP-5120',
    initials: 'ER',
    name: 'Elena Rostova',
    email: 'e.rostova@acme-global.com',
    dept: 'Platform Eng',
    role: 'Principal Systems Architect',
    idp: 'Azure AD',
    mfa: 'Pending Enroll',
    status: 'Pending MFA',
    manager: 'CTO Office',
    location: 'Berlin · EU-Central',
    scopes: ['cluster:deploy', 'k8s:read', 'webhook:manage'],
    cliKey: 'arch-terraform-sync (nx_live_12c4...91aa)',
  },
  {
    id: 'usr-4',
    empId: 'EMP-8831',
    initials: 'DK',
    name: 'David Kalu',
    email: 'd.kalu@acme-global.com',
    dept: 'Finance Ops',
    role: 'Treasury & Billing Analyst',
    idp: 'Okta SCIM',
    mfa: 'Hardware Blocked',
    status: 'Locked',
    manager: 'Julian Croft',
    location: 'Tor Exit Node Blocked',
    scopes: ['billing:read (Suspended)'],
    cliKey: 'No active machine keys',
  },
  {
    id: 'usr-5',
    empId: 'EMP-6294',
    initials: 'AP',
    name: 'Amara Patel',
    email: 'a.patel@acme-global.com',
    dept: 'Enterprise Sales',
    role: 'Strategic Account Director',
    idp: 'Okta SCIM',
    mfa: 'Passkey + FIDO2',
    status: 'Active',
    manager: 'VP Global Revenue',
    location: 'New York · US-East',
    scopes: ['crm:write', 'deals:approve', 'quotes:export'],
    cliKey: 'crm-sync-desktop (nx_live_45e9...20bc)',
  },
  {
    id: 'usr-6',
    empId: 'EMP-7193',
    initials: 'LL',
    name: 'Lucas Lindqvist',
    email: 'l.lindqvist@acme-global.com',
    dept: 'Platform Eng',
    role: 'Site Reliability Engineer',
    idp: 'Hardware FIDO2',
    mfa: 'Passkey + FIDO2',
    status: 'Inactive',
    manager: 'Elena Rostova',
    location: 'Stockholm · EU-North',
    scopes: ['telemetry:read', 'pagerduty:ack'],
    cliKey: 'sre-kubectl-token (Expired)',
  },
];

export function UsersPage({
  onShowToast,
}: {
  onShowToast: (msg: string, type?: ToastType) => void;
}) {
  const [users, setUsers] = useState<WorkforceUser[]>(INITIAL_USERS);
  const [selectedId, setSelectedId] = useState<string>('usr-2');
  const [checkedIds, setCheckedIds] = useState<string[]>([]);
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [inviteOpen, setInviteOpen] = useState(false);
  const [inviteName, setInviteName] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteDept, setInviteDept] = useState<WorkforceUser['dept']>('Platform Eng');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (deptFilter !== 'All' && u.dept !== deptFilter) return false;
      if (statusFilter !== 'All' && u.status !== statusFilter) return false;
      if (
        q &&
        !u.name.toLowerCase().includes(q) &&
        !u.email.toLowerCase().includes(q) &&
        !u.empId.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [users, search, deptFilter, statusFilter]);

  const selectedUser = users.find((u) => u.id === selectedId) ?? filtered[0] ?? users[0];

  const toggleCheck = (id: string) => {
    setCheckedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const handleInvite = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteName.trim() || !inviteEmail.trim()) return;
    const parts = inviteName.trim().split(' ');
    const initials = parts
      .map((p) => p[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();
    const newUser: WorkforceUser = {
      id: `usr-${Date.now()}`,
      empId: `EMP-${Math.floor(4000 + Math.random() * 5000)}`,
      initials,
      name: inviteName.trim(),
      email: inviteEmail.trim(),
      dept: inviteDept,
      role: 'Provisioned Operator',
      idp: 'Okta SCIM',
      mfa: 'Pending Enroll',
      status: 'Pending MFA',
      manager: 'Sarah Jenkins',
      location: 'Remote · SCIM Pending',
      scopes: ['workspace:read', 'sso:login'],
      cliKey: 'Pending FIDO2 enrollment',
    };
    setUsers((prev) => [newUser, ...prev]);
    setSelectedId(newUser.id);
    setInviteOpen(false);
    setInviteName('');
    setInviteEmail('');
    onShowToast(`Dispatched Okta SCIM onboarding invite to ${newUser.email}`, 'success');
  };

  const statusPill = (status: WorkforceUser['status']) => {
    switch (status) {
      case 'Active':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 text-micro-badge">
            <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Active
          </span>
        );
      case 'Pending MFA':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 text-micro-badge">
            <Clock className="w-3 h-3 text-amber-600" /> Pending MFA
          </span>
        );
      case 'Locked':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-50 text-rose-800 text-micro-badge">
            <Lock className="w-3 h-3 text-rose-600" /> Locked
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-surface-container text-on-surface-variant text-micro-badge">
            <Ban className="w-3 h-3" /> Inactive
          </span>
        );
    }
  };

  return (
    <div className="space-y-space-lg">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-space-md">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-headline-lg text-on-surface font-semibold">
              Users &amp; Workforce Directory
            </h1>
            <span className="px-2.5 py-0.5 rounded-full bg-primary-fixed text-on-primary-fixed text-micro-badge">
              Identity Governance &amp; IAM
            </span>
            <span className="font-mono-data text-[11px] text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">
              SCIM 2.0 Live Stream
            </span>
          </div>
          <p className="text-body-sm text-on-surface-variant mt-1">
            Zero-Trust workforce directory, passkey/FIDO2 compliance, SCIM synchronization, and
            session control.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              onShowToast('Okta & Azure AD SCIM 2.0 delta sync completed (3,842 seats)', 'success')
            }
            className="h-9 px-3.5 rounded-xl bg-surface-container-lowest border border-surface-container text-on-surface hover:bg-surface-container-low text-label-sm font-medium flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5 text-primary" />
            <span>Bulk SCIM Sync (Okta/Azure AD)</span>
          </button>
          <button
            type="button"
            onClick={() => setInviteOpen(true)}
            className="h-9 px-4 rounded-xl bg-primary hover:bg-primary-container text-on-primary text-label-sm font-semibold flex items-center gap-1.5 shadow-xs cursor-pointer"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>Invite / Provision User</span>
          </button>
        </div>
      </div>

      {/* 4 KPIs */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-space-md">
        {[
          {
            label: 'Total Provisioned Users',
            val: '3,842 seats',
            sub: '94% of 4,000 Enterprise License Pool',
          },
          {
            label: 'Active Sessions Today',
            val: '2,118 concurrent',
            sub: '+12.4% vs 7-day rolling baseline',
          },
          {
            label: 'MFA / Passkey Enforced',
            val: '99.8% Zero Trust',
            sub: '7 new hires pending onboarding',
          },
          {
            label: 'Service Accounts & Bots',
            val: '148 principals',
            sub: '92 Authorized OAuth 2.0 Apps',
          },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="bg-surface-container-lowest rounded-xl p-space-md shadow-xs border border-surface-container/70"
          >
            <span className="text-label-sm text-on-surface-variant font-medium">{kpi.label}</span>
            <div className="text-headline-md font-bold text-on-surface mt-1 tabular-nums">
              {kpi.val}
            </div>
            <div className="text-body-sm text-on-surface-variant mt-0.5">{kpi.sub}</div>
          </div>
        ))}
      </section>

      {/* Filter Bar + Bulk Bar */}
      <div className="space-y-2">
        <div className="bg-surface-container-lowest rounded-xl p-3 shadow-xs border border-surface-container/70 flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-on-surface-variant absolute left-3 top-2.5" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search user name, email, or EMP ID..."
              className="w-full h-9 pl-9 pr-3 rounded-lg bg-surface-container-low text-body-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
            />
          </div>
          <select
            value={deptFilter}
            onChange={(e) => setDeptFilter(e.target.value)}
            className="h-9 px-3 rounded-lg bg-surface-container-low text-label-sm cursor-pointer"
          >
            <option value="All">Dept: All</option>
            <option value="Security & GRC">Security &amp; GRC</option>
            <option value="Platform Eng">Platform Eng</option>
            <option value="Finance Ops">Finance Ops</option>
            <option value="Enterprise Sales">Enterprise Sales</option>
          </select>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="h-9 px-3 rounded-lg bg-surface-container-low text-label-sm cursor-pointer"
          >
            <option value="All">Status: All</option>
            <option value="Active">Active</option>
            <option value="Pending MFA">Pending MFA</option>
            <option value="Locked">Locked</option>
            <option value="Inactive">Inactive</option>
          </select>
        </div>

        {checkedIds.length > 0 && (
          <div className="px-4 py-2.5 rounded-xl bg-primary text-on-primary flex flex-wrap items-center justify-between gap-2 shadow-sm">
            <span className="text-label-md font-semibold">
              {checkedIds.length} workforce {checkedIds.length === 1 ? 'identity' : 'identities'}{' '}
              selected
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onShowToast(
                    `Assigned SecOps Read-Only policy to ${checkedIds.length} users`,
                    'info',
                  );
                  setCheckedIds([]);
                }}
                className="px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-label-sm cursor-pointer"
              >
                Assign Role
              </button>
              <button
                type="button"
                onClick={() => {
                  onShowToast(
                    `Forced Passkey/FIDO2 re-authentication for ${checkedIds.length} users`,
                    'warning',
                  );
                  setCheckedIds([]);
                }}
                className="px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-label-sm cursor-pointer"
              >
                Force Passwordless Re-Auth
              </button>
              <button
                type="button"
                onClick={() => {
                  setUsers((prev) =>
                    prev.map((u) => (checkedIds.includes(u.id) ? { ...u, status: 'Locked' } : u)),
                  );
                  onShowToast(`Revoked sessions & locked ${checkedIds.length} accounts`, 'error');
                  setCheckedIds([]);
                }}
                className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-label-sm font-semibold cursor-pointer"
              >
                Deprovision / Revoke Access
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 8/4 Split */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-space-md items-start">
        <div className="xl:col-span-8 bg-surface-container-lowest rounded-xl shadow-xs border border-surface-container/70 overflow-hidden">
          <div className="px-4 py-3 bg-surface-container-low/60 border-b border-surface-container flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-primary" />
              <span className="text-headline-sm font-semibold text-on-surface">
                Enterprise Identity Directory
              </span>
            </div>
            <span className="font-mono-data text-on-surface-variant">
              Showing 1-{filtered.length} of 3,842 users
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="bg-surface-container-low/40 text-label-sm text-on-surface-variant border-b border-surface-container">
                  <th className="py-2.5 px-3 w-10">
                    <input
                      type="checkbox"
                      checked={checkedIds.length === filtered.length && filtered.length > 0}
                      onChange={(e) =>
                        setCheckedIds(e.target.checked ? filtered.map((u) => u.id) : [])
                      }
                      className="rounded accent-primary cursor-pointer"
                    />
                  </th>
                  <th className="py-2.5 px-3">User / Identity</th>
                  <th className="py-2.5 px-3">Department &amp; Role</th>
                  <th className="py-2.5 px-3">MFA / Auth</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-container-low">
                {filtered.map((user) => {
                  const isSel = user.id === selectedUser.id;
                  return (
                    <tr
                      key={user.id}
                      onClick={() => setSelectedId(user.id)}
                      className={`transition-colors cursor-pointer ${
                        isSel ? 'bg-primary-fixed/35' : 'hover:bg-surface-container-low/70'
                      }`}
                    >
                      <td className="py-3 px-3" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="checkbox"
                          checked={checkedIds.includes(user.id)}
                          onChange={() => toggleCheck(user.id)}
                          className="rounded accent-primary cursor-pointer"
                        />
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-full bg-primary text-on-primary flex items-center justify-center font-semibold text-xs shrink-0">
                            {user.initials}
                          </div>
                          <div className="min-w-0">
                            <div className="text-label-md font-semibold text-on-surface truncate">
                              {user.name}
                            </div>
                            <div className="font-mono-data text-[11px] text-on-surface-variant truncate">
                              {user.email} · {user.empId}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="text-label-sm font-medium text-on-surface">{user.role}</div>
                        <div className="text-[11px] text-on-surface-variant">{user.dept}</div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="text-label-sm text-on-surface">{user.mfa}</div>
                        <div className="text-[11px] font-mono-data text-on-surface-variant">
                          {user.idp}
                        </div>
                      </td>
                      <td className="py-3 px-3">{statusPill(user.status)}</td>
                      <td className="py-3 px-3 text-right" onClick={(e) => e.stopPropagation()}>
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() =>
                              onShowToast(`Revoked active tokens for ${user.name}`, 'warning')
                            }
                            className="p-1.5 rounded hover:bg-surface-container text-on-surface-variant hover:text-rose-600 cursor-pointer"
                            title="Revoke Sessions"
                          >
                            <LogOut className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedId(user.id);
                              onShowToast(`Loaded audit telemetry for ${user.name}`, 'info');
                            }}
                            className="p-1.5 rounded hover:bg-surface-container text-on-surface-variant hover:text-primary cursor-pointer"
                            title="Inspect"
                          >
                            <History className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right 4 Cols: User Inspector Drawer */}
        <div className="xl:col-span-4 bg-surface-container-lowest rounded-xl shadow-xs border border-surface-container/70 p-4 space-y-4 sticky top-20">
          <div className="flex items-start justify-between">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-primary-container text-on-primary flex items-center justify-center text-headline-sm font-bold shadow-xs">
                {selectedUser.initials}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h3 className="text-headline-sm font-semibold text-on-surface truncate">
                    {selectedUser.name}
                  </h3>
                </div>
                <p className="font-mono-data text-[11px] text-on-surface-variant truncate">
                  {selectedUser.email}
                </p>
                <div className="flex items-center gap-1.5 mt-1">
                  <span className="px-1.5 py-0.5 rounded bg-surface-container-high font-mono-data text-[10px]">
                    {selectedUser.empId}
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-secondary-container text-on-secondary-container text-[10px] font-semibold uppercase">
                    {selectedUser.idp}
                  </span>
                </div>
              </div>
            </div>
            {statusPill(selectedUser.status)}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() =>
                onShowToast(`Issued FIDO2 WebAuthn push challenge to ${selectedUser.name}`, 'info')
              }
              className="py-2 px-3 rounded-lg bg-surface-container hover:bg-surface-container-high text-on-surface text-label-sm font-medium flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <ShieldCheck className="w-4 h-4 text-primary" /> Issue Challenge
            </button>
            <button
              type="button"
              onClick={() =>
                onShowToast(`Terminated all active sessions for ${selectedUser.name}`, 'error')
              }
              className="py-2 px-3 rounded-lg bg-error-container text-on-error-container hover:opacity-90 text-label-sm font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-4 h-4" /> Kill Sessions
            </button>
          </div>

          {/* RBAC Scope */}
          <div className="bg-surface-container-low rounded-xl p-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-label-sm uppercase tracking-wider text-on-surface-variant font-semibold">
                RBAC &amp; Tenancy Scope
              </span>
              <span className="font-mono-data text-[11px] text-emerald-700 bg-emerald-50 px-1.5 py-0.5 rounded">
                Active Policy
              </span>
            </div>
            <div className="p-2.5 rounded-lg bg-surface-container-lowest space-y-1.5">
              <div className="text-label-sm font-semibold text-on-surface">{selectedUser.role}</div>
              <p className="text-body-sm text-on-surface-variant">
                Location: {selectedUser.location} · Dept: {selectedUser.dept}
              </p>
              <div className="flex flex-wrap gap-1 pt-1">
                {selectedUser.scopes.map((sc) => (
                  <span
                    key={sc}
                    className="px-2 py-0.5 rounded bg-surface-container-low font-mono-data text-[10px]"
                  >
                    {sc}
                  </span>
                ))}
              </div>
            </div>
          </div>

          {/* Workforce Hierarchy */}
          <div className="bg-surface-container-low rounded-xl p-3 space-y-2">
            <span className="text-label-sm uppercase tracking-wider text-on-surface-variant font-semibold">
              Workforce Hierarchy
            </span>
            <div className="p-2.5 bg-surface-container-lowest rounded-lg space-y-2">
              <div className="flex items-center justify-between">
                <div>
                  <p className="text-label-sm font-semibold text-on-surface">
                    {selectedUser.manager}
                  </p>
                  <p className="font-mono-data text-[11px] text-on-surface-variant">
                    Direct Reporting Manager
                  </p>
                </div>
                <span className="text-micro-badge px-1.5 py-0.5 rounded bg-surface-container text-on-surface-variant">
                  L1 Lead
                </span>
              </div>
              <div className="pl-3 border-l-2 border-primary/30">
                <p className="text-label-sm font-semibold text-primary">
                  {selectedUser.name} (Selected)
                </p>
                <p className="font-mono-data text-[11px] text-on-surface-variant">
                  {selectedUser.role}
                </p>
              </div>
            </div>
          </div>

          {/* Assigned Access Keys & OAuth */}
          <div className="bg-surface-container-low rounded-xl p-3 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-label-sm uppercase tracking-wider text-on-surface-variant font-semibold">
                Assigned Access Keys &amp; OAuth
              </span>
              <KeyRound className="w-4 h-4 text-primary" />
            </div>
            <div className="p-2.5 rounded-lg bg-surface-container-lowest flex items-center justify-between gap-2">
              <span className="font-mono-data text-[11px] text-on-surface truncate">
                {selectedUser.cliKey}
              </span>
              <button
                type="button"
                onClick={() =>
                  onShowToast(`Rotated CLI bearer token for ${selectedUser.name}`, 'info')
                }
                className="text-label-sm text-primary hover:underline shrink-0 cursor-pointer"
              >
                Rotate
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Invite User Modal */}
      <ModalShell
        open={inviteOpen}
        onClose={() => setInviteOpen(false)}
        title="Invite & Provision Workforce Identity"
        subtitle="Creates a Zero-Trust seat and dispatches Okta SCIM / FIDO2 passkey enrollment."
        maxWidth="max-w-md"
      >
        <form onSubmit={handleInvite} className="space-y-4">
          <div>
            <label className="text-label-sm font-semibold text-on-surface block mb-1">
              Full Name
            </label>
            <input
              required
              value={inviteName}
              onChange={(e) => setInviteName(e.target.value)}
              placeholder="e.g., Jordan Alvarez"
              className="w-full h-9 px-3 rounded-lg bg-surface-container-low border border-surface-container text-body-sm"
            />
          </div>
          <div>
            <label className="text-label-sm font-semibold text-on-surface block mb-1">
              Work Email
            </label>
            <input
              required
              type="email"
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="j.alvarez@acme-global.com"
              className="w-full h-9 px-3 rounded-lg bg-surface-container-low border border-surface-container text-body-sm"
            />
          </div>
          <div>
            <label className="text-label-sm font-semibold text-on-surface block mb-1">
              Department
            </label>
            <select
              value={inviteDept}
              onChange={(e) => setInviteDept(e.target.value as WorkforceUser['dept'])}
              className="w-full h-9 px-3 rounded-lg bg-surface-container-low border border-surface-container text-body-sm"
            >
              <option value="Security & GRC">Security &amp; GRC</option>
              <option value="Platform Eng">Platform Eng</option>
              <option value="Finance Ops">Finance Ops</option>
              <option value="Enterprise Sales">Enterprise Sales</option>
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setInviteOpen(false)}
              className="px-4 py-2 rounded-lg bg-surface-container text-on-surface text-label-sm cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-primary text-on-primary text-label-sm font-semibold cursor-pointer"
            >
              Send SCIM Provisioning Invite
            </button>
          </div>
        </form>
      </ModalShell>
    </div>
  );
}
