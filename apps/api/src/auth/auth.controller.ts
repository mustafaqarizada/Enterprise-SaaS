import {
  Body,
  Controller,
  Get,
  HttpCode,
  Post,
  Req,
  Res,
  UnauthorizedException,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { AuthSessionResponse } from '@nexus/shared';
import type { Request, Response } from 'express';
import { ZodValidationPipe } from '../common/zod-validation.pipe.js';
import {
  type LoginInput,
  type RegisterInput,
  type SwitchTenantInput,
  loginSchema,
  registerSchema,
  switchTenantSchema,
} from './auth.schemas.js';
import { AuthService, type AuthResult } from './auth.service.js';
import type { AuthContext, RequestMeta } from './auth.types.js';
import { CookieService } from './cookie.service.js';
import { CurrentAuth, Public } from './decorators.js';

// Credential endpoints get a much tighter request limit than the rest of the API.
const STRICT = { default: { limit: 20, ttl: 60_000 } };

function metaOf(req: Request): RequestMeta {
  return { ip: req.ip, userAgent: req.get('user-agent') };
}

@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly cookies: CookieService,
  ) {}

  private finish(res: Response, result: AuthResult): AuthSessionResponse {
    this.cookies.set(res, result.issued);
    return result.response;
  }

  @Public()
  @Throttle(STRICT)
  @Post('register')
  async register(
    @Body(new ZodValidationPipe(registerSchema)) body: RegisterInput,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.finish(res, await this.auth.register(body, metaOf(req)));
  }

  @Public()
  @Throttle(STRICT)
  @HttpCode(200)
  @Post('login')
  async login(
    @Body(new ZodValidationPipe(loginSchema)) body: LoginInput,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.finish(res, await this.auth.login(body, metaOf(req)));
  }

  @Public()
  @Throttle(STRICT)
  @HttpCode(200)
  @Post('refresh')
  async refresh(@Req() req: Request, @Res({ passthrough: true }) res: Response) {
    const token = this.cookies.readRefresh(req);
    if (!token) throw new UnauthorizedException('Session expired');
    try {
      return this.finish(res, await this.auth.refresh(token, metaOf(req)));
    } catch (err) {
      this.cookies.clear(res); // a dead session should not keep sending dead cookies
      throw err;
    }
  }

  @Public()
  @HttpCode(204)
  @Post('logout')
  async logout(@Req() req: Request, @Res({ passthrough: true }) res: Response): Promise<void> {
    const token = this.cookies.readRefresh(req);
    if (token) await this.auth.logout(token);
    this.cookies.clear(res);
  }

  @Get('me')
  me(@CurrentAuth() auth: AuthContext) {
    return this.auth.me(auth);
  }

  @HttpCode(200)
  @Post('switch-tenant')
  switchTenant(
    @CurrentAuth() auth: AuthContext,
    @Body(new ZodValidationPipe(switchTenantSchema)) body: SwitchTenantInput,
    @Req() req: Request,
  ) {
    return this.auth.switchTenant(auth, body.tenantId, metaOf(req));
  }
}
