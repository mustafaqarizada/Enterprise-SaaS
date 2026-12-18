import {
  type CanActivate,
  type ExecutionContext,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthService } from './auth.service.js';
import type { AuthenticatedRequest } from './auth.types.js';
import { CookieService } from './cookie.service.js';
import { IS_PUBLIC_KEY } from './decorators.js';
import { TokenService } from './token.service.js';

/** Global guard: every route needs a valid session unless it is marked @Public(). */
@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly cookies: CookieService,
    private readonly tokens: TokenService,
    private readonly auth: AuthService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC_KEY, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isPublic) return true;

    const req = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const token = this.cookies.readAccess(req);
    const claims = token ? await this.tokens.verifyAccessToken(token) : null;
    const auth = claims ? await this.auth.resolveSession(claims.userId, claims.sessionId) : null;
    if (!auth) throw new UnauthorizedException('Authentication required');
    req.auth = auth;
    return true;
  }
}
