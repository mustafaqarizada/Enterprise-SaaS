import { Module } from '@nestjs/common';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { CookieService } from './cookie.service.js';
import { PasswordService } from './password.service.js';
import { TokenService } from './token.service.js';

@Module({
  controllers: [AuthController],
  providers: [AuthService, CookieService, PasswordService, TokenService],
  exports: [AuthService, CookieService, PasswordService, TokenService],
})
export class AuthModule {}
