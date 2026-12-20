import { Body, Controller, Get, Patch, Req } from '@nestjs/common';
import type { Request } from 'express';
import { z } from 'zod';
import type { AuthContext, RequestMeta } from '../auth/auth.types.js';
import { CurrentAuth, RequirePermissions } from '../auth/decorators.js';
import { ZodValidationPipe } from '../common/zod-validation.pipe.js';
import { OrganizationService } from './organization.service.js';

const updateBody = z.object({ name: z.string().trim().min(2).max(80) });

@Controller('organization')
export class OrganizationController {
  constructor(private readonly org: OrganizationService) {}

  /** Any member may see their own organization's basics. */
  @Get()
  get(@CurrentAuth() auth: AuthContext) {
    return this.org.get(auth);
  }

  @Patch()
  @RequirePermissions('settings:write')
  update(
    @CurrentAuth() auth: AuthContext,
    @Body(new ZodValidationPipe(updateBody)) body: z.infer<typeof updateBody>,
    @Req() req: Request,
  ) {
    const meta: RequestMeta = { ip: req.ip, userAgent: req.get('user-agent') };
    return this.org.update(auth, body, meta);
  }
}
