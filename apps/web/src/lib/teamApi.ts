import type { AuditPage, InvitationSummary, Paginated, TeamMember } from '@nexus/shared';
import { apiFetch } from './apiClient';

export interface RoleSummary {
  id: string;
  name: string;
  description: string;
  permissions: string[];
  isSystem: boolean;
}

const qs = (params: Record<string, string | number | undefined>) => {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params))
    if (v !== undefined && v !== '') sp.set(k, String(v));
  const s = sp.toString();
  return s ? `?${s}` : '';
};

export const teamApi = {
  members: (p: { search?: string; status?: string; limit: number; offset: number }) =>
    apiFetch<Paginated<TeamMember>>(`/users${qs(p)}`),
  roles: () => apiFetch<RoleSummary[]>('/roles'),
  changeRole: (userId: string, roleId: string) =>
    apiFetch<void>(`/users/${userId}/role`, { method: 'PATCH', body: { roleId } }),
  setStatus: (userId: string, status: 'ACTIVE' | 'SUSPENDED') =>
    apiFetch<void>(`/users/${userId}/status`, { method: 'PATCH', body: { status } }),
  remove: (userId: string) => apiFetch<void>(`/users/${userId}`, { method: 'DELETE' }),
  invitations: () => apiFetch<InvitationSummary[]>('/invitations'),
  invite: (email: string, roleId: string) =>
    apiFetch<InvitationSummary>('/invitations', { body: { email, roleId } }),
  revokeInvitation: (id: string) => apiFetch<void>(`/invitations/${id}`, { method: 'DELETE' }),
  audit: (p: { action?: string; cursor?: string; limit?: number }) =>
    apiFetch<AuditPage>(`/audit-logs${qs(p)}`),
};
