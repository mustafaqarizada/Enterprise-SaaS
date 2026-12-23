import type { PageId } from '../types';

/** Single source of truth for page URLs. Every PageId has exactly one path. */
export const PAGE_PATHS: Record<PageId, string> = {
  dashboard: '/',
  organizations: '/organizations',
  users: '/users',
  roles: '/roles',
  crm: '/crm',
  projects: '/projects',
  documents: '/documents',
  finance: '/finance',
  analytics: '/analytics',
  'audit-logs': '/audit-logs',
  'settings-hub': '/settings',
  'api-keys': '/developer/api-keys',
  webhooks: '/developer/webhooks',
  'rate-limits': '/developer/rate-limits',
  'design-system': '/developer/design-system',
};

/** Read permission a page needs. Pages not listed are open to every member. UI hint only: the API enforces it. */
export const PAGE_PERMISSIONS: Partial<Record<PageId, string>> = {
  users: 'users:read',
  roles: 'roles:read',
  crm: 'crm:read',
  projects: 'projects:read',
  documents: 'documents:read',
  finance: 'finance:read',
  'audit-logs': 'audit:read',
};

const PATH_TO_PAGE = new Map<string, PageId>(
  (Object.entries(PAGE_PATHS) as [PageId, string][]).map(([page, path]) => [path, page]),
);

/** Returns the page for a URL pathname, or undefined for unknown URLs (404). */
export function pageFromPath(pathname: string): PageId | undefined {
  const normalized = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  return PATH_TO_PAGE.get(normalized);
}
