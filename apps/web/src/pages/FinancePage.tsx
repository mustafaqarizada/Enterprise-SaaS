import { useState } from 'react';
import type { FormEvent } from 'react';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import type { Expense, ExpenseCategory, Invoice, InvoiceStatus } from '@nexus/shared';
import { useSession } from '../auth/AuthProvider';
import { useCan } from '../auth/useCan';
import { FormError, SubmitButton, TextField, describeError } from '../auth/formParts';
import { EmptyPanel, ErrorPanel, LoadingRows } from '../components/ui/QueryStates';
import { ModalShell } from '../components/ui/SharedPrimitives';
import {
  EXPENSE_CATEGORIES,
  INVOICE_STATUSES,
  addDaysIso,
  financeApi,
  formatDay,
  money,
  toCents,
  toDollars,
  todayIso,
} from '../lib/financeApi';
import type { ExpenseInput, InvoiceInput } from '../lib/financeApi';
import type { ToastType } from '../types';

type Toast = (message: string, type?: ToastType) => void;
const PAGE_SIZE = 20;

const fieldClass =
  'w-full rounded-xl border border-outline-variant bg-surface-container-lowest px-3.5 py-2.5 text-body-md outline-none focus:border-primary focus:ring-2 focus:ring-primary/25';
const STATUS_STYLE: Record<InvoiceStatus, string> = {
  DRAFT: 'bg-surface-container text-on-surface-variant',
  SENT: 'bg-primary/10 text-primary',
  PAID: 'bg-emerald-100 text-emerald-800',
  VOID: 'bg-surface-container text-on-surface-variant line-through',
};
const label = <T extends string>(list: { value: T; label: string }[], v: T) =>
  list.find((x) => x.value === v)?.label ?? v;

type Tab = 'invoices' | 'expenses';

export function FinancePage({ onShowToast }: { onShowToast: Toast }) {
  const session = useSession();
  const canRead = useCan('finance:read');
  const canWrite = useCan('finance:write');
  const tenantKey = session.activeTenantId;
  const [tab, setTab] = useState<Tab>('invoices');

  const summary = useQuery({
    queryKey: ['finance', tenantKey, 'summary'],
    queryFn: financeApi.summary,
    enabled: canRead,
  });

  if (!canRead) {
    return (
      <div className="space-y-2">
        <h1 className="text-headline-lg font-semibold">Finance</h1>
        <p role="alert" className="text-body-md text-on-surface-variant">
          You need the finance:read permission to see this page.
        </p>
      </div>
    );
  }

  const s = summary.data;
  const cards: [string, string, boolean?][] = [
    ['Paid revenue', s ? money(s.paidCents) : '–'],
    ['Outstanding', s ? money(s.outstandingCents) : '–'],
    ['Overdue', s ? money(s.overdueCents) : '–', !!s && s.overdueCents > 0],
    ['Expenses', s ? money(s.expensesCents) : '–'],
    ['Net', s ? money(s.netCents) : '–'],
  ];

  return (
    <div className="space-y-space-lg">
      <div>
        <h1 className="text-headline-lg font-semibold">Finance</h1>
        <p className="text-body-sm text-on-surface-variant mt-1">
          Invoices you send, money you spend and where you stand. All amounts are in US dollars.
        </p>
      </div>

      <dl className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        {cards.map(([name, value, warn]) => (
          <div
            key={name}
            className="bg-surface-container-lowest border border-surface-container rounded-2xl p-4"
          >
            <dt className="text-label-sm text-on-surface-variant">{name}</dt>
            <dd
              className={`text-headline-sm font-bold mt-1 tabular-nums ${warn ? 'text-error' : ''}`}
            >
              {value}
            </dd>
          </div>
        ))}
      </dl>

      <div
        role="tablist"
        aria-label="Finance sections"
        className="flex gap-1 border-b border-surface-container"
      >
        {(['invoices', 'expenses'] as const).map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            id={`tab-${t}`}
            aria-selected={tab === t}
            aria-controls={`panel-${t}`}
            onClick={() => setTab(t)}
            className={`px-4 py-2 text-label-md font-semibold -mb-px border-b-2 cursor-pointer ${
              tab === t
                ? 'border-primary text-primary'
                : 'border-transparent text-on-surface-variant'
            }`}
          >
            {t === 'invoices' ? 'Invoices' : 'Expenses'}
          </button>
        ))}
      </div>

      <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
        {tab === 'invoices' ? (
          <InvoicesPanel canWrite={canWrite} tenantKey={tenantKey} onShowToast={onShowToast} />
        ) : (
          <ExpensesPanel canWrite={canWrite} tenantKey={tenantKey} onShowToast={onShowToast} />
        )}
      </div>
    </div>
  );
}

function Pager({
  offset,
  total,
  onChange,
}: {
  offset: number;
  total: number;
  onChange: (offset: number) => void;
}) {
  if (total <= PAGE_SIZE) return null;
  return (
    <nav
      aria-label="Pagination"
      className="flex items-center justify-between p-3 border-t border-surface-container text-label-md"
    >
      <span>
        {offset + 1}–{Math.min(offset + PAGE_SIZE, total)} of {total}
      </span>
      <span className="flex gap-1">
        <button
          type="button"
          aria-label="Previous page"
          disabled={offset === 0}
          onClick={() => onChange(Math.max(0, offset - PAGE_SIZE))}
          className="p-1.5 rounded-lg hover:bg-surface-container disabled:opacity-40 cursor-pointer"
        >
          <ChevronLeft className="w-4 h-4" />
        </button>
        <button
          type="button"
          aria-label="Next page"
          disabled={offset + PAGE_SIZE >= total}
          onClick={() => onChange(offset + PAGE_SIZE)}
          className="p-1.5 rounded-lg hover:bg-surface-container disabled:opacity-40 cursor-pointer"
        >
          <ChevronRight className="w-4 h-4" />
        </button>
      </span>
    </nav>
  );
}

function ConfirmDelete({
  open,
  title,
  subtitle,
  busy,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  title: string;
  subtitle: string;
  busy: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <ModalShell
      open={open}
      onClose={onCancel}
      title={title}
      subtitle={subtitle}
      maxWidth="max-w-md"
    >
      <div className="flex justify-end gap-2 pt-2">
        <button
          type="button"
          onClick={onCancel}
          className="px-4 py-2 rounded-xl text-label-md font-semibold hover:bg-surface-container cursor-pointer"
        >
          Cancel
        </button>
        <SubmitButton type="button" variant="danger" busy={busy} onClick={onConfirm}>
          Delete
        </SubmitButton>
      </div>
    </ModalShell>
  );
}

function InvoicesPanel({
  canWrite,
  tenantKey,
  onShowToast,
}: {
  canWrite: boolean;
  tenantKey: string | null;
  onShowToast: Toast;
}) {
  const qc = useQueryClient();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [offset, setOffset] = useState(0);
  const [form, setForm] = useState<{ editing: Invoice | null } | null>(null);
  const [deleting, setDeleting] = useState<Invoice | null>(null);

  const list = useQuery({
    queryKey: ['finance', tenantKey, 'invoices', search, status, offset],
    queryFn: () => financeApi.invoices({ search, status, limit: PAGE_SIZE, offset }),
    placeholderData: keepPreviousData,
  });
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ['finance', tenantKey] });
    void qc.invalidateQueries({ queryKey: ['audit'] });
  };
  const onError = (err: unknown) => onShowToast(describeError(err).message, 'error');

  const markPaid = useMutation({
    mutationFn: (id: string) => financeApi.updateInvoice(id, { status: 'PAID' }),
    onSuccess: () => {
      onShowToast('Invoice marked as paid', 'success');
      refresh();
    },
    onError,
  });
  const remove = useMutation({
    mutationFn: (id: string) => financeApi.removeInvoice(id),
    onSuccess: () => {
      onShowToast('Invoice deleted', 'success');
      setDeleting(null);
      refresh();
    },
    onError: (err) => {
      setDeleting(null);
      onError(err);
    },
  });

  const items = list.data?.items ?? [];
  const total = list.data?.total ?? 0;

  return (
    <section
      aria-label="Invoices"
      className="bg-surface-container-lowest border border-surface-container rounded-2xl overflow-hidden"
    >
      <div className="flex flex-col sm:flex-row gap-2 p-3 border-b border-surface-container">
        <label className="relative flex-1">
          <span className="sr-only">Search invoices</span>
          <Search
            className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant"
            aria-hidden="true"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setOffset(0);
            }}
            placeholder="Search customer or number"
            className="w-full rounded-xl border border-outline-variant bg-surface-container-lowest pl-9 pr-3 py-2 text-body-md outline-none focus:border-primary"
          />
        </label>
        <label>
          <span className="sr-only">Filter by status</span>
          <select
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setOffset(0);
            }}
            className={fieldClass + ' !py-2'}
          >
            <option value="">All statuses</option>
            {INVOICE_STATUSES.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
        </label>
        {canWrite ? (
          <button
            type="button"
            onClick={() => setForm({ editing: null })}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-primary text-on-primary px-4 py-2 text-label-md font-semibold hover:opacity-90 cursor-pointer"
          >
            <Plus className="w-4 h-4" aria-hidden="true" /> New invoice
          </button>
        ) : null}
      </div>

      {list.isPending ? (
        <LoadingRows />
      ) : list.isError ? (
        <ErrorPanel message={describeError(list.error).message} onRetry={() => list.refetch()} />
      ) : items.length === 0 ? (
        <EmptyPanel title={search || status ? 'No matching invoices' : 'No invoices yet'}>
          {canWrite && !search && !status ? 'Create your first invoice.' : null}
        </EmptyPanel>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-surface-container-low text-label-sm text-on-surface-variant">
                <th scope="col" className="px-4 py-2.5 font-medium">
                  Invoice
                </th>
                <th scope="col" className="px-4 py-2.5 font-medium">
                  Status
                </th>
                <th scope="col" className="px-4 py-2.5 font-medium hidden md:table-cell">
                  Due
                </th>
                <th scope="col" className="px-4 py-2.5 font-medium text-right">
                  Amount
                </th>
                {canWrite ? (
                  <th scope="col" className="px-4 py-2.5 font-medium text-right">
                    <span className="sr-only">Actions</span>
                  </th>
                ) : null}
              </tr>
            </thead>
            <tbody>
              {items.map((inv) => (
                <tr key={inv.id} className="border-t border-surface-container">
                  <td className="px-4 py-2.5">
                    <span className="block text-body-md font-semibold">{inv.customer}</span>
                    <span className="block text-label-sm text-on-surface-variant">
                      {inv.number}
                    </span>
                  </td>
                  <td className="px-4 py-2.5">
                    <span
                      className={`rounded-full px-2 py-0.5 text-label-sm font-semibold ${STATUS_STYLE[inv.status]}`}
                    >
                      {label(INVOICE_STATUSES, inv.status)}
                    </span>
                    {inv.overdue ? (
                      <span className="ml-1.5 rounded-full px-2 py-0.5 text-label-sm font-semibold bg-error-container text-on-error-container">
                        Overdue
                      </span>
                    ) : null}
                  </td>
                  <td className="px-4 py-2.5 hidden md:table-cell text-body-sm">
                    {formatDay(inv.dueOn)}
                  </td>
                  <td className="px-4 py-2.5 text-right tabular-nums text-body-md">
                    {money(inv.amountCents)}
                  </td>
                  {canWrite ? (
                    <td className="px-4 py-2.5 text-right whitespace-nowrap">
                      {inv.status === 'SENT' ? (
                        <button
                          type="button"
                          aria-label={`Mark ${inv.number} as paid`}
                          onClick={() => markPaid.mutate(inv.id)}
                          className="p-2 rounded-lg hover:bg-surface-container text-emerald-700 cursor-pointer"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                        </button>
                      ) : null}
                      <button
                        type="button"
                        aria-label={`Edit ${inv.number}`}
                        onClick={() => setForm({ editing: inv })}
                        className="p-2 rounded-lg hover:bg-surface-container cursor-pointer"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      {inv.status === 'DRAFT' || inv.status === 'VOID' ? (
                        <button
                          type="button"
                          aria-label={`Delete ${inv.number}`}
                          onClick={() => setDeleting(inv)}
                          className="p-2 rounded-lg hover:bg-error-container text-error cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      ) : null}
                    </td>
                  ) : null}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pager offset={offset} total={total} onChange={setOffset} />

      <InvoiceForm
        key={form?.editing?.id ?? 'new'}
        state={form}
        onClose={() => setForm(null)}
        onSaved={(created) => {
          setForm(null);
          onShowToast(created ? 'Invoice created' : 'Invoice updated', 'success');
          refresh();
        }}
      />
      <ConfirmDelete
        open={!!deleting}
        title="Delete invoice?"
        subtitle={`${deleting?.number ?? ''} for ${deleting?.customer ?? ''} will be permanently deleted.`}
        busy={remove.isPending}
        onCancel={() => setDeleting(null)}
        onConfirm={() => deleting && remove.mutate(deleting.id)}
      />
    </section>
  );
}

function InvoiceForm({
  state,
  onClose,
  onSaved,
}: {
  state: { editing: Invoice | null } | null;
  onClose: () => void;
  onSaved: (created: boolean) => void;
}) {
  const editing = state?.editing ?? null;
  const [customer, setCustomer] = useState(editing?.customer ?? '');
  const [description, setDescription] = useState(editing?.description ?? '');
  const [amount, setAmount] = useState(editing ? toDollars(editing.amountCents) : '');
  const [status, setStatus] = useState<InvoiceStatus>(editing?.status ?? 'DRAFT');
  const [issuedOn, setIssuedOn] = useState(editing?.issuedOn ?? todayIso());
  const [dueOn, setDueOn] = useState(editing?.dueOn ?? addDaysIso(todayIso(), 30));
  const [error, setError] = useState<{ message: string; fields: Record<string, string> } | null>(
    null,
  );

  const save = useMutation({
    mutationFn: () => {
      const body: InvoiceInput = {
        customer,
        description,
        amountCents: toCents(amount),
        status,
        issuedOn,
        dueOn,
      };
      return editing ? financeApi.updateInvoice(editing.id, body) : financeApi.createInvoice(body);
    },
    onSuccess: () => onSaved(!editing),
    onError: (err) => setError(describeError(err)),
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    save.mutate();
  };

  return (
    <ModalShell
      open={!!state}
      onClose={onClose}
      title={editing ? `Edit ${editing.number}` : 'New invoice'}
      maxWidth="max-w-lg"
    >
      <form onSubmit={submit} className="space-y-4" noValidate>
        {error && Object.keys(error.fields).length === 0 ? (
          <FormError message={error.message} />
        ) : null}
        <TextField
          label="Customer"
          value={customer}
          onChange={(e) => setCustomer(e.target.value)}
          error={error?.fields.customer}
          required
        />
        <TextField
          label="Description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          maxLength={500}
        />
        <div className="grid sm:grid-cols-2 gap-4">
          <TextField
            label="Amount (USD)"
            type="number"
            min={0}
            step="0.01"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            error={error?.fields.amountCents}
            required
          />
          <label className="block">
            <span className="block text-label-md font-semibold mb-1.5">Status</span>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as InvoiceStatus)}
              className={fieldClass}
            >
              {INVOICE_STATUSES.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>
          <TextField
            label="Issue date"
            type="date"
            value={issuedOn}
            onChange={(e) => setIssuedOn(e.target.value)}
            error={error?.fields.issuedOn}
          />
          <TextField
            label="Due date"
            type="date"
            value={dueOn}
            onChange={(e) => setDueOn(e.target.value)}
            error={error?.fields.dueOn}
          />
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-label-md font-semibold hover:bg-surface-container cursor-pointer"
          >
            Cancel
          </button>
          <SubmitButton
            busy={save.isPending}
            disabled={customer.trim().length < 2 || toCents(amount) <= 0 || !issuedOn || !dueOn}
          >
            {editing ? 'Save changes' : 'Create invoice'}
          </SubmitButton>
        </div>
      </form>
    </ModalShell>
  );
}

function ExpensesPanel({
  canWrite,
  tenantKey,
  onShowToast,
}: {
  canWrite: boolean;
  tenantKey: string | null;
  onShowToast: Toast;
}) {
  const qc = useQueryClient();
  const [offset, setOffset] = useState(0);
  const [form, setForm] = useState<{ editing: Expense | null } | null>(null);
  const [deleting, setDeleting] = useState<Expense | null>(null);

  const list = useQuery({
    queryKey: ['finance', tenantKey, 'expenses', offset],
    queryFn: () => financeApi.expenses({ limit: PAGE_SIZE, offset }),
    placeholderData: keepPreviousData,
  });
  const refresh = () => {
    void qc.invalidateQueries({ queryKey: ['finance', tenantKey] });
    void qc.invalidateQueries({ queryKey: ['audit'] });
  };
  const remove = useMutation({
    mutationFn: (id: string) => financeApi.removeExpense(id),
    onSuccess: () => {
      onShowToast('Expense deleted', 'success');
      setDeleting(null);
      refresh();
    },
    onError: (err) => onShowToast(describeError(err).message, 'error'),
  });

  const items = list.data?.items ?? [];
  const total = list.data?.total ?? 0;

  return (
    <section
      aria-label="Expenses"
      className="bg-surface-container-lowest border border-surface-container rounded-2xl overflow-hidden"
    >
      {canWrite ? (
        <div className="flex justify-end p-3 border-b border-surface-container">
          <button
            type="button"
            onClick={() => setForm({ editing: null })}
            className="inline-flex items-center gap-1.5 rounded-xl bg-primary text-on-primary px-4 py-2 text-label-md font-semibold hover:opacity-90 cursor-pointer"
          >
            <Plus className="w-4 h-4" aria-hidden="true" /> Add expense
          </button>
        </div>
      ) : null}

      {list.isPending ? (
        <LoadingRows />
      ) : list.isError ? (
        <ErrorPanel message={describeError(list.error).message} onRetry={() => list.refetch()} />
      ) : items.length === 0 ? (
        <EmptyPanel title="No expenses yet">
          {canWrite ? 'Record your first expense.' : null}
        </EmptyPanel>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr className="bg-surface-container-low text-label-sm text-on-surface-variant">
                <th scope="col" className="px-4 py-2.5 font-medium">
                  Expense
                </th>
                <th scope="col" className="px-4 py-2.5 font-medium hidden md:table-cell">
                  Category
                </th>
                <th scope="col" className="px-4 py-2.5 font-medium hidden md:table-cell">
                  Date
                </th>
                <th scope="col" className="px-4 py-2.5 font-medium text-right">
                  Amount
                </th>
                {canWrite ? (
                  <th scope="col" className="px-4 py-2.5 font-medium text-right">
                    <span className="sr-only">Actions</span>
                  </th>
                ) : null}
              </tr>
            </thead>
            <tbody>
              {items.map((x) => (
                <tr key={x.id} className="border-t border-surface-container">
                  <td className="px-4 py-2.5">
                    <span className="block text-body-md font-semibold">{x.description}</span>
                    {x.vendor ? (
                      <span className="block text-label-sm text-on-surface-variant">
                        {x.vendor}
                      </span>
                    ) : null}
                  </td>
                  <td className="px-4 py-2.5 hidden md:table-cell text-body-sm">
                    {label(EXPENSE_CATEGORIES, x.category)}
                  </td>
                  <td className="px-4 py-2.5 hidden md:table-cell text-body-sm">
                    {formatDay(x.spentOn)}
                  </td>
                  <td className="px-4 py-2.5 text-right tabular-nums text-body-md">
                    {money(x.amountCents)}
                  </td>
                  {canWrite ? (
                    <td className="px-4 py-2.5 text-right whitespace-nowrap">
                      <button
                        type="button"
                        aria-label={`Edit ${x.description}`}
                        onClick={() => setForm({ editing: x })}
                        className="p-2 rounded-lg hover:bg-surface-container cursor-pointer"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${x.description}`}
                        onClick={() => setDeleting(x)}
                        className="p-2 rounded-lg hover:bg-error-container text-error cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  ) : null}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <Pager offset={offset} total={total} onChange={setOffset} />

      <ExpenseForm
        key={form?.editing?.id ?? 'new'}
        state={form}
        onClose={() => setForm(null)}
        onSaved={(created) => {
          setForm(null);
          onShowToast(created ? 'Expense added' : 'Expense updated', 'success');
          refresh();
        }}
      />
      <ConfirmDelete
        open={!!deleting}
        title="Delete expense?"
        subtitle={`${deleting?.description ?? ''} will be permanently deleted.`}
        busy={remove.isPending}
        onCancel={() => setDeleting(null)}
        onConfirm={() => deleting && remove.mutate(deleting.id)}
      />
    </section>
  );
}

function ExpenseForm({
  state,
  onClose,
  onSaved,
}: {
  state: { editing: Expense | null } | null;
  onClose: () => void;
  onSaved: (created: boolean) => void;
}) {
  const editing = state?.editing ?? null;
  const [description, setDescription] = useState(editing?.description ?? '');
  const [vendor, setVendor] = useState(editing?.vendor ?? '');
  const [category, setCategory] = useState<ExpenseCategory>(editing?.category ?? 'OTHER');
  const [amount, setAmount] = useState(editing ? toDollars(editing.amountCents) : '');
  const [spentOn, setSpentOn] = useState(editing?.spentOn ?? todayIso());
  const [error, setError] = useState<{ message: string; fields: Record<string, string> } | null>(
    null,
  );

  const save = useMutation({
    mutationFn: () => {
      const body: ExpenseInput = {
        description,
        vendor,
        category,
        amountCents: toCents(amount),
        spentOn,
      };
      return editing ? financeApi.updateExpense(editing.id, body) : financeApi.createExpense(body);
    },
    onSuccess: () => onSaved(!editing),
    onError: (err) => setError(describeError(err)),
  });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    save.mutate();
  };

  return (
    <ModalShell
      open={!!state}
      onClose={onClose}
      title={editing ? 'Edit expense' : 'Add expense'}
      maxWidth="max-w-lg"
    >
      <form onSubmit={submit} className="space-y-4" noValidate>
        {error && Object.keys(error.fields).length === 0 ? (
          <FormError message={error.message} />
        ) : null}
        <TextField
          label="Description"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          error={error?.fields.description}
          required
        />
        <div className="grid sm:grid-cols-2 gap-4">
          <TextField label="Vendor" value={vendor} onChange={(e) => setVendor(e.target.value)} />
          <label className="block">
            <span className="block text-label-md font-semibold mb-1.5">Category</span>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
              className={fieldClass}
            >
              {EXPENSE_CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </label>
          <TextField
            label="Amount (USD)"
            type="number"
            min={0}
            step="0.01"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            error={error?.fields.amountCents}
            required
          />
          <TextField
            label="Date"
            type="date"
            value={spentOn}
            onChange={(e) => setSpentOn(e.target.value)}
            error={error?.fields.spentOn}
          />
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-label-md font-semibold hover:bg-surface-container cursor-pointer"
          >
            Cancel
          </button>
          <SubmitButton
            busy={save.isPending}
            disabled={description.trim().length < 2 || toCents(amount) <= 0 || !spentOn}
          >
            {editing ? 'Save changes' : 'Add expense'}
          </SubmitButton>
        </div>
      </form>
    </ModalShell>
  );
}
