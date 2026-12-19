import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import type { AuthSessionResponse } from '@nexus/shared';
import { ApiError, setSessionExpiredHandler } from '../lib/apiClient';
import { authApi } from '../lib/authApi';
import { queryClient } from '../lib/queryClient';

type AuthState =
  | { status: 'loading' }
  | { status: 'anonymous' }
  | { status: 'error'; message: string }
  | { status: 'authenticated'; session: AuthSessionResponse };

export type LoginOutcome = { kind: 'session' } | { kind: 'mfa'; mfaToken: string };

interface AuthContextValue {
  state: AuthState;
  login: (email: string, password: string) => Promise<LoginOutcome>;
  completeMfa: (mfaToken: string, code: string) => Promise<void>;
  register: (input: {
    tenantName: string;
    name: string;
    email: string;
    password: string;
  }) => Promise<void>;
  logout: () => Promise<void>;
  switchTenant: (tenantId: string) => Promise<void>;
  /** Re-reads the session, e.g. after turning two-factor on. */
  reload: () => Promise<void>;
  retry: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  // Everything cached belongs to one person and one organization: never carry it across.
  const setSession = useCallback((session: AuthSessionResponse, clearCache = true) => {
    if (clearCache) queryClient.clear();
    setState({ status: 'authenticated', session });
  }, []);

  const setAnonymous = useCallback(() => {
    queryClient.clear();
    setState({ status: 'anonymous' });
  }, []);

  useEffect(() => {
    setSessionExpiredHandler(setAnonymous);
    return () => setSessionExpiredHandler(null);
  }, [setAnonymous]);

  useEffect(() => {
    let cancelled = false;
    authApi
      .me()
      .then((session) => {
        if (!cancelled) setState({ status: 'authenticated', session });
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        if (err instanceof ApiError && err.status === 401) setState({ status: 'anonymous' });
        else setState({ status: 'error', message: 'We could not reach the server.' });
      });
    return () => {
      cancelled = true;
    };
  }, [attempt]);

  const value = useMemo<AuthContextValue>(
    () => ({
      state,
      login: async (email, password) => {
        const res = await authApi.login({ email, password });
        if ('mfaRequired' in res) return { kind: 'mfa', mfaToken: res.mfaToken };
        setSession(res);
        return { kind: 'session' };
      },
      completeMfa: async (mfaToken, code) => {
        setSession(await authApi.mfaLogin({ mfaToken, code }));
      },
      register: async (input) => {
        setSession(await authApi.register(input));
      },
      logout: async () => {
        try {
          await authApi.logout();
        } finally {
          setAnonymous();
        }
      },
      switchTenant: async (tenantId) => {
        setSession(await authApi.switchTenant(tenantId));
      },
      reload: async () => {
        setSession(await authApi.me(), false);
      },
      retry: () => {
        setState({ status: 'loading' });
        setAttempt((n) => n + 1);
      },
    }),
    [state, setSession, setAnonymous],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}

/** For components that only render while signed in. */
export function useSession(): AuthSessionResponse {
  const { state } = useAuth();
  if (state.status !== 'authenticated') throw new Error('useSession needs a signed-in user');
  return state.session;
}
