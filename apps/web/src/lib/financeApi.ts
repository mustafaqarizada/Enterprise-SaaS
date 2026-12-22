import type {
  Expense,
  ExpenseCategory,
  FinanceSummary,
  Invoice,
  InvoiceStatus,
  Paginated,
} from '@nexus/shared';
import { apiFetch } from './apiClient';

export const INVOICE_STATUSES: { value: InvoiceStatus; label: string }[] = [
  { value: 'DRAFT', label: 'Draft' },
  { value: 'SENT', label: 'Sent' },
  { value: 'PAID', label: 'Paid' },
  { value: 'VOID', label: 'Void' },
];
export const EXPENSE_CATEGORIES: { value: ExpenseCategory; label: string }[] = [
  { value: 'SOFTWARE', label: 'Software' },
  { value: 'TRAVEL', label: 'Travel' },
  { value: 'PAYROLL', label: 'Payroll' },
  { value: 'MARKETING', label: 'Marketing' },
  { value: 'OFFICE', label: 'Office' },
  { value: 'OTHER', label: 'Other' },
];

export interface InvoiceInput {
  customer: string;
  description: string;
  amountCents: number;
  status: InvoiceStatus;
  issuedOn: string;
  dueOn: string;
}
export interface ExpenseInput {
  description: string;
  vendor: string;
  category: ExpenseCategory;
  amountCents: number;
  spentOn: string;
}

const qs = (p: Record<string, string | number | undefined>) => {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(p)) if (v !== undefined && v !== '') sp.set(k, String(v));
  return `?${sp}`;
};

export const financeApi = {
  summary: () => apiFetch<FinanceSummary>('/finance/summary'),
  invoices: (p: { search?: string; status?: string; limit: number; offset: number }) =>
    apiFetch<Paginated<Invoice>>(`/finance/invoices${qs(p)}`),
  createInvoice: (body: InvoiceInput) => apiFetch<Invoice>('/finance/invoices', { body }),
  updateInvoice: (id: string, body: Partial<InvoiceInput>) =>
    apiFetch<Invoice>(`/finance/invoices/${id}`, { method: 'PATCH', body }),
  removeInvoice: (id: string) => apiFetch<void>(`/finance/invoices/${id}`, { method: 'DELETE' }),
  expenses: (p: { limit: number; offset: number }) =>
    apiFetch<Paginated<Expense>>(`/finance/expenses${qs(p)}`),
  createExpense: (body: ExpenseInput) => apiFetch<Expense>('/finance/expenses', { body }),
  updateExpense: (id: string, body: Partial<ExpenseInput>) =>
    apiFetch<Expense>(`/finance/expenses/${id}`, { method: 'PATCH', body }),
  removeExpense: (id: string) => apiFetch<void>(`/finance/expenses/${id}`, { method: 'DELETE' }),
};

export const money = (cents: number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' }).format(cents / 100);

/** "1234.5" -> 123450 cents; NaN-safe (returns 0). */
export const toCents = (dollars: string) => {
  const n = Number.parseFloat(dollars);
  return Number.isFinite(n) && n > 0 ? Math.round(n * 100) : 0;
};
export const toDollars = (cents: number) => (cents / 100).toFixed(2);

export const todayIso = () => new Date().toISOString().slice(0, 10);
export const addDaysIso = (iso: string, n: number) =>
  new Date(Date.parse(`${iso}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);

/** "2027-03-31" -> "Mar 31, 2027", without time-zone shifting. */
export const formatDay = (d: string) =>
  new Date(`${d}T00:00:00Z`).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'UTC',
  });
