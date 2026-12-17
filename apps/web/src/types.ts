export type PageId =
  | 'dashboard'
  | 'organizations'
  | 'users'
  | 'roles'
  | 'crm'
  | 'projects'
  | 'documents'
  | 'finance'
  | 'analytics'
  | 'audit-logs'
  | 'settings-hub'
  | 'api-keys'
  | 'webhooks'
  | 'rate-limits'
  | 'design-system';

export interface TenantContext {
  id: string;
  name: string;
  shortCode: string;
  plan: string;
  cluster: string;
  region: string;
  mrr: string;
  nodes: number;
  status: 'Active' | 'High Quota' | 'Maintenance' | 'Provisioning';
}

export interface NavItem {
  id: PageId;
  label: string;
  section: string;
  badge?: string;
  badgeTone?: 'primary' | 'rose' | 'emerald' | 'amber' | 'neutral';
  keywords?: string[];
}

export interface NotificationItem {
  id: string;
  title: string;
  detail: string;
  time: string;
  severity: 'critical' | 'warning' | 'success' | 'info';
  unread: boolean;
  targetPage: PageId;
}

export type ToastType = 'success' | 'info' | 'warning' | 'error';

export interface ToastMessage {
  id: number;
  message: string;
  type: ToastType;
}
