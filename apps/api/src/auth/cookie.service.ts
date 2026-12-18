import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { CookieOptions, Request, Response } from 'express';
import type { Env } from '../config/env.js';
import type { IssuedSession } from './auth.types.js';

export const ACCESS_COOKIE = 'nexus_at';
export const REFRESH_COOKIE = 'nexus_rt';
const REFRESH_PATH = '/api/auth';

/**
 * Tokens live only in httpOnly cookies, so page JavaScript (and any XSS) can never read them.
 * The refresh cookie is scoped to /api/auth so it is not sent with ordinary API calls.
 */
@Injectable()
export class CookieService {
  private readonly secure: boolean;
  private readonly accessMaxAgeMs: number;

  constructor(config: ConfigService<Env, true>) {
    this.secure =
      config.get('COOKIE_SECURE', { infer: true }) ??
      config.get('NODE_ENV', { infer: true }) === 'production';
    this.accessMaxAgeMs = config.getOrThrow('ACCESS_TOKEN_TTL_SECONDS') * 1000;
  }

  private base(path: string): CookieOptions {
    return { httpOnly: true, secure: this.secure, sameSite: 'lax', path };
  }

  set(res: Response, session: IssuedSession): void {
    res.cookie(ACCESS_COOKIE, session.accessToken, {
      ...this.base('/'),
      maxAge: this.accessMaxAgeMs,
    });
    res.cookie(REFRESH_COOKIE, session.refreshToken, {
      ...this.base(REFRESH_PATH),
      expires: session.refreshExpiresAt,
    });
  }

  clear(res: Response): void {
    res.clearCookie(ACCESS_COOKIE, this.base('/'));
    res.clearCookie(REFRESH_COOKIE, this.base(REFRESH_PATH));
  }

  readAccess(req: Request): string | undefined {
    const cookie = (req.cookies as Record<string, string> | undefined)?.[ACCESS_COOKIE];
    if (cookie) return cookie;
    const header = req.headers.authorization;
    return header?.startsWith('Bearer ') ? header.slice(7) : undefined;
  }

  readRefresh(req: Request): string | undefined {
    return (req.cookies as Record<string, string> | undefined)?.[REFRESH_COOKIE];
  }
}
