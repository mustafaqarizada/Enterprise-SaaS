import type { AuthTenant } from '@nexus/shared';
import type { TenantContext } from '../types';

/**
 * Adapts a real organization to the shape the existing UI components use. Billing and cluster
 * figures are not backed by the API yet (they arrive with the billing module), so they are neutral.
 */
export function toTenantContext(t: AuthTenant): TenantContext {
  const initials = t.name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('');
  return {
    id: t.id,
    name: t.name,
    shortCode: initials || '?',
    plan: t.plan.charAt(0).toUpperCase() + t.plan.slice(1),
    cluster: t.region,
    region: t.region,
    mrr: t.role.name,
    nodes: 0,
    status: 'Active',
  };
}

export function initialsOf(name: string): string {
  return (
    name
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]!.toUpperCase())
      .join('') || '?'
  );
}
