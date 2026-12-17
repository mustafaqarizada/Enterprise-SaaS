import React, { useState } from 'react';
import { ShieldCheck, Download, Play, Plus, Copy, Save, Lock, Check } from 'lucide-react';
import { PageId, ToastType } from '../types';
import { ModalShell } from '../components/ui/SharedPrimitives';

interface RoleDef {
  id: string;
  key: string;
  name: string;
  type: 'System' | 'Custom';
  assigned: number;
  desc: string;
  locked?: boolean;
}

const INITIAL_ROLES: RoleDef[] = [
  {
    id: 'super',
    key: 'role.system.super_admin',
    name: 'Super Admin',
    type: 'System',
    assigned: 4,
    desc: 'Unrestricted cryptographic & multi-tenant root control plane.',
    locked: true,
  },
  {
    id: 'org',
    key: 'role.system.org_admin',
    name: 'Organization Admin',
    type: 'System',
    assigned: 18,
    desc: 'Full organizational tenant administration, SCIM sync, and billing.',
  },
  {
    id: 'grc',
    key: 'role.custom.grc_auditor',
    name: 'Security & GRC Auditor',
    type: 'Custom',
    assigned: 12,
    desc: 'Read-only access to WORM audit logs, SOC2 evidence, and IAM drift reports.',
  },
  {
    id: 'eng',
    key: 'role.custom.eng_lead',
    name: 'Engineering Lead',
    type: 'Custom',
    assigned: 64,
    desc: 'API key rotation, webhook streaming, rate limits, and sprint governance.',
  },
  {
    id: 'crm',
    key: 'role.custom.crm_ops',
    name: 'CRM & Sales Operations',
    type: 'Custom',
    assigned: 218,
    desc: 'Customer intelligence, pipeline forecasting, and enterprise quotes.',
  },
  {
    id: 'fin',
    key: 'role.custom.finance_spec',
    name: 'Finance & Billing Specialist',
    type: 'Custom',
    assigned: 34,
    desc: 'AR ledger, ACH/Wire reconciliation, ASC 606 schedules, and tax rules.',
  },
  {
    id: 'emp',
    key: 'role.system.employee',
    name: 'Standard Employee',
    type: 'System',
    assigned: 940,
    desc: 'Standard workspace, project boards, and approved internal documents.',
  },
  {
    id: 'view',
    key: 'role.system.viewer',
    name: 'Restricted Viewer',
    type: 'System',
    assigned: 138,
    desc: 'Read-only telemetry and external auditor portal access.',
  },
];

const PERM_COLS = ['View', 'Create', 'Edit', 'Delete', 'Export', 'Admin'] as const;
const MODULE_ROWS = [
  { id: 'tenancy', group: 'Core Platform', label: 'Organizations & Tenancy VPC' },
  { id: 'users', group: 'Workforce & IAM', label: 'Workforce Directory & SCIM' },
  { id: 'rbac', group: 'Workforce & IAM', label: 'RBAC Policies & SSO Vault' },
  { id: 'crm', group: 'Revenue & Ops', label: 'CRM Contacts & Deal Pipeline' },
  { id: 'finance', group: 'Revenue & Ops', label: 'Finance Invoices & ASC 606' },
  { id: 'audit', group: 'Compliance', label: 'WORM Audit Ledger & Merkle Proofs' },
  { id: 'apikeys', group: 'Developer Hub', label: 'API Keys, HSM & Webhooks' },
];

export function RolesRbacPage({
  onNavigate,
  onShowToast,
}: {
  onNavigate: (page: PageId) => void;
  onShowToast: (msg: string, type?: ToastType) => void;
}) {
  const [roles, setRoles] = useState<RoleDef[]>(INITIAL_ROLES);
  const [selectedRoleId, setSelectedRoleId] = useState<string>('grc');
  const [activeSubTab, setActiveSubTab] = useState<string>('Roles & Permissions');
  const [createOpen, setCreateOpen] = useState(false);
  const [newRoleName, setNewRoleName] = useState('');
  const [newRoleDesc, setNewRoleDesc] = useState('');

  // Matrix state: roleId -> moduleId -> col -> boolean
  const [matrix, setMatrix] = useState<Record<string, Record<string, Record<string, boolean>>>>(
    () => {
      const base: Record<string, Record<string, Record<string, boolean>>> = {};
      INITIAL_ROLES.forEach((r) => {
        base[r.id] = {};
        MODULE_ROWS.forEach((m) => {
          base[r.id][m.id] = {
            View: true,
            Create: r.id === 'super' || r.id === 'org' || (r.id === 'eng' && m.id === 'apikeys'),
            Edit: r.id === 'super' || r.id === 'org' || (r.id === 'crm' && m.id === 'crm'),
            Delete: r.id === 'super',
            Export: r.id === 'super' || r.id === 'grc' || r.id === 'fin',
            Admin: r.id === 'super',
          };
        });
      });
      return base;
    },
  );

  const selectedRole = roles.find((r) => r.id === selectedRoleId) ?? roles[0];

  const togglePerm = (moduleId: string, col: string) => {
    if (selectedRole.locked) {
      onShowToast('Super Admin system policy is immutable per SOC2 CC6.1', 'warning');
      return;
    }
    setMatrix((prev) => ({
      ...prev,
      [selectedRole.id]: {
        ...prev[selectedRole.id],
        [moduleId]: {
          ...prev[selectedRole.id]?.[moduleId],
          [col]: !prev[selectedRole.id]?.[moduleId]?.[col],
        },
      },
    }));
  };

  const handleCreateRole = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newRoleName.trim()) return;
    const id = `custom_${Date.now()}`;
    const slug = newRoleName.toLowerCase().replace(/[^a-z0-9]+/g, '_');
    const created: RoleDef = {
      id,
      key: `role.custom.${slug}`,
      name: newRoleName.trim(),
      type: 'Custom',
      assigned: 0,
      desc: newRoleDesc.trim() || 'Custom enterprise RBAC policy bundle.',
    };
    setRoles((prev) => [...prev, created]);
    setMatrix((prev) => {
      const mCopy: Record<string, Record<string, boolean>> = {};
      MODULE_ROWS.forEach((m) => {
        mCopy[m.id] = {
          View: true,
          Create: false,
          Edit: false,
          Delete: false,
          Export: false,
          Admin: false,
        };
      });
      return { ...prev, [id]: mCopy };
    });
    setSelectedRoleId(id);
    setCreateOpen(false);
    setNewRoleName('');
    setNewRoleDesc('');
    onShowToast(`Created custom RBAC role "${created.name}"`, 'success');
  };

  return (
    <div className="space-y-space-lg">
      {/* Cluster Sync Strip */}
      <div className="px-4 py-2 rounded-xl bg-surface-container-low border border-surface-container flex flex-wrap items-center justify-between gap-2 text-mono-data text-[11px]">
        <div className="flex items-center gap-2 text-on-surface">
          <span className="w-2 h-2 rounded-full bg-emerald-500" />
          <span>Cluster Sync: Active · Production IAM Vault #US-East-04 v4.18.2</span>
        </div>
        <div className="flex items-center gap-3 text-on-surface-variant">
          <span>Active Tenant: Acme Global Enterprise</span>
          <span className="text-emerald-700 font-semibold">MFA 100% Compliant</span>
        </div>
      </div>

      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-space-md">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-headline-lg text-on-surface font-semibold">
              Roles &amp; Access Governance
            </h1>
            <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 text-micro-badge">
              SOC2 / ISO 27001 READY
            </span>
            <span className="px-2 py-0.5 rounded bg-primary-fixed text-on-primary-fixed font-mono-data text-[11px]">
              RBAC v2.4
            </span>
          </div>
          <p className="text-body-sm text-on-surface-variant mt-1">
            Least-privilege matrix governance, policy simulation, and cryptographic role snapshots.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onShowToast('Exported SOC2 RBAC Entitlement Matrix CSV', 'success')}
            className="h-9 px-3 rounded-xl bg-surface-container-lowest border border-surface-container text-on-surface hover:bg-surface-container-low text-label-sm font-medium flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" /> Audit Export
          </button>
          <button
            type="button"
            onClick={() =>
              onShowToast(
                `Policy simulation passed: 0 privilege escalation vectors on ${selectedRole.name}`,
                'info',
              )
            }
            className="h-9 px-3 rounded-xl bg-surface-container-lowest border border-surface-container text-on-surface hover:bg-surface-container-low text-label-sm font-medium flex items-center gap-1.5 cursor-pointer"
          >
            <Play className="w-3.5 h-3.5 text-primary" /> Simulate Policy
          </button>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="h-9 px-4 rounded-xl bg-primary hover:bg-primary-container text-on-primary text-label-sm font-semibold flex items-center gap-1.5 shadow-xs cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" /> Create Custom Role
          </button>
        </div>
      </div>

      {/* Horizontal Governance Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto border-b border-surface-container pb-1">
        {[
          { label: 'Roles & Permissions', badge: `${roles.length} Active` },
          { label: 'User Assignments', badge: '1,428 Users', jump: 'users' as PageId },
          { label: 'API Keys & Service Accounts', badge: '18 Active', jump: 'api-keys' as PageId },
          { label: 'Authentication & SSO', badge: 'SAML 2.0' },
          { label: 'Security & Session Policies' },
          { label: 'Immutable Audit Trail', jump: 'audit-logs' as PageId },
        ].map((tab) => {
          const active = activeSubTab === tab.label;
          return (
            <button
              key={tab.label}
              type="button"
              onClick={() => {
                if (tab.jump) {
                  onNavigate(tab.jump);
                } else {
                  setActiveSubTab(tab.label);
                }
              }}
              className={`px-3 py-2 text-label-sm font-medium rounded-t-lg border-b-2 whitespace-nowrap flex items-center gap-1.5 cursor-pointer ${
                active
                  ? 'border-primary text-primary bg-surface-container-lowest font-semibold'
                  : 'border-transparent text-on-surface-variant hover:text-on-surface'
              }`}
            >
              <span>{tab.label}</span>
              {tab.badge && (
                <span className="px-1.5 py-0.5 rounded bg-surface-container font-mono-data text-[10px]">
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {activeSubTab === 'Authentication & SSO' || activeSubTab === 'Security & Session Policies' ? (
        <div className="bg-surface-container-lowest rounded-xl p-6 shadow-xs border border-surface-container/70 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-headline-sm font-semibold text-on-surface">{activeSubTab}</h2>
              <p className="text-body-sm text-on-surface-variant">
                Enterprise Identity Provider federation, FIDO2 passkey enforcement, and idle session
                TTLs.
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                onShowToast(`${activeSubTab} saved across all 18 edge clusters`, 'success')
              }
              className="px-4 py-2 rounded-lg bg-primary text-on-primary text-label-sm font-semibold cursor-pointer"
            >
              Save Policy
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              {
                title: 'Okta SAML 2.0 Federation',
                detail: 'ACS: https://sso.nexus.io/saml/acme · Cert valid 312d',
                state: 'Enforced',
              },
              {
                title: 'Hardware Passkey / FIDO2',
                detail: 'Required for Super Admin, Org Admin, and Finance',
                state: '100% Active',
              },
              {
                title: 'Session Idle Timeout',
                detail: '4h absolute max · 30m idle re-auth on PII exports',
                state: 'Strict',
              },
            ].map((card) => (
              <div key={card.title} className="p-4 rounded-xl bg-surface-container-low space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-label-md font-semibold text-on-surface">{card.title}</span>
                  <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 text-micro-badge">
                    {card.state}
                  </span>
                </div>
                <p className="text-body-sm text-on-surface-variant">{card.detail}</p>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <>
          {/* 4 KPIs */}
          <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-space-md">
            {[
              {
                label: 'Total Configured Roles',
                val: `${roles.length} Roles`,
                sub: '4 System Locked · 4 Custom',
              },
              {
                label: 'Assigned Identities',
                val: '1,428 Users',
                sub: '0 Orphaned Service Accounts',
              },
              {
                label: 'Privileged Access Ratio',
                val: '3.2%',
                sub: '46 Elevated Admins (Target <5%)',
              },
              {
                label: 'Policy Drift & Anomalies',
                val: '0 Detected',
                sub: 'Verified vs Terraform State',
              },
            ].map((kpi) => (
              <div
                key={kpi.label}
                className="bg-surface-container-lowest rounded-xl p-space-md shadow-xs border border-surface-container/70"
              >
                <span className="text-label-sm text-on-surface-variant font-medium">
                  {kpi.label}
                </span>
                <div className="text-headline-md font-bold text-on-surface mt-1 tabular-nums">
                  {kpi.val}
                </div>
                <div className="text-body-sm text-on-surface-variant mt-0.5">{kpi.sub}</div>
              </div>
            ))}
          </section>

          {/* 4/8 Split: Role Directory & Permission Matrix */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-space-md items-start">
            {/* Left 4 Cols */}
            <div className="lg:col-span-4 bg-surface-container-lowest rounded-xl shadow-xs border border-surface-container/70 overflow-hidden">
              <div className="px-4 py-3 bg-surface-container-low/60 border-b border-surface-container flex items-center justify-between">
                <span className="text-headline-sm font-semibold text-on-surface">
                  Role Directory
                </span>
                <span className="font-mono-data text-[11px] text-on-surface-variant">
                  {roles.length} Policies
                </span>
              </div>
              <div className="divide-y divide-surface-container-low">
                {roles.map((r) => {
                  const sel = r.id === selectedRole.id;
                  return (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => setSelectedRoleId(r.id)}
                      className={`w-full text-left p-3.5 transition-colors cursor-pointer ${
                        sel ? 'bg-primary-fixed/40' : 'hover:bg-surface-container-low/70'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-label-md font-semibold text-on-surface flex items-center gap-1.5">
                          {r.locked && <Lock className="w-3.5 h-3.5 text-primary" />}
                          {r.name}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded font-micro-badge ${
                            r.type === 'System'
                              ? 'bg-surface-container text-on-surface-variant'
                              : 'bg-primary-fixed text-on-primary-fixed'
                          }`}
                        >
                          {r.type}
                        </span>
                      </div>
                      <div className="flex items-center justify-between mt-1">
                        <span className="font-mono-data text-[11px] text-on-surface-variant truncate">
                          {r.key}
                        </span>
                        <span className="font-mono-data text-[11px] text-on-surface shrink-0">
                          {r.assigned} seats
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Right 8 Cols */}
            <div className="lg:col-span-8 space-y-space-md">
              {/* Role Header Card */}
              <div className="bg-surface-container-lowest rounded-xl p-space-lg shadow-xs border border-surface-container/70">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <ShieldCheck className="w-5 h-5 text-primary" />
                      <h2 className="text-headline-md font-semibold text-on-surface">
                        {selectedRole.name}
                      </h2>
                      <span className="px-2 py-0.5 rounded bg-surface-container font-mono-data text-[11px]">
                        {selectedRole.key}
                      </span>
                    </div>
                    <p className="text-body-sm text-on-surface-variant mt-1">{selectedRole.desc}</p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() =>
                        onShowToast(`Cloned "${selectedRole.name}" into new draft policy`, 'info')
                      }
                      className="h-8 px-3 rounded-lg bg-surface-container hover:bg-surface-container-high text-label-sm font-medium flex items-center gap-1.5 cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" /> Clone Role
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        onShowToast(
                          `Committed RBAC matrix for "${selectedRole.name}" to Vault`,
                          'success',
                        )
                      }
                      className="h-8 px-3.5 rounded-lg bg-primary hover:bg-primary-container text-on-primary text-label-sm font-semibold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Save className="w-3.5 h-3.5" /> Save Changes
                    </button>
                  </div>
                </div>
              </div>

              {/* Granular Module Permissions Matrix */}
              <div className="bg-surface-container-lowest rounded-xl shadow-xs border border-surface-container/70 overflow-hidden">
                <div className="px-4 py-3 bg-surface-container-low/60 border-b border-surface-container flex items-center justify-between">
                  <span className="text-headline-sm font-semibold text-on-surface">
                    Granular Module Permissions Matrix
                  </span>
                  <span className="text-micro-badge text-on-surface-variant">
                    Click cells to toggle scope inheritance
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left">
                    <thead>
                      <tr className="bg-surface-container-low/40 text-label-sm text-on-surface-variant border-b border-surface-container">
                        <th className="py-2.5 px-4">Module / Resource Scope</th>
                        {PERM_COLS.map((c) => (
                          <th key={c} className="py-2.5 px-3 text-center">
                            {c}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-surface-container-low">
                      {MODULE_ROWS.map((mod) => (
                        <tr key={mod.id} className="hover:bg-surface-container-low/50">
                          <td className="py-3 px-4">
                            <div className="text-label-md font-semibold text-on-surface">
                              {mod.label}
                            </div>
                            <div className="text-[11px] text-on-surface-variant">{mod.group}</div>
                          </td>
                          {PERM_COLS.map((col) => {
                            const allowed = Boolean(matrix[selectedRole.id]?.[mod.id]?.[col]);
                            return (
                              <td key={col} className="py-3 px-3 text-center">
                                <button
                                  type="button"
                                  onClick={() => togglePerm(mod.id, col)}
                                  className={`w-7 h-7 rounded-lg inline-flex items-center justify-center transition-colors cursor-pointer ${
                                    allowed
                                      ? 'bg-primary text-on-primary shadow-2xs'
                                      : 'bg-surface-container-low text-on-surface-variant hover:bg-surface-container'
                                  }`}
                                  title={`${mod.label} · ${col}: ${allowed ? 'Allowed' : 'Denied'}`}
                                >
                                  {allowed ? (
                                    <Check className="w-3.5 h-3.5" />
                                  ) : (
                                    <span className="text-xs">—</span>
                                  )}
                                </button>
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      <ModalShell
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create Custom RBAC Role"
        subtitle="Define a least-privilege role bundle scoped across platform modules."
        maxWidth="max-w-md"
      >
        <form onSubmit={handleCreateRole} className="space-y-4">
          <div>
            <label className="text-label-sm font-semibold text-on-surface block mb-1">
              Role Name
            </label>
            <input
              required
              value={newRoleName}
              onChange={(e) => setNewRoleName(e.target.value)}
              placeholder="e.g., Regional Compliance Reviewer"
              className="w-full h-9 px-3 rounded-lg bg-surface-container-low border border-surface-container text-body-sm"
            />
          </div>
          <div>
            <label className="text-label-sm font-semibold text-on-surface block mb-1">
              Description
            </label>
            <textarea
              rows={3}
              value={newRoleDesc}
              onChange={(e) => setNewRoleDesc(e.target.value)}
              placeholder="Purpose and separation-of-duties boundary..."
              className="w-full p-3 rounded-lg bg-surface-container-low border border-surface-container text-body-sm"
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
              Create Policy
            </button>
          </div>
        </form>
      </ModalShell>
    </div>
  );
}
