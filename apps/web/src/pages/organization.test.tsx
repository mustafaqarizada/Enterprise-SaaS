import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router';
import App from '../App';
import { SESSION, mockApi } from '../test/fakeApi';

const ORG = {
  id: 't1',
  name: 'Acme Global Inc.',
  slug: 'acme-global',
  plan: 'starter',
  region: 'us-east-1',
  createdAt: '2026-12-01T10:00:00.000Z',
  memberCount: 4,
};

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/organizations']}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

afterEach(() => vi.unstubAllGlobals());

describe('Organization page', () => {
  it('shows the facts and renames the organization', async () => {
    const patches: unknown[] = [];
    mockApi({
      'GET /auth/me': () => ({ json: SESSION }),
      'GET /organization': () => ({ json: ORG }),
      'PATCH /organization': ({ body }) => {
        patches.push(body);
        return { json: { ...ORG, name: 'Acme Renamed' } };
      },
    });
    renderPage();
    const user = userEvent.setup();

    const input = await screen.findByLabelText('Organization name');
    expect(input).toHaveValue('Acme Global Inc.');
    const facts = within(screen.getByRole('region', { name: 'Plan and hosting' }));
    expect(facts.getByText('Starter')).toBeInTheDocument();
    expect(facts.getByText('us-east-1')).toBeInTheDocument();

    const save = screen.getByRole('button', { name: 'Save changes' });
    expect(save).toBeDisabled(); // nothing changed yet

    await user.clear(input);
    await user.type(input, 'Acme Renamed');
    await user.click(save);

    expect(await screen.findByText('Organization updated')).toBeInTheDocument();
    expect(patches).toEqual([{ name: 'Acme Renamed' }]);
  });

  it('is read-only without settings:write', async () => {
    mockApi({
      'GET /auth/me': () => ({ json: { ...SESSION, permissions: ['users:read'] } }),
      'GET /organization': () => ({ json: ORG }),
    });
    renderPage();
    expect(await screen.findByLabelText('Organization name')).toHaveAttribute('readonly');
    expect(screen.queryByRole('button', { name: 'Save changes' })).not.toBeInTheDocument();
  });
});
