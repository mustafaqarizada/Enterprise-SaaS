/** Permission strings are "resource:action". "*" grants everything. */
export const DEFAULT_ROLES = [
  { name: 'Owner', description: 'Full control of the organization.', permissions: ['*'] },
  {
    name: 'Admin',
    description: 'Manages people, roles and integrations.',
    permissions: [
      'users:read',
      'users:write',
      'roles:read',
      'roles:write',
      'audit:read',
      'settings:write',
      // An Admin must be able to manage everyone below them, so they hold everything Auditors
      // and Members hold (you can only grant access you have yourself).
      'finance:write',
      'projects:write',
      'crm:write',
      'documents:write',
    ],
  },
  {
    name: 'Auditor',
    description: 'Read-only access to security and compliance data.',
    permissions: [
      'users:read',
      'roles:read',
      'audit:read',
      'finance:read',
      'crm:read',
      'projects:read',
      'documents:read',
    ],
  },
  {
    name: 'Member',
    description: 'Standard workspace access.',
    permissions: ['users:read', 'projects:write', 'crm:write', 'documents:write'],
  },
] as const;

/** "x:write" also lets you read x, so roles that can edit never need a separate read grant. */
export function hasPermission(granted: readonly string[], required: string): boolean {
  if (granted.includes('*') || granted.includes(required)) return true;
  return required.endsWith(':read') && granted.includes(`${required.slice(0, -5)}:write`);
}

/** True when someone holding `actor` may hand out or manage a role holding `target` (never more than they have). */
export function canGrant(actor: readonly string[], target: readonly string[]): boolean {
  return target.every((p) => hasPermission(actor, p));
}

/** Every permission the API understands. Custom roles may only use these. */
export const PERMISSION_CATALOG = [
  { key: 'users:read', group: 'Users', label: 'View users' },
  { key: 'users:write', group: 'Users', label: 'Invite, change and remove users' },
  { key: 'roles:read', group: 'Roles', label: 'View roles' },
  { key: 'roles:write', group: 'Roles', label: 'Create, edit and delete roles' },
  { key: 'audit:read', group: 'Audit', label: 'View the audit log' },
  { key: 'settings:write', group: 'Settings', label: 'Change organization settings' },
  { key: 'finance:read', group: 'Finance', label: 'View invoices, expenses and totals' },
  { key: 'finance:write', group: 'Finance', label: 'Create and edit invoices and expenses' },
  { key: 'projects:read', group: 'Projects', label: 'View projects and tasks' },
  { key: 'projects:write', group: 'Projects', label: 'Create and edit projects' },
  { key: 'documents:read', group: 'Documents', label: 'View documents' },
  { key: 'documents:write', group: 'Documents', label: 'Create and edit documents' },
  { key: 'crm:read', group: 'CRM', label: 'View CRM records' },
  { key: 'crm:write', group: 'CRM', label: 'Create and edit CRM records' },
] as const;

export const PERMISSION_KEYS: readonly string[] = PERMISSION_CATALOG.map((p) => p.key);
