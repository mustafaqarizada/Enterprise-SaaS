import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router';
import App from '../App';
import { SESSION, mockApi } from '../test/fakeApi';

const SUMMARY = {
  paidCents: 150000,
  outstandingCents: 75000,
  overdueCents: 25000,
  expensesCents: 30000,
  netCents: 120000,
};
const invoice = (
  id: string,
  number: string,
  customer: string,
  status: string,
  overdue = false,
) => ({
  id,
  number,
  customer,
  description: '',
  amountCents: 50000,
  status,
  issuedOn: '2026-12-01',
  dueOn: '2026-12-31',
  paidOn: null,
  overdue,
});
const INVOICES = {
  items: [
    invoice('i1', 'INV-0002', 'Globex', 'SENT', true),
    invoice('i2', 'INV-0001', 'Initech', 'DRAFT'),
  ],
  total: 2,
  limit: 20,
  offset: 0,
};
const EXPENSES = {
  items: [
    {
      id: 'e1',
      description: 'Cloud hosting',
      vendor: 'AWS',
      category: 'SOFTWARE',
      amountCents: 30000,
      spentOn: '2026-12-10',
    },
  ],
  total: 1,
  limit: 20,
  offset: 0,
};

function renderFinance() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/finance']}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

afterEach(() => vi.unstubAllGlobals());

describe('Finance page', () => {
  it('shows totals, flags overdue invoices, marks one paid, creates an invoice, and lists expenses', async () => {
    const patches: unknown[] = [];
    const created: unknown[] = [];
    mockApi({
      'GET /auth/me': () => ({ json: SESSION }),
      'GET /finance/summary': () => ({ json: SUMMARY }),
      'GET /finance/invoices?limit=20&offset=0': () => ({ json: INVOICES }),
      'GET /finance/expenses?limit=20&offset=0': () => ({ json: EXPENSES }),
      'PATCH /finance/invoices/i1': ({ body }) => {
        patches.push(body);
        return { json: invoice('i1', 'INV-0002', 'Globex', 'PAID') };
      },
      'POST /finance/invoices': ({ body }) => {
        created.push(body);
        return { status: 201, json: invoice('i3', 'INV-0003', 'Umbrella', 'DRAFT') };
      },
    });
    renderFinance();
    const user = userEvent.setup();

    expect(await screen.findByText('$1,500.00')).toBeInTheDocument(); // paid revenue
    const table = await screen.findByRole('table');
    const globex = within(table).getByRole('row', { name: /Globex/ });
    expect(within(globex).getByText('Overdue')).toBeInTheDocument();
    expect(within(globex).getByText('$500.00')).toBeInTheDocument();

    await user.click(within(table).getByRole('button', { name: 'Mark INV-0002 as paid' }));
    await vi.waitFor(() => expect(patches).toEqual([{ status: 'PAID' }]));

    await user.click(screen.getByRole('button', { name: /New invoice/ }));
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByLabelText(/^Customer/), 'Umbrella');
    await user.type(within(dialog).getByLabelText(/^Amount/), '1234.5');
    await user.click(within(dialog).getByRole('button', { name: 'Create invoice' }));
    expect(await screen.findByText('Invoice created')).toBeInTheDocument();
    expect(created[0]).toMatchObject({
      customer: 'Umbrella',
      amountCents: 123450,
      status: 'DRAFT',
    });

    await user.click(screen.getByRole('tab', { name: 'Expenses' }));
    expect(await screen.findByText('Cloud hosting')).toBeInTheDocument();
  });

  it('is read-only without finance:write', async () => {
    mockApi({
      'GET /auth/me': () => ({ json: { ...SESSION, permissions: ['finance:read'] } }),
      'GET /finance/summary': () => ({ json: SUMMARY }),
      'GET /finance/invoices?limit=20&offset=0': () => ({ json: INVOICES }),
    });
    renderFinance();
    await screen.findByRole('table');
    expect(screen.queryByRole('button', { name: /New invoice/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Mark INV-0002 as paid/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Edit INV-0001/ })).not.toBeInTheDocument();
  });

  it('explains the missing permission', async () => {
    mockApi({ 'GET /auth/me': () => ({ json: { ...SESSION, permissions: ['crm:read'] } }) });
    renderFinance();
    expect(await screen.findByRole('alert')).toHaveTextContent('finance:read');
  });
});
