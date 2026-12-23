import type { HealthResponse } from '@nexus/shared';

/** Base URL of the API. In dev the Vite proxy forwards /api to NestJS; in prod set VITE_API_URL. */
const API_BASE = (import.meta.env.VITE_API_URL as string | undefined) ?? '/api';

export interface FieldError {
  path: string;
  message: string;
}

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly fieldErrors: FieldError[] = [],
    /** A 5xx with no JSON error body: a proxy or gateway answered because the API is down. */
    readonly unreachable = false,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export interface ApiOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  /**
   * When a request returns 401, try to renew the session once and repeat it. Turn off for routes
   * where 401 just means "wrong credentials" (login, register, reset, ...).
   */
  refresh?: boolean;
}

let onSessionExpired: (() => void) | null = null;
/** The auth provider registers this so a dead session sends the user to the login page. */
export function setSessionExpiredHandler(handler: (() => void) | null): void {
  onSessionExpired = handler;
}

/**
 * Single-flight refresh: if five requests hit 401 at the same moment they share ONE refresh call.
 * Refresh tokens rotate, so two parallel refreshes would look like token theft and end the session.
 */
let refreshing: Promise<boolean> | null = null;
function refreshSession(): Promise<boolean> {
  refreshing ??= fetch(`${API_BASE}/auth/refresh`, {
    method: 'POST',
    credentials: 'include',
    headers: { Accept: 'application/json' },
  })
    .then((res) => res.ok)
    .catch(() => false)
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

async function toApiError(res: Response): Promise<ApiError> {
  let message = `Request failed (${res.status})`;
  let fieldErrors: FieldError[] = [];
  let hasApiBody = false;
  try {
    const data = (await res.json()) as { message?: unknown; errors?: FieldError[] };
    if (typeof data.message === 'string') {
      message = data.message;
      hasApiBody = true;
    }
    if (Array.isArray(data.errors)) fieldErrors = data.errors;
  } catch {
    // The body was not JSON; keep the generic message.
  }
  return new ApiError(message, res.status, fieldErrors, res.status >= 500 && !hasApiBody);
}

function send(path: string, options: ApiOptions): Promise<Response> {
  const hasBody = options.body !== undefined;
  return fetch(`${API_BASE}${path}`, {
    method: options.method ?? (hasBody ? 'POST' : 'GET'),
    credentials: 'include',
    headers: {
      Accept: 'application/json',
      ...(hasBody ? { 'Content-Type': 'application/json' } : {}),
    },
    body: hasBody ? JSON.stringify(options.body) : undefined,
  });
}

export async function apiFetch<T>(path: string, options: ApiOptions = {}): Promise<T> {
  const { refresh = true } = options;
  let res = await send(path, options);

  if (res.status === 401 && refresh) {
    if (await refreshSession()) {
      res = await send(path, options);
    } else {
      onSessionExpired?.();
    }
  }
  if (!res.ok) throw await toApiError(res);
  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export const api = {
  health: () => apiFetch<HealthResponse>('/health'),
};
