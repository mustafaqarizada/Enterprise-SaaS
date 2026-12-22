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
import { DOCUMENT_CATEGORIES, DOCUMENT_STATUSES, MAX_BODY } from './documents.constants.js';
import { DocumentsService } from './documents.service.js';

const fields = {
  title: z.string().trim().min(2).max(200),
  category: z.enum(DOCUMENT_CATEGORIES),
  status: z.enum(DOCUMENT_STATUSES),
  body: z.string().max(MAX_BODY),
};
const createBody = z.object({
  ...fields,
  category: fields.category.default('NOTES'),
  status: fields.status.default('DRAFT'),
  body: fields.body.default(''),
});
// PATCH only validates what was sent: no defaults may overwrite saved values.
const patchBody = z
  .object(fields)
  .partial()
  .refine((v) => Object.keys(v).length > 0, 'Nothing to update');

const listQuery = z.object({
  search: z.string().trim().max(100).optional(),
  category: z.enum(DOCUMENT_CATEGORIES).optional(),
  status: z.enum(DOCUMENT_STATUSES).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(25),
  offset: z.coerce.number().int().min(0).default(0),
});

const metaOf = (req: Request): RequestMeta => ({ ip: req.ip, userAgent: req.get('user-agent') });

@Controller('documents')
export class DocumentsController {
  constructor(private readonly documents: DocumentsService) {}

  @Get()
  @RequirePermissions('documents:read')
  list(
    @CurrentAuth() auth: AuthContext,
    @Query(new ZodValidationPipe(listQuery)) q: z.infer<typeof listQuery>,
  ) {
    return this.documents.list(auth, q);
  }

  @Get(':id')
  @RequirePermissions('documents:read')
  get(@CurrentAuth() auth: AuthContext, @Param('id', ParseUUIDPipe) id: string) {
    return this.documents.get(auth, id);
  }

  @Post()
  @RequirePermissions('documents:write')
  create(
    @CurrentAuth() auth: AuthContext,
    @Body(new ZodValidationPipe(createBody)) body: z.infer<typeof createBody>,
    @Req() req: Request,
  ) {
    return this.documents.create(auth, body, metaOf(req));
  }

  @Patch(':id')
  @RequirePermissions('documents:write')
  update(
    @CurrentAuth() auth: AuthContext,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(patchBody)) body: z.infer<typeof patchBody>,
    @Req() req: Request,
  ) {
    return this.documents.update(auth, id, body, metaOf(req));
  }

  @Delete(':id')
  @HttpCode(204)
  @RequirePermissions('documents:write')
  async remove(
    @CurrentAuth() auth: AuthContext,
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: Request,
  ) {
    await this.documents.remove(auth, id, metaOf(req));
  }
}
