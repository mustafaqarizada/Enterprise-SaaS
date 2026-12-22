import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router';
import App from '../App';
import { SESSION, mockApi } from '../test/fakeApi';

const SUMMARY = {
  id: 'd1',
  title: 'Security policy',
  category: 'POLICY',
  status: 'PUBLISHED',
  authorName: 'Sarah Chen',
  createdAt: '2026-12-01T10:00:00.000Z',
  updatedAt: '2026-12-02T10:00:00.000Z',
};
const LIST = { items: [SUMMARY], total: 1, limit: 20, offset: 0 };
const DETAIL = { ...SUMMARY, body: 'Line one.\n<script>alert(1)</script>' };

function renderDocs() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/documents']}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

afterEach(() => vi.unstubAllGlobals());

describe('Documents page', () => {
  it('lists documents, opens one as plain text, edits it, and creates a new one', async () => {
    const patches: unknown[] = [];
    const created: unknown[] = [];
    mockApi({
      'GET /auth/me': () => ({ json: SESSION }),
      'GET /documents?limit=20&offset=0': () => ({ json: LIST }),
      'GET /documents/d1': () => ({ json: DETAIL }),
      'PATCH /documents/d1': ({ body }) => {
        patches.push(body);
        return { json: { ...DETAIL, title: 'Security policy v2' } };
      },
      'POST /documents': ({ body }) => {
        created.push(body);
        return { status: 201, json: { ...DETAIL, id: 'd2', title: 'Retention' } };
      },
    });
    renderDocs();
    const user = userEvent.setup();

    const table = await screen.findByRole('table');
    expect(within(table).getByText('Published')).toBeInTheDocument();

    await user.click(within(table).getByRole('button', { name: /^Security policy/ }));
    const reader = await screen.findByRole('dialog');
    // Markup in a document is shown as text, never run as HTML.
    expect(await within(reader).findByText(/<script>alert\(1\)<\/script>/)).toBeInTheDocument();
    expect(reader.querySelector('script')).toBeNull();

    await user.click(within(reader).getByRole('button', { name: /Edit/ }));
    const editor = await screen.findByRole('dialog', { name: /Edit document/ });
    const title = within(editor).getByLabelText(/^Title/);
    await user.clear(title);
    await user.type(title, 'Security policy v2');
    await user.click(within(editor).getByRole('button', { name: 'Save changes' }));
    expect(await screen.findByText('Document saved')).toBeInTheDocument();
    expect(patches[0]).toMatchObject({ title: 'Security policy v2', category: 'POLICY' });

    await user.click(screen.getByRole('button', { name: /New document/ }));
    const form = await screen.findByRole('dialog', { name: /New document/ });
    await user.type(within(form).getByLabelText(/^Title/), 'Retention');
    await user.click(within(form).getByRole('button', { name: 'Create document' }));
    expect(await screen.findByText('Document created')).toBeInTheDocument();
    expect(created[0]).toMatchObject({ title: 'Retention', category: 'NOTES', status: 'DRAFT' });
  });

  it('is read-only without documents:write', async () => {
    mockApi({
      'GET /auth/me': () => ({ json: { ...SESSION, permissions: ['documents:read'] } }),
      'GET /documents?limit=20&offset=0': () => ({ json: LIST }),
      'GET /documents/d1': () => ({ json: DETAIL }),
    });
    renderDocs();
    const user = userEvent.setup();
    expect(screen.queryByRole('button', { name: /New document/ })).not.toBeInTheDocument();
    await user.click(await screen.findByRole('button', { name: /^Security policy/ }));
    const reader = await screen.findByRole('dialog');
    await within(reader).findByText(/Line one/);
    expect(within(reader).queryByRole('button', { name: /Edit/ })).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /Delete Security policy/ }),
    ).not.toBeInTheDocument();
  });

  it('explains the missing permission', async () => {
    mockApi({ 'GET /auth/me': () => ({ json: { ...SESSION, permissions: ['crm:read'] } }) });
    renderDocs();
    expect(await screen.findByRole('alert')).toHaveTextContent('documents:read');
  });
});
