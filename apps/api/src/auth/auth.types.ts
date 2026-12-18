import type { Request } from 'express';

/** Who is making the request, resolved by AuthGuard from the access token and the session row. */
export interface AuthContext {
  userId: string;
  sessionId: string;
  /** The tenant the session currently works in (from the database, never from the token). */
  tenantId: string | null;
}

export type AuthenticatedRequest = Request & { auth?: AuthContext };

export interface RequestMeta {
  ip?: string;
  userAgent?: string;
}

export interface IssuedSession {
  accessToken: string;
  refreshToken: string;
  refreshExpiresAt: Date;
  sessionId: string;
}
