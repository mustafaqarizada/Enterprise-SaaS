import React, { useMemo, useState } from 'react';
import {
  Building2,
  Download,
  Plus,
  Search,
  RotateCcw,
  Lock,
  Copy,
  KeyRound,
  ShieldCheck,
  Sliders,
  CheckCircle2,
  AlertTriangle,
  Wrench,
} from 'lucide-react';
import { ToastType } from '../types';
import { ModalShell } from '../components/ui/SharedPrimitives';

interface OrgPartition {
  id: string;
  code: string;
  name: string;
  cloud: 'AWS' | 'Azure' | 'GCP';
  region: string;
  tier: 'Dedicated VPC' | 'Scale Custom' | 'HIPAA & Gov' | 'Enterprise SaaS';
  compliance: string[];
  quotaPct: number;
  nodes: string;
  vip: string;
  dbUri: string;
  kmsArn: string;
  qldbHash: string;
  qldbBlock: string;
  billingName: string;
  billingEmail: string;
  mrr: string;
  status: 'Active Isolation' | 'High Quota' | 'Maintenance' | 'Provisioning';
  deploymentModel: string;
}

const INITIAL_ORGS: OrgPartition[] = [
  {
    id: 'tenant_acme_9024f-us',
    code: 'A',
    name: 'Acme Global Corp',
    cloud: 'AWS',
    region: 'us-east-1',
    tier: 'Dedicated VPC',
    compliance: ['SOC2', 'HIPAA', 'ISO27001'],
    quotaPct: 68,
    nodes: '16 x m6i.4xlarge',
    vip: '198.51.100.44',
    dbUri: 'postgres://acme_admin:••••••••@vpc-902-aurora.us-east-1.nexus.internal:5432/acme_prod',
    kmsArn: 'arn:aws:kms:us-east-1:842991024501:key/7c9b2014-990a-42',
    qldbHash: '0x8f99e32a4bf781c0029b4e10ad35e7264a938c83e1c6b8401',
    qldbBlock: '#1,492,084',
    billingName: 'Jonathan Drake',
    billingEmail: 'j.drake@acmeglobal.com',
    mrr: '$38,500/mo',
    status: 'Active Isolation',
    deploymentModel: 'Single-Tenant VPC',
  },
  {
    id: 'tenant_cyb_4149a-eu',
    code: 'C',
    name: 'Cyberdyne Systems GmbH',
    cloud: 'GCP',
    region: 'eu-central-1',
    tier: 'Scale Custom',
    compliance: ['GDPR', 'ISO27001'],
    quotaPct: 98,
    nodes: '12 x c3-standard-16',
    vip: '203.0.113.88',
    dbUri: 'postgres://cyb_eu:••••••••@fra-cloudsql-414.eu-central-1.nexus.internal:5432/cyb_gdpr',
    kmsArn: 'projects/nexus-eu/locations/europe-west3/keyRings/cyb/cryptoKeys/hsm-01',
    qldbHash: '0x3c11d902b8fe410a912cc40811e9a4f382d10a7719f2e110',
    qldbBlock: '#1,492,061',
    billingName: 'Klaus Weber',
    billingEmail: 'k.weber@cyberdyne.de',
    mrr: '$24,900/mo',
    status: 'High Quota',
    deploymentModel: 'Dedicated GKE Mesh',
  },
  {
    id: 'tenant_ocp_8812d-us',
    code: 'O',
    name: 'Omni Consumer Products',
    cloud: 'Azure',
    region: 'us-west-2',
    tier: 'Enterprise SaaS',
    compliance: ['SOC2', 'CCPA'],
    quotaPct: 52,
    nodes: '8 x Standard_D8s_v5',
    vip: '192.0.2.114',
    dbUri: 'postgres://ocp_root:••••••••@az-west-881.us-west-2.nexus.internal:5432/ocp_core',
    kmsArn: 'https://ocp-vault.vault.azure.net/keys/nexus-byok-2025/94a21c',
    qldbHash: '0x6a44e8819b02c7d145aa8201fc33e90122b81f49003c12b4',
    qldbBlock: '#1,491,990',
    billingName: 'Richard Jones',
    billingEmail: 'r.jones@ocp-corp.io',
    mrr: '$19,200/mo',
    status: 'Maintenance',
    deploymentModel: 'Isolated Namespace',
  },
  {
    id: 'tenant_strk_1044b-gov',
    code: 'S',
    name: 'Stark Industries LLC',
    cloud: 'AWS',
    region: 'us-gov-west-1',
    tier: 'HIPAA & Gov',
    compliance: ['FedRAMP High', 'SOC2', 'ITAR'],
    quotaPct: 44,
    nodes: '32 x r6i.8xlarge',
    vip: '198.51.100.201',
    dbUri:
      'postgres://stark_gov:••••••••@govcloud-104.us-gov-west-1.nexus.internal:5432/stark_classified',
    kmsArn: 'arn:aws-us-gov:kms:us-gov-west-1:019283746510:key/f019a8b2-1194',
    qldbHash: '0x99d108f3c4a2187b9e0135f8a224d99b18f3e420129c8a01',
    qldbBlock: '#1,492,082',
    billingName: 'Pepper Potts',
    billingEmail: 'finance@starkindustries.com',
    mrr: '$64,200/mo',
    status: 'Active Isolation',
    deploymentModel: 'GovCloud Air-Gapped VPC',
  },
  {
    id: 'tenant_wy_0031x-ap',
    code: 'W',
    name: 'Weyland-Yutani Corp',
    cloud: 'AWS',
    region: 'ap-southeast-1',
    tier: 'Dedicated VPC',
    compliance: ['SOC2', 'ISO27001'],
    quotaPct: 81,
    nodes: '24 x m6i.4xlarge',
    vip: '203.0.113.19',
    dbUri: 'postgres://wy_apac:••••••••@sgp-aurora-003.ap-southeast-1.nexus.internal:5432/wy_prod',
    kmsArn: 'arn:aws:kms:ap-southeast-1:771209341200:key/118a49c0-33b2',
    qldbHash: '0x4b99c201f8a129e0411b8f09c33d120a8941e77c220b9f11',
    qldbBlock: '#1,492,077',
    billingName: 'Meredith Vickers',
    billingEmail: 'm.vickers@weyland-yutani.co',
    mrr: '$51,000/mo',
    status: 'Active Isolation',
    deploymentModel: 'Single-Tenant VPC',
  },
  {
    id: 'tenant_md_6198c-us',
    code: 'M',
    name: 'Massive Dynamic Inc',
    cloud: 'GCP',
    region: 'us-east-4',
    tier: 'Scale Custom',
    compliance: ['SOC2', 'HIPAA'],
    quotaPct: 82,
    nodes: '14 x n2-highmem-16',
    vip: '198.51.100.112',
    dbUri: 'postgres://md_admin:••••••••@iad-pg-619.us-east-4.nexus.internal:5432/md_staging',
    kmsArn: 'projects/nexus-us/locations/us-east4/keyRings/massive/cryptoKeys/hsm-v2',
    qldbHash: '0x2d81f009e12b7c3910a448f92e108b22c4a918f0211d3a99',
    qldbBlock: '#1,492,085',
    billingName: 'Nina Sharp',
    billingEmail: 'n.sharp@massivedynamic.com',
    mrr: '$31,800/mo',
    status: 'Provisioning',
    deploymentModel: 'Terraform Canary (82%)',
  },
];

export function OrganizationsPage({
  onShowToast,
}: {
  onShowToast: (msg: string, type?: ToastType) => void;
}) {
  const [orgs, setOrgs] = useState<OrgPartition[]>(INITIAL_ORGS);
  const [selectedId, setSelectedId] = useState<string>(INITIAL_ORGS[0].id);
  const [search, setSearch] = useState('');
  const [cloudFilter, setCloudFilter] = useState('All');
  const [tierFilter, setTierFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [provisionOpen, setProvisionOpen] = useState(false);
  const [newOrgName, setNewOrgName] = useState('');
  const [newOrgCloud, setNewOrgCloud] = useState<'AWS' | 'Azure' | 'GCP'>('AWS');
  const [newOrgRegion, setNewOrgRegion] = useState('us-east-1');

  const filteredOrgs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orgs.filter((o) => {
      if (cloudFilter !== 'All' && o.cloud !== cloudFilter) return false;
      if (tierFilter !== 'All' && o.tier !== tierFilter) return false;
      if (statusFilter !== 'All' && o.status !== statusFilter) return false;
      if (
        q &&
        !o.name.toLowerCase().includes(q) &&
        !o.id.toLowerCase().includes(q) &&
        !o.region.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [orgs, search, cloudFilter, tierFilter, statusFilter]);

  const selectedOrg = orgs.find((o) => o.id === selectedId) ?? filteredOrgs[0] ?? orgs[0];

  const handleCopy = (label: string, val: string) => {
    navigator.clipboard?.writeText(val).catch(() => {});
    onShowToast(`${label} copied to clipboard`, 'success');
  };

  const handleProvision = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newOrgName.trim()) return;
    const slug =
      newOrgName
        .toLowerCase()
        .replace(/[^a-z0-9]/g, '')
        .slice(0, 6) || 'org';
    const created: OrgPartition = {
      id: `tenant_${slug}_${Math.floor(100 + Math.random() * 899)}`,
      code: newOrgName.trim()[0].toUpperCase(),
      name: newOrgName.trim(),
      cloud: newOrgCloud,
      region: newOrgRegion,
      tier: 'Dedicated VPC',
      compliance: ['SOC2', 'ISO27001'],
      quotaPct: 12,
      nodes: '8 x m6i.2xlarge',
      vip: '198.51.100.77',
      dbUri: `postgres://${slug}_admin:••••••••@${newOrgRegion}.nexus.internal:5432/${slug}_prod`,
      kmsArn: `arn:aws:kms:${newOrgRegion}:842991024501:key/${slug}-2025`,
      qldbHash: '0x71c9e44201ab8890f32e99c100a448e910b72d0194e1a881',
      qldbBlock: '#1,492,090',
      billingName: 'Enterprise Admin',
      billingEmail: `billing@${slug}.com`,
      mrr: '$24,000/mo',
      status: 'Provisioning',
      deploymentModel: 'Single-Tenant VPC',
    };
    setOrgs((prev) => [created, ...prev]);
    setSelectedId(created.id);
    setProvisionOpen(false);
    setNewOrgName('');
    onShowToast(`Provisioning isolated VPC partition for ${created.name}`, 'success');
  };

  const statusBadge = (status: OrgPartition['status']) => {
    switch (status) {
      case 'Active Isolation':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-800 text-micro-badge">
            <CheckCircle2 className="w-3 h-3 text-emerald-600" /> Active Isolation
          </span>
        );
      case 'High Quota':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 text-micro-badge">
            <AlertTriangle className="w-3 h-3 text-amber-600" /> 98% Quota
          </span>
        );
      case 'Maintenance':
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-surface-container text-on-surface-variant text-micro-badge">
            <Wrench className="w-3 h-3" /> Maintenance
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-primary-fixed text-on-primary-fixed text-micro-badge">
            Provisioning (82%)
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
              Organizations &amp; Tenancy Hub
            </h1>
            <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-800 text-micro-badge">
              Multi-Region Active
            </span>
            <span className="font-mono-data text-[11px] text-on-surface-variant">
              Cluster Fleet Sync: 3s ago (us-east-1a)
            </span>
          </div>
          <p className="text-body-sm text-on-surface-variant mt-1">
            Isolated tenant VPCs, hardware BYOK KMS keys, data residency governance, and quota
            enforcement.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() =>
              onShowToast('Exported Tenant Fleet Ledger CSV (48 organizations)', 'success')
            }
            className="h-9 px-3.5 rounded-xl bg-surface-container-lowest border border-surface-container text-on-surface hover:bg-surface-container-low text-label-sm font-medium flex items-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export Ledger (CSV)</span>
          </button>
          <button
            type="button"
            onClick={() => setProvisionOpen(true)}
            className="h-9 px-4 rounded-xl bg-primary hover:bg-primary-container text-on-primary text-label-sm font-semibold flex items-center gap-1.5 shadow-xs cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Provision New Tenant</span>
          </button>
        </div>
      </div>

      {/* 4 KPI Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-space-md">
        {[
          {
            label: 'Active Multi-Tenants',
            val: `${orgs.length + 42} orgs`,
            sub: '+12% YoY · 3 provisioning',
            badge: 'Healthy',
          },
          {
            label: 'Global Provisioned Workloads',
            val: '1,420 nodes',
            sub: 'AWS · AZURE · GCP · 99.995% SLA',
            badge: 'Multi-Cloud',
          },
          {
            label: 'Data Residency Coverage',
            val: '14 Jurisdictions',
            sub: 'FedRAMP High · GDPR · HIPAA · CCPA',
            badge: 'Zero Drift',
          },
          {
            label: 'Aggregate MRR / Fleet Revenue',
            val: '$842,500 /mo',
            sub: '$10.1M Annualized Run-Rate',
            badge: '+18.4%',
          },
        ].map((kpi) => (
          <div
            key={kpi.label}
            className="bg-surface-container-lowest rounded-xl p-space-md shadow-xs border border-surface-container/70"
          >
            <div className="flex items-center justify-between">
              <span className="text-label-sm text-on-surface-variant font-medium">{kpi.label}</span>
              <span className="px-2 py-0.5 rounded-full bg-surface-container text-primary text-micro-badge">
                {kpi.badge}
              </span>
            </div>
            <div className="text-headline-md font-bold text-on-surface mt-1 tabular-nums">
              {kpi.val}
            </div>
            <div className="text-body-sm text-on-surface-variant mt-0.5">{kpi.sub}</div>
          </div>
        ))}
      </section>

      {/* Filter Bar */}
      <div className="bg-surface-container-lowest rounded-xl p-3 shadow-xs border border-surface-container/70 flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-on-surface-variant absolute left-3 top-2.5" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Filter by organization name, tenant ID, or region..."
            className="w-full h-9 pl-9 pr-3 rounded-lg bg-surface-container-low text-body-sm focus:outline-none focus:ring-2 focus:ring-primary/20"
          />
        </div>
        <select
          value={cloudFilter}
          onChange={(e) => setCloudFilter(e.target.value)}
          className="h-9 px-3 rounded-lg bg-surface-container-low text-label-sm text-on-surface cursor-pointer"
        >
          <option value="All">Cloud: All</option>
          <option value="AWS">AWS</option>
          <option value="Azure">Azure</option>
          <option value="GCP">GCP</option>
        </select>
        <select
          value={tierFilter}
          onChange={(e) => setTierFilter(e.target.value)}
          className="h-9 px-3 rounded-lg bg-surface-container-low text-label-sm text-on-surface cursor-pointer"
        >
          <option value="All">Tier: All</option>
          <option value="Dedicated VPC">Dedicated VPC</option>
          <option value="Scale Custom">Scale Custom</option>
          <option value="HIPAA & Gov">HIPAA &amp; Gov</option>
          <option value="Enterprise SaaS">Enterprise SaaS</option>
        </select>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-9 px-3 rounded-lg bg-surface-container-low text-label-sm text-on-surface cursor-pointer"
        >
          <option value="All">Status: All</option>
          <option value="Active Isolation">Active Isolation</option>
          <option value="High Quota">High Quota</option>
          <option value="Maintenance">Maintenance</option>
          <option value="Provisioning">Provisioning</option>
        </select>
        <button
          type="button"
          onClick={() => {
            setSearch('');
            setCloudFilter('All');
            setTierFilter('All');
            setStatusFilter('All');
          }}
          className="h-9 px-3 rounded-lg bg-surface-container-low hover:bg-surface-container text-label-sm text-on-surface-variant flex items-center gap-1 cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" /> Reset
        </button>
      </div>

      {/* 8/4 Split: Fleet Table + Deep Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-space-md items-start">
        <div className="xl:col-span-8 bg-surface-container-lowest rounded-xl shadow-xs border border-surface-container/70 overflow-hidden">
          <div className="px-4 py-3 bg-surface-container-low/60 border-b border-surface-container flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Building2 className="w-4 h-4 text-primary" />
              <span className="text-headline-sm font-semibold text-on-surface">
                Active Fleet Partitions
              </span>
            </div>
            <span className="font-mono-data text-on-surface-variant">
              Showing {filteredOrgs.length} of {orgs.length} partitions
            </span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left">
              <thead>
                <tr className="bg-surface-container-low/40 text-label-sm text-on-surface-variant border-b border-surface-container">
                  <th className="py-2.5 px-4">Organization</th>
                  <th className="py-2.5 px-3">Cloud / Region</th>
                  <th className="py-2.5 px-3">Plan Tier</th>
                  <th className="py-2.5 px-3">Quota</th>
                  <th className="py-2.5 px-3 text-right">MRR</th>
                  <th className="py-2.5 px-4 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-container-low">
                {filteredOrgs.map((org) => {
                  const isSel = org.id === selectedOrg.id;
                  return (
                    <tr
                      key={org.id}
                      onClick={() => setSelectedId(org.id)}
                      className={`transition-colors cursor-pointer ${
                        isSel ? 'bg-primary-fixed/35' : 'hover:bg-surface-container-low/70'
                      }`}
                    >
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2.5">
                          <div className="w-8 h-8 rounded-lg bg-primary text-on-primary flex items-center justify-center font-bold text-xs shrink-0">
                            {org.code}
                          </div>
                          <div className="min-w-0">
                            <div className="text-label-md font-semibold text-on-surface truncate">
                              {org.name}
                            </div>
                            <div className="font-mono-data text-[11px] text-on-surface-variant">
                              {org.id}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="text-label-sm font-semibold text-on-surface">
                          {org.cloud}
                        </div>
                        <div className="font-mono-data text-[11px] text-on-surface-variant">
                          {org.region}
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <span className="px-2 py-0.5 rounded bg-surface-container text-on-surface text-micro-badge">
                          {org.tier}
                        </span>
                      </td>
                      <td className="py-3 px-3">
                        <div className="w-20">
                          <div className="font-mono-data text-[11px] mb-1">{org.quotaPct}%</div>
                          <div className="w-full h-1.5 bg-surface-container rounded-full overflow-hidden">
                            <div
                              className={`h-full rounded-full ${
                                org.quotaPct >= 90 ? 'bg-amber-500' : 'bg-primary'
                              }`}
                              style={{ width: `${org.quotaPct}%` }}
                            />
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-3 text-right font-mono-data font-semibold text-on-surface">
                        {org.mrr}
                      </td>
                      <td className="py-3 px-4 text-right">{statusBadge(org.status)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right 4 Cols: Tenant Deep-Inspector Drawer */}
        <div className="xl:col-span-4 bg-surface-container-lowest rounded-xl shadow-xs border border-surface-container/70 overflow-hidden sticky top-20">
          <div className="p-4 bg-surface-container-low flex items-center justify-between border-b border-surface-container">
            <div className="flex items-center gap-2">
              <Sliders className="w-4 h-4 text-primary" />
              <span className="text-headline-sm font-semibold text-on-surface">
                Tenant Deep-Inspector
              </span>
            </div>
            {statusBadge(selectedOrg.status)}
          </div>

          <div className="p-4 border-b border-surface-container-low">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-xl bg-primary text-on-primary text-headline-md font-bold flex items-center justify-center shadow-sm shrink-0">
                {selectedOrg.code}
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <h2 className="text-headline-sm font-semibold text-on-surface truncate">
                    {selectedOrg.name}
                  </h2>
                  <Lock className="w-3.5 h-3.5 text-primary shrink-0" />
                </div>
                <p className="font-mono-data text-[11px] text-on-surface-variant truncate">
                  ID: {selectedOrg.id}
                </p>
              </div>
            </div>

            <div className="mt-3 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() =>
                  onShowToast(`Triggered SCIM/OIDC IAM sync for ${selectedOrg.name}`, 'info')
                }
                className="py-1.5 px-2.5 rounded-lg bg-surface-container hover:bg-surface-container-high text-on-surface text-label-sm font-medium cursor-pointer"
              >
                Configure IAM Sync
              </button>
              <button
                type="button"
                onClick={() =>
                  onShowToast(`Rotated Hardware HSM Master Key for ${selectedOrg.name}`, 'success')
                }
                className="py-1.5 px-2.5 rounded-lg bg-surface-container hover:bg-surface-container-high text-on-surface text-label-sm font-medium flex items-center justify-center gap-1 cursor-pointer"
              >
                <KeyRound className="w-3.5 h-3.5" /> Rotate Master Key
              </button>
            </div>
          </div>

          <div className="p-4 space-y-4">
            {/* Partition Specification */}
            <div>
              <span className="text-label-sm uppercase tracking-wider text-on-surface-variant font-semibold">
                Partition Specification
              </span>
              <div className="mt-1.5 grid grid-cols-2 gap-2">
                <div className="p-2.5 rounded-lg bg-surface-container-low">
                  <span className="text-micro-badge text-on-surface-variant block">
                    Deployment Model
                  </span>
                  <span className="text-label-md font-medium text-on-surface">
                    {selectedOrg.deploymentModel}
                  </span>
                </div>
                <div className="p-2.5 rounded-lg bg-surface-container-low">
                  <span className="text-micro-badge text-on-surface-variant block">
                    Network Isolation
                  </span>
                  <span className="text-label-md font-medium text-on-surface">
                    Calico Policy Engine
                  </span>
                </div>
                <div className="p-2.5 rounded-lg bg-surface-container-low">
                  <span className="text-micro-badge text-on-surface-variant block">
                    Assigned Nodes
                  </span>
                  <span className="text-label-md font-medium text-on-surface">
                    {selectedOrg.nodes}
                  </span>
                </div>
                <div className="p-2.5 rounded-lg bg-surface-container-low">
                  <span className="text-micro-badge text-on-surface-variant block">
                    Global Ingress VIP
                  </span>
                  <span className="font-mono-data font-medium text-on-surface">
                    {selectedOrg.vip}
                  </span>
                </div>
              </div>
            </div>

            {/* DB Connection */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <span className="text-label-sm uppercase tracking-wider text-on-surface-variant font-semibold">
                  Dedicated Database Partition
                </span>
                <span className="px-1.5 py-0.5 rounded bg-surface-container font-mono-data text-[10px]">
                  PostgreSQL 16.2
                </span>
              </div>
              <div className="p-2 rounded-lg bg-surface-container-low font-mono-data flex items-center justify-between gap-2">
                <span className="truncate text-on-surface">{selectedOrg.dbUri}</span>
                <button
                  type="button"
                  onClick={() => handleCopy('Database URI', selectedOrg.dbUri)}
                  className="p-1 rounded hover:bg-surface-container text-on-surface-variant shrink-0 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* KMS ARN */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <span className="text-label-sm uppercase tracking-wider text-on-surface-variant font-semibold">
                  BYOK KMS Key ARN (HSM)
                </span>
                <ShieldCheck className="w-4 h-4 text-primary" />
              </div>
              <div className="p-2 rounded-lg bg-surface-container-low font-mono-data flex items-center justify-between gap-2">
                <span className="truncate text-on-surface">{selectedOrg.kmsArn}</span>
                <button
                  type="button"
                  onClick={() => handleCopy('KMS Key ARN', selectedOrg.kmsArn)}
                  className="p-1 rounded hover:bg-surface-container text-on-surface-variant shrink-0 cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                </button>
              </div>
              <p className="text-[11px] text-on-surface-variant mt-1">
                Automatic 90-day hardware rotation enabled · Next: Nov 28, 2025
              </p>
            </div>

            {/* QLDB Anchor */}
            <div className="p-3 rounded-lg bg-surface-container-low space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-body-sm text-on-surface font-medium">
                  Root Ledger Anchor Hash
                </span>
                <span className="font-mono-data text-primary font-semibold">Verified</span>
              </div>
              <div className="font-mono-data text-[11px] text-on-surface-variant truncate">
                {selectedOrg.qldbHash}
              </div>
              <div className="text-[11px] text-primary font-medium pt-0.5">
                Anchored to QLDB Compliance Block {selectedOrg.qldbBlock}
              </div>
            </div>

            {/* Billing Contact */}
            <div className="p-3 rounded-lg bg-surface-container-low flex items-center justify-between">
              <div className="min-w-0">
                <p className="text-label-md font-semibold text-on-surface truncate">
                  {selectedOrg.billingName}
                </p>
                <p className="text-[11px] text-on-surface-variant truncate">
                  {selectedOrg.billingEmail}
                </p>
              </div>
              <div className="text-right shrink-0">
                <span className="font-mono-data font-bold text-on-surface">{selectedOrg.mrr}</span>
                <p className="text-[11px] text-on-surface-variant">Direct Invoiced</p>
              </div>
            </div>

            {/* Guard Controls */}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  setOrgs((prev) =>
                    prev.map((o) =>
                      o.id === selectedOrg.id
                        ? {
                            ...o,
                            status: o.status === 'Maintenance' ? 'Active Isolation' : 'Maintenance',
                          }
                        : o,
                    ),
                  );
                  onShowToast(`Toggled partition throttle mode for ${selectedOrg.name}`, 'warning');
                }}
                className="flex-1 py-2 px-3 rounded-lg bg-error-container text-on-error-container hover:opacity-90 text-label-sm font-semibold cursor-pointer"
              >
                {selectedOrg.status === 'Maintenance' ? 'Resume Cluster' : 'Throttle / Suspend'}
              </button>
              <button
                type="button"
                onClick={() =>
                  onShowToast(`Connected to ${selectedOrg.name} dedicated control plane`, 'info')
                }
                className="flex-1 py-2 px-3 rounded-lg bg-primary hover:bg-primary-container text-on-primary text-label-sm font-semibold cursor-pointer"
              >
                Open Full Console
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Provision Tenant Modal */}
      <ModalShell
        open={provisionOpen}
        onClose={() => setProvisionOpen(false)}
        title="Provision Dedicated Tenant Partition"
        subtitle="Deploy isolated VPC networking, PostgreSQL 16 shard, and HSM BYOK key material."
        maxWidth="max-w-lg"
      >
        <form onSubmit={handleProvision} className="space-y-4">
          <div>
            <label className="text-label-sm font-semibold text-on-surface block mb-1">
              Organization Name
            </label>
            <input
              required
              value={newOrgName}
              onChange={(e) => setNewOrgName(e.target.value)}
              placeholder="e.g., Tyrell Bio-Engineering Corp"
              className="w-full h-9 px-3 rounded-lg bg-surface-container-low border border-surface-container text-body-sm focus:outline-none focus:ring-2 focus:ring-primary/25"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-label-sm font-semibold text-on-surface block mb-1">
                Cloud Provider
              </label>
              <select
                value={newOrgCloud}
                onChange={(e) => setNewOrgCloud(e.target.value as 'AWS' | 'Azure' | 'GCP')}
                className="w-full h-9 px-3 rounded-lg bg-surface-container-low border border-surface-container text-body-sm"
              >
                <option value="AWS">AWS Single-Tenant</option>
                <option value="GCP">GCP Anthos Mesh</option>
                <option value="Azure">Azure Confidential</option>
              </select>
            </div>
            <div>
              <label className="text-label-sm font-semibold text-on-surface block mb-1">
                Residency Region
              </label>
              <select
                value={newOrgRegion}
                onChange={(e) => setNewOrgRegion(e.target.value)}
                className="w-full h-9 px-3 rounded-lg bg-surface-container-low border border-surface-container text-body-sm"
              >
                <option value="us-east-1">us-east-1 (N. Virginia)</option>
                <option value="eu-central-1">eu-central-1 (Frankfurt)</option>
                <option value="ap-southeast-1">ap-southeast-1 (Singapore)</option>
                <option value="us-gov-west-1">us-gov-west-1 (FedRAMP)</option>
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setProvisionOpen(false)}
              className="px-4 py-2 rounded-lg bg-surface-container text-on-surface text-label-sm cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg bg-primary text-on-primary text-label-sm font-semibold cursor-pointer"
            >
              Launch VPC Partition
            </button>
          </div>
        </form>
      </ModalShell>
    </div>
  );
}
