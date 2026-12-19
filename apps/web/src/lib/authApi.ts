import type {
  AuthSessionResponse,
  InvitationSummary,
  LoginResponse,
  MfaEnableResponse,
  MfaSetupResponse,
} from '@nexus/shared';
import { apiFetch } from './apiClient';

// Routes where a 401 means "wrong credentials", so no silent session refresh.
const open = { refresh: false } as const;

export const authApi = {
  me: () => apiFetch<AuthSessionResponse>('/auth/me'),
  login: (body: { email: string; password: string }) =>
    apiFetch<LoginResponse>('/auth/login', { body, ...open }),
  mfaLogin: (body: { mfaToken: string; code: string }) =>
    apiFetch<AuthSessionResponse>('/auth/mfa/login', { body, ...open }),
  register: (body: { tenantName: string; name: string; email: string; password: string }) =>
    apiFetch<AuthSessionResponse>('/auth/register', { body, ...open }),
  logout: () => apiFetch<void>('/auth/logout', { method: 'POST', ...open }),
  switchTenant: (tenantId: string) =>
    apiFetch<AuthSessionResponse>('/auth/switch-tenant', { body: { tenantId } }),
  forgotPassword: (email: string) =>
    apiFetch<void>('/auth/forgot-password', { body: { email }, ...open }),
  resetPassword: (body: { token: string; password: string }) =>
    apiFetch<void>('/auth/reset-password', { body, ...open }),
  acceptInvite: (body: { token: string; name?: string; password: string }) =>
    apiFetch<{ email: string }>('/invitations/accept', { body, ...open }),
  mfaSetup: () => apiFetch<MfaSetupResponse>('/auth/mfa/setup', { method: 'POST', body: {} }),
  mfaEnable: (code: string) => apiFetch<MfaEnableResponse>('/auth/mfa/enable', { body: { code } }),
  mfaDisable: (body: { password: string; code: string }) =>
    apiFetch<void>('/auth/mfa/disable', { body }),
  invitations: () => apiFetch<InvitationSummary[]>('/invitations'),
};
