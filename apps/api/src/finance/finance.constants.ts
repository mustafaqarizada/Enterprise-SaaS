import type { ExpenseCategory, InvoiceStatus } from '@nexus/shared';

// `satisfies` keeps these lists in step with the shared types.
export const INVOICE_STATUSES = [
  'DRAFT',
  'SENT',
  'PAID',
  'VOID',
] as const satisfies readonly InvoiceStatus[];
export const EXPENSE_CATEGORIES = [
  'SOFTWARE',
  'TRAVEL',
  'PAYROLL',
  'MARKETING',
  'OFFICE',
  'OTHER',
] as const satisfies readonly ExpenseCategory[];
/** Largest single amount: $10,000,000 (also keeps sums well inside a 32-bit integer column). */
export const MAX_CENTS = 1_000_000_000;
