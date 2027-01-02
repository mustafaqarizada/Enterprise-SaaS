import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router';
import App from '../App';
import { SESSION, mockApi } from '../test/fakeApi';

const DATA = {
  finance: {
    summary: {
      paidCents: 150000,
      outstandingCents: 20000,
      overdueCents: 20000,
      expensesCents: 30000,
      netCents: 120000,
    },
    months: [{ month: '2027-01', revenueCents: 150000, expensesCents: 30000 }],
    overdueCount: 1,
    overdueInvoices: [
      {
        id: 'i1',
        number: 'INV-0002',
        customer: 'Initech',
        amountCents: 20000,
        dueOn: '2026-12-20',
      },
    ],
  },
  crm: {
    contacts: 4,
    totalArr: 5000,
    bySegment: { ENTERPRISE: 1, LEAD: 3, PARTNER: 0, AT_RISK: 0 },
  },
  projects: {
    activeCount: 1,
    openTasks: 2,
    doneTasks: 2,
    overdueTasks: 1,
    urgentTasks: 0,
    upcoming: [
      {
        id: 'p1',
        name: 'Launch',
        dueDate: '2027-02-01',
        taskCount: 4,
        doneCount: 2,
        overdue: false,
      },
    ],
  },
  team: { members: 3 },
  activity: [],
};

function renderDashboard() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/']}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

afterEach(() => vi.unstubAllGlobals());

describe('Dashboard page', () => {
  it('shows figures from the API', async () => {
    mockApi({
      'GET /auth/me': () => ({ json: SESSION }),
      'GET /dashboard': () => ({ json: DATA }),
    });
    renderDashboard();

    expect(await screen.findByText('Initech')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /revenue collected/i })).toHaveTextContent(
      '$1,500.00',
    );
    expect(screen.getByText('Launch')).toBeInTheDocument();
    expect(screen.getByText('2/4 tasks')).toBeInTheDocument();
  });

  it('leaves out sections the role cannot read', async () => {
    mockApi({
      'GET /auth/me': () => ({ json: SESSION }),
      'GET /dashboard': () => ({ json: { ...DATA, finance: null, activity: null } }),
    });
    renderDashboard();

    expect(await screen.findByText('Launch')).toBeInTheDocument();
    expect(screen.queryByText('Revenue collected')).not.toBeInTheDocument();
    expect(screen.queryByText('Overdue Invoices')).not.toBeInTheDocument();
    expect(screen.queryByText('Recent Activity')).not.toBeInTheDocument();
  });

  it('shows an error with a retry that works', async () => {
    let calls = 0;
    mockApi({
      'GET /auth/me': () => ({ json: SESSION }),
      'GET /dashboard': () =>
        ++calls === 1 ? { status: 400, json: { message: 'Nope' } } : { json: DATA },
    });
    renderDashboard();

    await userEvent.click(await screen.findByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Launch')).toBeInTheDocument();
  });
});
