import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router';
import App from '../App';
import { SESSION, mockApi } from '../test/fakeApi';

const ROLES = [
  {
    id: 'r1',
    name: 'Owner',
    description: 'Full control.',
    permissions: ['*'],
    isSystem: true,
    memberCount: 1,
  },
  {
    id: 'r4',
    name: 'Member',
    description: 'Standard.',
    permissions: ['users:read'],
    isSystem: true,
    memberCount: 3,
  },
];
const CATALOG = [
  { key: 'users:read', group: 'Users', label: 'View users' },
  { key: 'crm:write', group: 'CRM', label: 'Create and edit CRM records' },
];

function renderRoles() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/roles']}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

afterEach(() => vi.unstubAllGlobals());

describe('Roles page', () => {
  it('shows roles, explains Owner, and creates a custom role', async () => {
    const created: unknown[] = [];
    mockApi({
      'GET /auth/me': () => ({ json: SESSION }),
      'GET /roles': () => ({ json: ROLES }),
      'GET /roles/permissions': () => ({ json: CATALOG }),
      'POST /roles': ({ body }) => {
        created.push(body);
        return {
          status: 201,
          json: { id: 'r9', ...(body as object), isSystem: false, memberCount: 0 },
        };
      },
    });
    renderRoles();
    const user = userEvent.setup();

    const list = await screen.findByRole('list', { name: 'Roles' });
    expect(within(list).getByText('Member')).toBeInTheDocument();
    expect(screen.getByText(/Full access to everything/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'New role' }));
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByLabelText('Name'), 'Support');
    await user.click(within(dialog).getByLabelText('View users'));
    await user.click(within(dialog).getByRole('button', { name: 'Create role' }));
    await vi.waitFor(() =>
      expect(created).toEqual([{ name: 'Support', description: '', permissions: ['users:read'] }]),
    );
  });

  it('is read-only without roles:write, and built-in roles cannot be edited', async () => {
    mockApi({
      'GET /auth/me': () => ({ json: { ...SESSION, permissions: ['roles:read'] } }),
      'GET /roles': () => ({ json: ROLES }),
      'GET /roles/permissions': () => ({ json: CATALOG }),
    });
    renderRoles();
    await screen.findByRole('list', { name: 'Roles' });
    expect(screen.queryByRole('button', { name: 'New role' })).toBeNull();
    await userEvent.setup().click(screen.getByRole('button', { name: /Member/ }));
    expect(await screen.findByText(/Built-in role/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Edit' })).toBeNull();
  });
});
