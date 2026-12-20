import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Put,
  Req,
} from '@nestjs/common';
import type { Request } from 'express';
import { z } from 'zod';
import type { AuthContext, RequestMeta } from '../auth/auth.types.js';
import { CurrentAuth, RequirePermissions } from '../auth/decorators.js';
import { PERMISSION_CATALOG, PERMISSION_KEYS } from '../auth/permissions.js';
import { ZodValidationPipe } from '../common/zod-validation.pipe.js';
import { RolesService } from './roles.service.js';

const roleBody = z.object({
  name: z.string().trim().min(2).max(40),
  description: z.string().trim().max(200).default(''),
  permissions: z
    .array(z.string())
    .max(50)
    .refine((list) => list.every((p) => PERMISSION_KEYS.includes(p)), 'Unknown permission')
    // "*" (everything) is reserved for the built-in Owner role.
    .transform((list) => [...new Set(list)].sort()),
});

const metaOf = (req: Request): RequestMeta => ({ ip: req.ip, userAgent: req.get('user-agent') });

@Controller('roles')
export class RolesController {
  constructor(private readonly roles: RolesService) {}

  @Get()
  @RequirePermissions('roles:read')
  list(@CurrentAuth() auth: AuthContext) {
    return this.roles.list(auth);
  }

  @Get('permissions')
  @RequirePermissions('roles:read')
  permissions() {
    return PERMISSION_CATALOG;
  }

  @Post()
  @RequirePermissions('roles:write')
  create(
    @CurrentAuth() auth: AuthContext,
    @Body(new ZodValidationPipe(roleBody)) body: z.infer<typeof roleBody>,
    @Req() req: Request,
  ) {
    return this.roles.create(auth, body, metaOf(req));
  }

  @Put(':id')
  @RequirePermissions('roles:write')
  update(
    @CurrentAuth() auth: AuthContext,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(roleBody)) body: z.infer<typeof roleBody>,
    @Req() req: Request,
  ) {
    return this.roles.update(auth, id, body, metaOf(req));
  }

  @Delete(':id')
  @HttpCode(204)
  @RequirePermissions('roles:write')
  async remove(
    @CurrentAuth() auth: AuthContext,
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: Request,
  ): Promise<void> {
    await this.roles.remove(auth, id, metaOf(req));
  }
}
