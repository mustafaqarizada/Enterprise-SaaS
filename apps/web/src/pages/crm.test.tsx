import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router';
import App from '../App';
import { SESSION, mockApi } from '../test/fakeApi';

const ADA = {
  id: 'c1',
  name: 'Ada Lovelace',
  title: 'CTO',
  company: 'Analytical Co',
  email: 'ada@example.com',
  phone: '',
  segment: 'ENTERPRISE',
  stage: 'Negotiation',
  arr: 120000,
  ownerId: 'u1',
  ownerName: 'Sarah Chen',
  createdAt: '2026-12-01T10:00:00.000Z',
  updatedAt: '2026-12-01T10:00:00.000Z',
};
const SUMMARY = {
  contacts: 1,
  totalArr: 120000,
  bySegment: { ENTERPRISE: 1, LEAD: 0, PARTNER: 0, AT_RISK: 0 },
};

function renderCrm() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/crm']}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

afterEach(() => vi.unstubAllGlobals());

describe('CRM page', () => {
  it('lists contacts, shows details and notes, and adds a note and a contact', async () => {
    const notes: unknown[] = [];
    const created: unknown[] = [];
    mockApi({
      'GET /auth/me': () => ({ json: SESSION }),
      'GET /crm/summary': () => ({ json: SUMMARY }),
      'GET /crm/contacts?limit=20&offset=0': () => ({
        json: { items: [ADA], total: 1, limit: 20, offset: 0 },
      }),
      'GET /crm/contacts/c1': () => ({
        json: {
          ...ADA,
          notes: [
            { id: 'n1', body: 'Wants SSO.', authorName: 'Sarah Chen', createdAt: ADA.createdAt },
          ],
        },
      }),
      'POST /crm/contacts/c1/notes': ({ body }) => {
        notes.push(body);
        return {
          status: 201,
          json: { id: 'n2', body: 'x', authorName: 'Sarah Chen', createdAt: ADA.createdAt },
        };
      },
      'POST /crm/contacts': ({ body }) => {
        created.push(body);
        return { status: 201, json: { ...ADA, id: 'c2', name: 'Grace Hopper' } };
      },
    });
    renderCrm();
    const user = userEvent.setup();

    const table = await screen.findByRole('table');
    expect(within(table).getByText('Ada Lovelace')).toBeInTheDocument();
    expect(screen.getAllByText('$120,000').length).toBeGreaterThan(0);

    await user.click(within(table).getByRole('button', { name: /Ada Lovelace/ }));
    const panel = await screen.findByRole('complementary', { name: 'Details for Ada Lovelace' });
    expect(within(panel).getByText('Wants SSO.')).toBeInTheDocument();

    await user.type(within(panel).getByLabelText('Add a note'), 'Send the quote');
    await user.click(within(panel).getByRole('button', { name: 'Add note' }));
    await vi.waitFor(() => expect(notes).toEqual([{ body: 'Send the quote' }]));

    await user.click(screen.getByRole('button', { name: /Add contact/ }));
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByLabelText(/^Name/), 'Grace Hopper');
    await user.type(within(dialog).getByLabelText(/^Company/), 'Navy Labs');
    await user.click(within(dialog).getByRole('button', { name: 'Add contact' }));
    expect(await screen.findByText('Contact added')).toBeInTheDocument();
    expect(created[0]).toMatchObject({
      name: 'Grace Hopper',
      company: 'Navy Labs',
      segment: 'LEAD',
    });
  });

  it('is read-only without crm:write, and blocked without crm:read', async () => {
    mockApi({
      'GET /auth/me': () => ({ json: { ...SESSION, permissions: ['crm:read'] } }),
      'GET /crm/summary': () => ({ json: SUMMARY }),
      'GET /crm/contacts?limit=20&offset=0': () => ({
        json: { items: [ADA], total: 1, limit: 20, offset: 0 },
      }),
      'GET /crm/contacts/c1': () => ({ json: { ...ADA, notes: [] } }),
    });
    renderCrm();
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: /Ada Lovelace/ }));
    await screen.findByRole('complementary', { name: 'Details for Ada Lovelace' });
    expect(screen.queryByRole('button', { name: /Add contact/ })).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Add a note')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Edit contact' })).not.toBeInTheDocument();
  });

  it('explains the missing permission instead of loading', async () => {
    mockApi({ 'GET /auth/me': () => ({ json: { ...SESSION, permissions: ['users:read'] } }) });
    renderCrm();
    expect(await screen.findByRole('alert')).toHaveTextContent('crm:read');
  });
});
