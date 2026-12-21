import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import type { Request } from 'express';
import { z } from 'zod';
import type { AuthContext, RequestMeta } from '../auth/auth.types.js';
import { CurrentAuth, RequirePermissions } from '../auth/decorators.js';
import { ZodValidationPipe } from '../common/zod-validation.pipe.js';
import { CrmService } from './crm.service.js';
import { CRM_SEGMENTS, CRM_STAGES } from './crm.constants.js';

const text = (max: number) => z.string().trim().max(max);

const contactBody = z.object({
  name: text(120).min(2),
  title: text(120).default(''),
  company: text(120).min(1),
  email: z.union([z.literal(''), z.string().trim().toLowerCase().max(200).email()]).default(''),
  phone: text(40).default(''),
  segment: z.enum(CRM_SEGMENTS).default('LEAD'),
  stage: z.enum(CRM_STAGES).default('Discovery'),
  arr: z.number().int().min(0).max(1_000_000_000).default(0),
  ownerId: z.string().uuid().nullable().default(null),
});
// PATCH only validates what was sent: no defaults may sneak in and overwrite saved values.
const patchBody = z
  .object({
    name: text(120).min(2),
    title: text(120),
    company: text(120).min(1),
    email: z.union([z.literal(''), z.string().trim().toLowerCase().max(200).email()]),
    phone: text(40),
    segment: z.enum(CRM_SEGMENTS),
    stage: z.enum(CRM_STAGES),
    arr: z.number().int().min(0).max(1_000_000_000),
    ownerId: z.string().uuid().nullable(),
  })
  .partial()
  .refine((v) => Object.keys(v).length > 0, 'Nothing to update');

const noteBody = z.object({ body: text(2000).min(1) });

const listQuery = z.object({
  search: z.string().trim().max(100).optional(),
  segment: z.enum(CRM_SEGMENTS).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(25),
  offset: z.coerce.number().int().min(0).default(0),
});

const metaOf = (req: Request): RequestMeta => ({ ip: req.ip, userAgent: req.get('user-agent') });

@Controller('crm')
export class CrmController {
  constructor(private readonly crm: CrmService) {}

  @Get('summary')
  @RequirePermissions('crm:read')
  summary(@CurrentAuth() auth: AuthContext) {
    return this.crm.summary(auth);
  }

  @Get('contacts')
  @RequirePermissions('crm:read')
  list(
    @CurrentAuth() auth: AuthContext,
    @Query(new ZodValidationPipe(listQuery)) q: z.infer<typeof listQuery>,
  ) {
    return this.crm.list(auth, q);
  }

  @Get('contacts/:id')
  @RequirePermissions('crm:read')
  get(@CurrentAuth() auth: AuthContext, @Param('id', ParseUUIDPipe) id: string) {
    return this.crm.get(auth, id);
  }

  @Post('contacts')
  @RequirePermissions('crm:write')
  create(
    @CurrentAuth() auth: AuthContext,
    @Body(new ZodValidationPipe(contactBody)) body: z.infer<typeof contactBody>,
    @Req() req: Request,
  ) {
    // Unowned contacts default to their creator.
    return this.crm.create(auth, { ...body, ownerId: body.ownerId ?? auth.userId }, metaOf(req));
  }

  @Patch('contacts/:id')
  @RequirePermissions('crm:write')
  update(
    @CurrentAuth() auth: AuthContext,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(patchBody)) body: z.infer<typeof patchBody>,
    @Req() req: Request,
  ) {
    return this.crm.update(auth, id, body, metaOf(req));
  }

  @Delete('contacts/:id')
  @HttpCode(204)
  @RequirePermissions('crm:write')
  async remove(
    @CurrentAuth() auth: AuthContext,
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: Request,
  ) {
    await this.crm.remove(auth, id, metaOf(req));
  }

  @Post('contacts/:id/notes')
  @RequirePermissions('crm:write')
  addNote(
    @CurrentAuth() auth: AuthContext,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(noteBody)) body: z.infer<typeof noteBody>,
  ) {
    return this.crm.addNote(auth, id, body.body);
  }
}
