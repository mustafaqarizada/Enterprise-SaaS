import { NavItem, NotificationItem, TenantContext } from '../types';

export const TENANTS: TenantContext[] = [
  {
    id: 'tenant_acme_902',
    name: 'Acme Global Inc.',
    shortCode: 'AG',
    plan: 'Enterprise Plan',
    cluster: 'Production Cluster (US-East-1)',
    region: 'us-east-1',
    mrr: '$38,500/mo',
    nodes: 16,
    status: 'Active',
  },
  {
    id: 'tenant_cyb_414',
    name: 'Cyberdyne Systems GmbH',
    shortCode: 'CS',
    plan: 'Scale Custom',
    cluster: 'Frankfurt GDPR (EU-Central-1)',
    region: 'eu-central-1',
    mrr: '$24,900/mo',
    nodes: 12,
    status: 'High Quota',
  },
  {
    id: 'tenant_strk_104',
    name: 'Stark Industries LLC',
    shortCode: 'SI',
    plan: 'Enterprise Platinum',
    cluster: 'GovCloud FedRAMP (US-Gov-West)',
    region: 'us-gov-west-1',
    mrr: '$64,200/mo',
    nodes: 32,
    status: 'Active',
  },
  {
    id: 'tenant_wy_003',
    name: 'Weyland-Yutani Corp',
    shortCode: 'WY',
    plan: 'HIPAA & Gov Tier',
    cluster: 'Singapore Edge (AP-Southeast-1)',
    region: 'ap-southeast-1',
    mrr: '$51,000/mo',
    nodes: 24,
    status: 'Active',
  },
];

export const NAV_ITEMS: NavItem[] = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    section: 'Overview & Tenancy',
    keywords: ['executive', 'kpi', 'arr', 'overview'],
  },
  {
    id: 'organizations',
    label: 'Organizations & Tenancy',
    section: 'Overview & Tenancy',
    badge: '48',
    keywords: ['tenants', 'clusters', 'vpc', 'kms'],
  },
  {
    id: 'users',
    label: 'Users & Directory',
    section: 'Workforce & IAM',
    badge: '3.8k',
    keywords: ['scim', 'workforce', 'mfa', 'employees'],
  },
  {
    id: 'roles',
    label: 'Roles & RBAC',
    section: 'Workforce & IAM',
    badge: '8',
    keywords: ['permissions', 'access', 'policy', 'soc2'],
  },
  {
    id: 'crm',
    label: 'CRM & Customers',
    section: 'Operations & Revenue',
    keywords: ['contacts', 'pipeline', 'deals', 'accounts'],
  },
  {
    id: 'projects',
    label: 'Projects & Tasks',
    section: 'Operations & Revenue',
    badge: '142',
    badgeTone: 'primary',
    keywords: ['sprint', 'kanban', 'backlog', 'gantt'],
  },
  {
    id: 'documents',
    label: 'Documents & Assets',
    section: 'Operations & Revenue',
    keywords: ['vault', 'worm', 'sha256', 'msa'],
  },
  {
    id: 'finance',
    label: 'Finance & Invoicing',
    section: 'Operations & Revenue',
    badge: '58',
    badgeTone: 'rose',
    keywords: ['billing', 'invoices', 'ach', 'asc606'],
  },
  {
    id: 'analytics',
    label: 'Analytics & BI',
    section: 'Intelligence & Observability',
    keywords: ['cohorts', 'nrr', 'grr', 'telemetry'],
  },
  {
    id: 'audit-logs',
    label: 'Audit Logs & Ledger',
    section: 'Intelligence & Observability',
    keywords: ['merkle', 'worm', 'forensics', 'compliance'],
  },
  {
    id: 'settings-hub',
    label: 'Settings & Integrations',
    section: 'Developer & Platform Hub',
    badge: '24',
    keywords: ['salesforce', 'netsuite', 'okta', 'sso'],
  },
  {
    id: 'api-keys',
    label: 'API Keys & Accounts',
    section: 'Developer & Platform Hub',
    badge: '2 Alert',
    badgeTone: 'rose',
    keywords: ['15b', 'tokens', 'mtls', 'revoked'],
  },
  {
    id: 'webhooks',
    label: 'Webhooks & Streams',
    section: 'Developer & Platform Hub',
    badge: 'Live',
    badgeTone: 'emerald',
    keywords: ['sse', 'hmac', 'dlq', 'events'],
  },
  {
    id: 'rate-limits',
    label: 'Rate Limits & Quotas',
    section: 'Developer & Platform Hub',
    keywords: ['15e', '429', 'token bucket', 'redis'],
  },
  {
    id: 'design-system',
    label: 'Design System',
    section: 'Developer & Platform Hub',
    badge: 'v1.4',
    keywords: ['tokens', 'typography', 'components', 'apex'],
  },
];

export const INITIAL_NOTIFICATIONS: NotificationItem[] = [
  {
    id: 'notif-1',
    title: '2 Compromised API Credentials Revoked',
    detail: 'DLP-POL-108 auto-purged api-key-analytics-prod-02 across 18 Envoy clusters.',
    time: '4m ago',
    severity: 'critical',
    unread: true,
    targetPage: 'api-keys',
  },
  {
    id: 'notif-2',
    title: '14 DLQ Webhook Events Replayed',
    detail: 'NetSuite ERP batch replay rply_ns_8820491x succeeded (100% 200 OK).',
    time: '12m ago',
    severity: 'success',
    unread: true,
    targetPage: 'webhooks',
  },
  {
    id: 'notif-3',
    title: 'Vanguard Bio Invoice Overdue (14d)',
    detail: 'INV-2024-0984 ($194,000.00) escalated after ACH authorization failure.',
    time: '42m ago',
    severity: 'warning',
    unread: true,
    targetPage: 'finance',
  },
  {
    id: 'notif-4',
    title: 'Cyberdyne Systems Quota at 98%',
    detail: 'EU-Central-1 partition approaching 200M monthly ingestion ceiling.',
    time: '1h ago',
    severity: 'info',
    unread: false,
    targetPage: 'organizations',
  },
];

// Hotlinkable portraits extracted directly from Stitch CRM HTML
export const CRM_PORTRAITS = {
  aris: 'https://lh3.googleusercontent.com/aida-public/AB6AXuAXuAuNkxkhuc6rWDYGX4Zfq0fJj5Hk5BiGZqQtnDBW_FwaI24RmALUdeItc0lZHSMPSEIOBYMpXNMsDdzShkj6O40uJOJihhp4TtPFHPs2a-IHOAa0vkSHnrPHOZHcbj1Pw6uI5TEXfWxj6Q0TtFcY3nbG7QG4qsOCpeKg5ZQ_QPA4IAr5eMCsQW2P4efyAGzIF5PDRQqm3xhQJau8YxLAVGQRjFshmvV9D_h3vA',
  elena:
    'https://lh3.googleusercontent.com/aida-public/AB6AXuA93mM9gH_tL82hE4zN2tP_yO2l6kX-17Q54Y10yH5R36E31J1mI56P76Q53G9R0K5W81U7N1D39Y8N7L4K29S05Q3Z14X0_H2M55Q2T84Y90Z2R5B6N0L1X5K2Q53V2W01T8J96B62N0W34F43P24H43R22Y10L29J29E73A32C28S54J77Q82I43K57F23K86W77M83A04Y37V66H04P55G90J84E73Q21K29G45M91E43',
  marcus:
    'https://lh3.googleusercontent.com/aida-public/AB6AXuBvA0wU4u39L7E22J9M9K3W8U37H0Y5C2P6X22Y9T6B6L7F5A6K4Q81Z20E6M4J2C2R0E33J0W71C3B0U90P9F2P57U4M1K76F5Q95U22K7X0T44L7H79A5Q0S48N1M92G6K4X3P3M60A4L0K28N70S1P1K7X2Y0V21D5N5F9E0B7S80Y3E80W9V9P54S3T28D5C3M2Q8H7Y59Z2B4U30N99L1U69R0D60F3T3W48R8T6S1V',
  priya:
    'https://lh3.googleusercontent.com/aida-public/AB6AXuDR5j06T8H5Y7G1K29M7A1E6S9U6K6Z5C0B8L2K0X4F3S29K1N1C09E2D24L8T7V9R6L2W2S6L7Z5H0W3P08A6C0P5R01H6L1X2P3R1S9U5J12V1R1G5N1Z8X1Y8E3D91E2A7T4K4J6F5I8R3G1Q1T5L4J7Y8P5R4P6C2X7F3N3A1C9U1E9B4V3P2A7Q0C1E2K0A1B9M9K8U7Y5T3P1E8B7L0X8W4Z9U5R1K4X1L9T3Z2N0B',
};
