import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Request } from 'express';
import type { Env } from '../config/env.js';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * CSRF defence for cookie auth. A state-changing request from a browser must come from one of our
 * own origins. SameSite=Lax cookies already block most cross-site posts; this closes the rest.
 * Requests with no Origin and no cross-site marker (curl, server-to-server) cannot be CSRF.
 */
@Injectable()
export class OriginGuard implements CanActivate {
  private readonly allowed: Set<string>;

  constructor(config: ConfigService<Env, true>) {
    this.allowed = new Set(config.getOrThrow('CORS_ORIGINS'));
  }

  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest<Request>();
    if (SAFE_METHODS.has(req.method)) return true;

    const origin = req.headers.origin;
    if (origin) {
      if (this.allowed.has(origin)) return true;
      throw new ForbiddenException('Request origin not allowed');
    }
    if (req.headers['sec-fetch-site'] === 'cross-site') {
      throw new ForbiddenException('Cross-site request blocked');
    }
    return true;
  }
}
