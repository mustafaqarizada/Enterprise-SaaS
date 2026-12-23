import { afterEach, describe, expect, it, vi } from 'vitest';
import { ApiError, apiFetch, setSessionExpiredHandler } from './apiClient';

const ok = (body: unknown = {}) =>
  new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
const status = (code: number, body: unknown = { message: 'nope' }) =>
  new Response(JSON.stringify(body), {
    status: code,
    headers: { 'Content-Type': 'application/json' },
  });

afterEach(() => {
  vi.unstubAllGlobals();
  setSessionExpiredHandler(null);
});

describe('apiFetch', () => {
  it('shares ONE refresh between simultaneous 401s, then retries each request', async () => {
    let refreshed = false;
    let refreshCalls = 0;
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.endsWith('/auth/refresh')) {
        refreshCalls += 1;
        await new Promise((r) => setTimeout(r, 10));
        refreshed = true;
        return ok();
      }
      return refreshed ? ok({ url }) : status(401);
    });
    vi.stubGlobal('fetch', fetchMock);

    const results = await Promise.all([apiFetch('/a'), apiFetch('/b'), apiFetch('/c')]);
    expect(refreshCalls).toBe(1);
    expect(results).toHaveLength(3);
  });

  it('signs the user out when the refresh fails', async () => {
    const expired = vi.fn();
    setSessionExpiredHandler(expired);
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => status(401)),
    );
    await expect(apiFetch('/protected')).rejects.toMatchObject({ status: 401 });
    expect(expired).toHaveBeenCalledOnce();
  });

  it('does not try to refresh when refresh is turned off (wrong password is not an expired session)', async () => {
    const fetchMock = vi.fn(async () => status(401, { message: 'Invalid email or password' }));
    vi.stubGlobal('fetch', fetchMock);
    await expect(apiFetch('/auth/login', { body: {}, refresh: false })).rejects.toThrow(
      'Invalid email or password',
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('sends JSON with cookies and exposes field errors', async () => {
    const fetchMock = vi.fn(async (_url: RequestInfo | URL, _init?: RequestInit) =>
      status(400, {
        message: 'Validation failed',
        errors: [{ path: 'email', message: 'Invalid' }],
      }),
    );
    vi.stubGlobal('fetch', fetchMock);
    const err = await apiFetch('/x', { body: { a: 1 }, refresh: false }).catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect((err as ApiError).fieldErrors).toEqual([{ path: 'email', message: 'Invalid' }]);
    const init = fetchMock.mock.calls[0][1]!;
    expect(init.credentials).toBe('include');
    expect(init.method).toBe('POST');
    expect(init.body).toBe('{"a":1}');
  });

  it('returns undefined for 204 responses', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(null, { status: 204 })),
    );
    await expect(apiFetch('/auth/logout', { method: 'POST' })).resolves.toBeUndefined();
  });

  it('marks a 5xx without an API error body as unreachable (proxy answered, API is down)', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(null, { status: 500 })),
    );
    const err = await apiFetch('/anything').catch((e: unknown) => e);
    expect(err).toBeInstanceOf(ApiError);
    expect((err as ApiError).unreachable).toBe(true);
  });

  it('does not mark a real API 500 as unreachable', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => status(500, { message: 'Internal server error' })),
    );
    const err = await apiFetch('/anything').catch((e: unknown) => e);
    expect((err as ApiError).unreachable).toBe(false);
  });
});
