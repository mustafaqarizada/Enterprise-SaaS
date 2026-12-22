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
import { EXPENSE_CATEGORIES, INVOICE_STATUSES, MAX_CENTS } from './finance.constants.js';
import { FinanceService } from './finance.service.js';

const text = (max: number) => z.string().trim().max(max);
const cents = z.number().int().min(0).max(MAX_CENTS);
const day = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD')
  .refine((s) => !Number.isNaN(Date.parse(`${s}T00:00:00Z`)), 'Not a real date');

const invoiceFields = {
  customer: text(120).min(2),
  description: text(500),
  amountCents: cents,
  status: z.enum(INVOICE_STATUSES),
  issuedOn: day,
  dueOn: day,
};
const invoiceBody = z
  .object({
    ...invoiceFields,
    description: invoiceFields.description.default(''),
    status: invoiceFields.status.default('DRAFT'),
    issuedOn: invoiceFields.issuedOn.default(() => FinanceService.defaultDates().issuedOn),
    dueOn: invoiceFields.dueOn.optional(),
  })
  .transform((v) => ({
    ...v,
    dueOn:
      v.dueOn ??
      new Date(Date.parse(`${v.issuedOn}T00:00:00Z`) + 30 * 86_400_000).toISOString().slice(0, 10),
  }));
// PATCH only validates what was sent: no defaults may overwrite saved values.
const invoicePatch = z
  .object(invoiceFields)
  .partial()
  .refine((v) => Object.keys(v).length > 0, 'Nothing to update');

const expenseFields = {
  description: text(200).min(2),
  vendor: text(120),
  category: z.enum(EXPENSE_CATEGORIES),
  amountCents: cents,
  spentOn: day,
};
const expenseBody = z.object({
  ...expenseFields,
  vendor: expenseFields.vendor.default(''),
  category: expenseFields.category.default('OTHER'),
});
const expensePatch = z
  .object(expenseFields)
  .partial()
  .refine((v) => Object.keys(v).length > 0, 'Nothing to update');

const page = {
  limit: z.coerce.number().int().min(1).max(100).default(25),
  offset: z.coerce.number().int().min(0).default(0),
};
const invoiceQuery = z.object({
  search: z.string().trim().max(100).optional(),
  status: z.enum(INVOICE_STATUSES).optional(),
  ...page,
});
const expenseQuery = z.object(page);

const metaOf = (req: Request): RequestMeta => ({ ip: req.ip, userAgent: req.get('user-agent') });

@Controller('finance')
export class FinanceController {
  constructor(private readonly finance: FinanceService) {}

  @Get('summary')
  @RequirePermissions('finance:read')
  summary(@CurrentAuth() auth: AuthContext) {
    return this.finance.summary(auth);
  }

  @Get('invoices')
  @RequirePermissions('finance:read')
  listInvoices(
    @CurrentAuth() auth: AuthContext,
    @Query(new ZodValidationPipe(invoiceQuery)) q: z.infer<typeof invoiceQuery>,
  ) {
    return this.finance.listInvoices(auth, q);
  }

  @Post('invoices')
  @RequirePermissions('finance:write')
  createInvoice(
    @CurrentAuth() auth: AuthContext,
    @Body(new ZodValidationPipe(invoiceBody)) body: z.infer<typeof invoiceBody>,
    @Req() req: Request,
  ) {
    return this.finance.createInvoice(auth, body, metaOf(req));
  }

  @Patch('invoices/:id')
  @RequirePermissions('finance:write')
  updateInvoice(
    @CurrentAuth() auth: AuthContext,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(invoicePatch)) body: z.infer<typeof invoicePatch>,
    @Req() req: Request,
  ) {
    return this.finance.updateInvoice(auth, id, body, metaOf(req));
  }

  @Delete('invoices/:id')
  @HttpCode(204)
  @RequirePermissions('finance:write')
  async removeInvoice(
    @CurrentAuth() auth: AuthContext,
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: Request,
  ) {
    await this.finance.removeInvoice(auth, id, metaOf(req));
  }

  @Get('expenses')
  @RequirePermissions('finance:read')
  listExpenses(
    @CurrentAuth() auth: AuthContext,
    @Query(new ZodValidationPipe(expenseQuery)) q: z.infer<typeof expenseQuery>,
  ) {
    return this.finance.listExpenses(auth, q);
  }

  @Post('expenses')
  @RequirePermissions('finance:write')
  createExpense(
    @CurrentAuth() auth: AuthContext,
    @Body(new ZodValidationPipe(expenseBody)) body: z.infer<typeof expenseBody>,
    @Req() req: Request,
  ) {
    return this.finance.createExpense(auth, body, metaOf(req));
  }

  @Patch('expenses/:id')
  @RequirePermissions('finance:write')
  updateExpense(
    @CurrentAuth() auth: AuthContext,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(expensePatch)) body: z.infer<typeof expensePatch>,
    @Req() req: Request,
  ) {
    return this.finance.updateExpense(auth, id, body, metaOf(req));
  }

  @Delete('expenses/:id')
  @HttpCode(204)
  @RequirePermissions('finance:write')
  async removeExpense(
    @CurrentAuth() auth: AuthContext,
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: Request,
  ) {
    await this.finance.removeExpense(auth, id, metaOf(req));
  }
}
