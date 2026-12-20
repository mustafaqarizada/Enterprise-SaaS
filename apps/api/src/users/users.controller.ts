import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Query,
  Req,
} from '@nestjs/common';
import type { Request } from 'express';
import { z } from 'zod';
import type { AuthContext, RequestMeta } from '../auth/auth.types.js';
import { CurrentAuth, RequirePermissions } from '../auth/decorators.js';
import { ZodValidationPipe } from '../common/zod-validation.pipe.js';
import { UsersService } from './users.service.js';

const listQuery = z.object({
  search: z.string().trim().max(100).optional(),
  status: z.enum(['ACTIVE', 'SUSPENDED']).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(25),
  offset: z.coerce.number().int().min(0).default(0),
});
const roleBody = z.object({ roleId: z.string().uuid() });
const statusBody = z.object({ status: z.enum(['ACTIVE', 'SUSPENDED']) });

const metaOf = (req: Request): RequestMeta => ({ ip: req.ip, userAgent: req.get('user-agent') });

@Controller('users')
export class UsersController {
  constructor(private readonly users: UsersService) {}

  @Get()
  @RequirePermissions('users:read')
  list(
    @CurrentAuth() auth: AuthContext,
    @Query(new ZodValidationPipe(listQuery)) query: z.infer<typeof listQuery>,
  ) {
    return this.users.list(auth, query);
  }

  @Patch(':userId/role')
  @HttpCode(204)
  @RequirePermissions('users:write')
  async changeRole(
    @CurrentAuth() auth: AuthContext,
    @Param('userId', ParseUUIDPipe) userId: string,
    @Body(new ZodValidationPipe(roleBody)) body: z.infer<typeof roleBody>,
    @Req() req: Request,
  ): Promise<void> {
    await this.users.changeRole(auth, userId, body.roleId, metaOf(req));
  }

  @Patch(':userId/status')
  @HttpCode(204)
  @RequirePermissions('users:write')
  async setStatus(
    @CurrentAuth() auth: AuthContext,
    @Param('userId', ParseUUIDPipe) userId: string,
    @Body(new ZodValidationPipe(statusBody)) body: z.infer<typeof statusBody>,
    @Req() req: Request,
  ): Promise<void> {
    await this.users.setStatus(auth, userId, body.status, metaOf(req));
  }

  @Delete(':userId')
  @HttpCode(204)
  @RequirePermissions('users:write')
  async remove(
    @CurrentAuth() auth: AuthContext,
    @Param('userId', ParseUUIDPipe) userId: string,
    @Req() req: Request,
  ): Promise<void> {
    await this.users.remove(auth, userId, metaOf(req));
  }
}
