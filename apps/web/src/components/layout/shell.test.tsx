import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router';
import App from '../../App';
import { SESSION, mockApi } from '../../test/fakeApi';

function renderAt(path: string, permissions: string[]) {
  mockApi({
    'GET /auth/me': () => ({ json: { ...SESSION, permissions } }),
  });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
  document.documentElement.classList.remove('dark');
});

describe('navigation', () => {
  it('uses real links and marks the current page', async () => {
    renderAt('/crm', ['*']);
    const nav = await screen.findByRole('navigation', { name: 'Main' });
    const crm = within(nav).getByRole('link', { name: 'CRM & Customers' });
    expect(crm).toHaveAttribute('href', '/crm');
    expect(crm).toHaveAttribute('aria-current', 'page');
    expect(within(nav).getByRole('link', { name: 'Finance & Invoicing' })).not.toHaveAttribute(
      'aria-current',
    );
  });

  it('hides pages the member cannot read, and shows no made-up counters', async () => {
    renderAt('/projects', ['users:read', 'projects:write', 'crm:write', 'documents:write']);
    const nav = await screen.findByRole('navigation', { name: 'Main' });
    expect(within(nav).getByRole('link', { name: 'Projects & Tasks' })).toBeInTheDocument();
    expect(within(nav).queryByRole('link', { name: /Finance/ })).not.toBeInTheDocument();
    expect(within(nav).queryByRole('link', { name: /Audit/ })).not.toBeInTheDocument();
    expect(within(nav).queryByText('142')).not.toBeInTheDocument();
  });
});

describe('dark mode', () => {
  it('toggles, remembers the choice, and sets the page color scheme', async () => {
    renderAt('/', ['*']);
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Switch to dark mode' }));
    expect(document.documentElement).toHaveClass('dark');
    expect(localStorage.getItem('nexus-theme')).toBe('dark');
    await user.click(screen.getByRole('button', { name: 'Switch to light mode' }));
    expect(document.documentElement).not.toHaveClass('dark');
    expect(localStorage.getItem('nexus-theme')).toBe('light');
  });
});
