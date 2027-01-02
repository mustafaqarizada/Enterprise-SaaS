import type { DashboardResponse } from '@nexus/shared';
import { apiFetch } from './apiClient';

export const dashboardApi = {
  get: () => apiFetch<DashboardResponse>('/dashboard'),
};
