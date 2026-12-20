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
      'finance:read',
      'projects:write',
      'crm:write',
    ],
  },
  {
    name: 'Auditor',
    description: 'Read-only access to security and compliance data.',
    permissions: ['users:read', 'roles:read', 'audit:read', 'finance:read'],
  },
  {
    name: 'Member',
    description: 'Standard workspace access.',
    permissions: ['users:read', 'projects:write', 'crm:write'],
  },
] as const;

export function hasPermission(granted: readonly string[], required: string): boolean {
  return granted.includes('*') || granted.includes(required);
}

/** True when someone holding `actor` may hand out or manage a role holding `target` (never more than they have). */
export function canGrant(actor: readonly string[], target: readonly string[]): boolean {
  return target.every((p) => hasPermission(actor, p));
}
