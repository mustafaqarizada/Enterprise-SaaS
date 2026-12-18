/** Contracts shared by the API and the web app. Keep this package free of runtime dependencies. */

export interface HealthResponse {
  status: 'ok' | 'degraded';
  service: string;
  version: string;
  uptimeSeconds: number;
  timestamp: string;
}

/** What the API returns about the signed-in user (login, register, refresh, /auth/me). */
export interface AuthUser {
  id: string;
  email: string;
  name: string;
  mfaEnabled: boolean;
}

export interface AuthTenant {
  id: string;
  name: string;
  slug: string;
  role: { id: string; name: string };
}

export interface AuthSessionResponse {
  user: AuthUser;
  /** Every organization the user belongs to. */
  tenants: AuthTenant[];
  /** The organization the session is working in, or null until the user picks one. */
  activeTenantId: string | null;
  /** Permissions the user holds in the active tenant ("*" means all). */
  permissions: string[];
}
