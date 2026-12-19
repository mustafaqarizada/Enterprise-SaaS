import type { AuthSessionResponse } from '@nexus/shared';
import { vi } from 'vitest';

export const SESSION: AuthSessionResponse = {
  user: { id: 'u1', email: 'sarah@acme.test', name: 'Sarah Chen', mfaEnabled: false },
  tenants: [
    {
      id: 't1',
      name: 'Acme Global Inc.',
      slug: 'acme-global',
      plan: 'starter',
      region: 'us-east-1',
      role: { id: 'r1', name: 'Owner' },
    },
  ],
  activeTenantId: 't1',
  permissions: ['*'],
};

export type Handler = (req: { path: string; method: string; body: unknown }) => {
  status?: number;
  json?: unknown;
};

/** Replaces fetch with a tiny fake API. Returns the mock so tests can inspect the calls. */
export function mockApi(handlers: Record<string, Handler>) {
  const fn = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const path = String(input).replace(/^\/api/, '');
    const method = init?.method ?? 'GET';
    const handler = handlers[`${method} ${path}`];
    const out = handler
      ? handler({ path, method, body: init?.body ? JSON.parse(String(init.body)) : undefined })
      : { status: 404, json: { message: `No fake for ${method} ${path}` } };
    const status = out.status ?? 200;
    return new Response(status === 204 ? null : JSON.stringify(out.json ?? {}), {
      status,
      headers: { 'Content-Type': 'application/json' },
    });
  });
  vi.stubGlobal('fetch', fn);
  return fn;
}
