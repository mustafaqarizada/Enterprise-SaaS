import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import type { Request } from 'express';
import {
  type AcceptInviteInput,
  type CreateInvitationInput,
  acceptInviteSchema,
  createInvitationSchema,
} from '../auth/auth.schemas.js';
import type { AuthContext, RequestMeta } from '../auth/auth.types.js';
import { CurrentAuth, Public, RequirePermissions } from '../auth/decorators.js';
import { ZodValidationPipe } from '../common/zod-validation.pipe.js';
import { InvitationsService } from './invitations.service.js';

const metaOf = (req: Request): RequestMeta => ({ ip: req.ip, userAgent: req.get('user-agent') });

@Controller('invitations')
export class InvitationsController {
  constructor(private readonly invitations: InvitationsService) {}

  @Post()
  @RequirePermissions('users:write')
  create(
    @CurrentAuth() auth: AuthContext,
    @Body(new ZodValidationPipe(createInvitationSchema)) body: CreateInvitationInput,
    @Req() req: Request,
  ) {
    return this.invitations.create(auth, body, metaOf(req));
  }

  @Get()
  @RequirePermissions('users:read')
  list(@CurrentAuth() auth: AuthContext) {
    return this.invitations.list(auth);
  }

  @Delete(':id')
  @HttpCode(204)
  @RequirePermissions('users:write')
  async revoke(
    @CurrentAuth() auth: AuthContext,
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: Request,
  ): Promise<void> {
    await this.invitations.revoke(auth, id, metaOf(req));
  }

  @Public()
  @Throttle({ default: { limit: 20, ttl: 60_000 } })
  @HttpCode(200)
  @Post('accept')
  accept(
    @Body(new ZodValidationPipe(acceptInviteSchema)) body: AcceptInviteInput,
    @Req() req: Request,
  ) {
    return this.invitations.accept(body, metaOf(req));
  }
}
