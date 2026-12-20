import type { OrganizationDetail } from '@nexus/shared';
import { apiFetch } from './apiClient';

export const organizationApi = {
  get: () => apiFetch<OrganizationDetail>('/organization'),
  update: (body: { name: string }) =>
    apiFetch<OrganizationDetail>('/organization', { method: 'PATCH', body }),
};
