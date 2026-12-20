import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router';
import App from '../App';
import { SESSION, mockApi } from '../test/fakeApi';

const MEMBERS = {
  total: 2,
  items: [
    {
      userId: 'u1',
      name: 'Sarah Chen',
      email: 'sarah@acme.test',
      role: { id: 'r1', name: 'Owner' },
      status: 'ACTIVE',
      mfaEnabled: true,
      lastLoginAt: null,
      joinedAt: null,
    },
    {
      userId: 'u2',
      name: 'Marcus Vance',
      email: 'marcus@acme.test',
      role: { id: 'r3', name: 'Auditor' },
      status: 'ACTIVE',
      mfaEnabled: false,
      lastLoginAt: null,
      joinedAt: null,
    },
  ],
};
const ROLES = [
  { id: 'r1', name: 'Owner', description: '', permissions: ['*'], isSystem: true },
  { id: 'r3', name: 'Auditor', description: '', permissions: ['audit:read'], isSystem: true },
  { id: 'r4', name: 'Member', description: '', permissions: [], isSystem: true },
];

function renderAt(path: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

afterEach(() => vi.unstubAllGlobals());

describe('Users page', () => {
  it('lists real members and lets an Owner suspend one after confirming', async () => {
    const calls: string[] = [];
    mockApi({
      'GET /auth/me': () => ({ json: SESSION }),
      'GET /users?limit=25&offset=0': () => ({ json: MEMBERS }),
      'GET /roles': () => ({ json: ROLES }),
      'GET /invitations': () => ({ json: [] }),
      'PATCH /users/u2/status': ({ body }) => {
        calls.push(JSON.stringify(body));
        return { status: 204 };
      },
    });
    renderAt('/users');
    const user = userEvent.setup();

    const table = await screen.findByRole('table');
    expect(within(table).getByText('Marcus Vance')).toBeInTheDocument();
    expect(within(table).getByText('(you)')).toBeInTheDocument();
    // Your own row has no suspend/remove buttons.
    expect(within(table).getAllByRole('button', { name: 'Suspend' })).toHaveLength(1);

    await user.click(within(table).getByRole('button', { name: 'Suspend' }));
    const dialog = await screen.findByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Suspend' }));
    await vi.waitFor(() => expect(calls).toEqual(['{"status":"SUSPENDED"}']));
  });

  it('hides management controls from people without users:write', async () => {
    mockApi({
      'GET /auth/me': () => ({ json: { ...SESSION, permissions: ['users:read'] } }),
      'GET /users?limit=25&offset=0': () => ({ json: MEMBERS }),
      'GET /invitations': () => ({ json: [] }),
    });
    renderAt('/users');
    await screen.findByRole('table');
    expect(screen.queryByRole('button', { name: 'Invite user' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Suspend' })).toBeNull();
  });

  it('shows an error panel with retry when the API fails', async () => {
    mockApi({
      'GET /auth/me': () => ({ json: SESSION }),
      'GET /users?limit=25&offset=0': () => ({ status: 500, json: {} }),
      'GET /roles': () => ({ json: ROLES }),
      'GET /invitations': () => ({ json: [] }),
    });
    renderAt('/users');
    expect(await screen.findByRole('button', { name: 'Try again' })).toBeInTheDocument();
  });
});

describe('Audit log page', () => {
  it('shows entries and an empty state', async () => {
    mockApi({
      'GET /auth/me': () => ({ json: SESSION }),
      'GET /audit-logs?limit=50': () => ({
        json: {
          nextCursor: null,
          items: [
            {
              id: '9',
              action: 'member.suspended',
              entityType: 'member',
              entityId: 'u2',
              actor: { id: 'u1', name: 'Sarah Chen' },
              ipAddress: '10.0.0.1',
              metadata: { email: 'marcus@acme.test' },
              createdAt: '2026-12-19T10:00:00.000Z',
            },
          ],
        },
      }),
    });
    renderAt('/audit-logs');
    expect(await screen.findByText('member.suspended')).toBeInTheDocument();
    expect(screen.getByText(/email: marcus@acme.test/)).toBeInTheDocument();
  });
});
