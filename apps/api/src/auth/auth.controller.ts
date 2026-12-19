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
  type ForgotPasswordInput,
  type LoginInput,
  type MfaDisableInput,
  type MfaEnableInput,
  type MfaLoginInput,
  type ResetPasswordInput,
  forgotPasswordSchema,
  mfaDisableSchema,
  mfaEnableSchema,
  mfaLoginSchema,
  resetPasswordSchema,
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
import { MfaService } from './mfa.service.js';
import { PasswordResetService } from './password-reset.service.js';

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
    private readonly mfa: MfaService,
    private readonly resets: PasswordResetService,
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
    const result = await this.auth.login(body, metaOf(req));
    // With two-factor on there is no session yet: the client must call /auth/mfa/login next.
    return 'challenge' in result ? result.challenge : this.finish(res, result);
  }

  @Public()
  @Throttle(STRICT)
  @HttpCode(200)
  @Post('mfa/login')
  async mfaLogin(
    @Body(new ZodValidationPipe(mfaLoginSchema)) body: MfaLoginInput,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    return this.finish(res, await this.auth.completeMfaLogin(body, metaOf(req)));
  }

  @Post('mfa/setup')
  @HttpCode(200)
  mfaSetup(@CurrentAuth() auth: AuthContext) {
    return this.mfa.setup(auth.userId);
  }

  @Post('mfa/enable')
  @HttpCode(200)
  mfaEnable(
    @CurrentAuth() auth: AuthContext,
    @Body(new ZodValidationPipe(mfaEnableSchema)) body: MfaEnableInput,
  ) {
    return this.mfa.enable(auth.userId, body.code);
  }

  @Post('mfa/disable')
  @HttpCode(204)
  @Throttle(STRICT)
  async mfaDisable(
    @CurrentAuth() auth: AuthContext,
    @Body(new ZodValidationPipe(mfaDisableSchema)) body: MfaDisableInput,
  ): Promise<void> {
    await this.mfa.disable(auth.userId, body.password, body.code);
  }

  @Public()
  @Throttle(STRICT)
  @HttpCode(204)
  @Post('forgot-password')
  async forgotPassword(
    @Body(new ZodValidationPipe(forgotPasswordSchema)) body: ForgotPasswordInput,
  ): Promise<void> {
    await this.resets.request(body.email);
  }

  @Public()
  @Throttle(STRICT)
  @HttpCode(204)
  @Post('reset-password')
  async resetPassword(
    @Body(new ZodValidationPipe(resetPasswordSchema)) body: ResetPasswordInput,
  ): Promise<void> {
    await this.resets.reset(body.token, body.password);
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
