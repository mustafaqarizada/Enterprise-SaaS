import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router';
import App from '../App';
import { SESSION, mockApi } from '../test/fakeApi';

const PROJECT = {
  id: 'p1',
  name: 'Website relaunch',
  description: 'New marketing site.',
  status: 'ACTIVE',
  dueDate: '2027-03-31',
  taskCount: 2,
  doneCount: 1,
  createdAt: '2026-12-01T10:00:00.000Z',
};
const task = (id: string, title: string, status: string) => ({
  id,
  projectId: 'p1',
  title,
  description: '',
  status,
  priority: 'NORMAL',
  assigneeId: null,
  assigneeName: null,
  dueDate: null,
  createdAt: PROJECT.createdAt,
});
const DETAIL = {
  ...PROJECT,
  tasks: [task('t1', 'Design mockups', 'DONE'), task('t2', 'Build pages', 'BACKLOG')],
};

function renderProjects() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/projects']}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

afterEach(() => vi.unstubAllGlobals());

describe('Projects page', () => {
  it('shows progress and a board, moves a task, and adds a project', async () => {
    const moves: unknown[] = [];
    const created: unknown[] = [];
    mockApi({
      'GET /auth/me': () => ({ json: SESSION }),
      'GET /projects': () => ({ json: [PROJECT] }),
      'GET /projects/p1': () => ({ json: DETAIL }),
      'GET /users?status=ACTIVE&limit=100&offset=0': () => ({
        json: { items: [], total: 0, limit: 100, offset: 0 },
      }),
      'PATCH /tasks/t2': ({ body }) => {
        moves.push(body);
        return { json: task('t2', 'Build pages', 'IN_PROGRESS') };
      },
      'POST /projects': ({ body }) => {
        created.push(body);
        return {
          status: 201,
          json: { ...PROJECT, id: 'p2', name: 'Mobile app', taskCount: 0, doneCount: 0 },
        };
      },
    });
    renderProjects();
    const user = userEvent.setup();

    expect(await screen.findByText('1 of 2 tasks done · due Mar 31, 2027')).toBeInTheDocument();
    const board = await screen.findByRole('region', { name: 'Board for Website relaunch' });
    expect(
      within(within(board).getByRole('region', { name: 'Done' })).getByText('Design mockups'),
    ).toBeInTheDocument();
    expect(
      within(within(board).getByRole('region', { name: 'Backlog' })).getByText('Build pages'),
    ).toBeInTheDocument();

    await user.selectOptions(within(board).getByLabelText('Status of Build pages'), 'IN_PROGRESS');
    await vi.waitFor(() => expect(moves).toEqual([{ status: 'IN_PROGRESS' }]));

    await user.click(screen.getByRole('button', { name: /New project/ }));
    const dialog = await screen.findByRole('dialog');
    await user.type(within(dialog).getByLabelText(/^Name/), 'Mobile app');
    await user.click(within(dialog).getByRole('button', { name: 'Create project' }));
    expect(await screen.findByText('Project created')).toBeInTheDocument();
    expect(created[0]).toMatchObject({ name: 'Mobile app', status: 'ACTIVE', dueDate: null });
  });

  it('is read-only without projects:write', async () => {
    mockApi({
      'GET /auth/me': () => ({ json: { ...SESSION, permissions: ['projects:read'] } }),
      'GET /projects': () => ({ json: [PROJECT] }),
      'GET /projects/p1': () => ({ json: DETAIL }),
    });
    renderProjects();
    await screen.findByRole('region', { name: 'Board for Website relaunch' });
    expect(screen.queryByRole('button', { name: /New project/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Add task/ })).not.toBeInTheDocument();
    expect(screen.queryByLabelText('Status of Build pages')).not.toBeInTheDocument();
  });

  it('explains the missing permission', async () => {
    mockApi({ 'GET /auth/me': () => ({ json: { ...SESSION, permissions: ['users:read'] } }) });
    renderProjects();
    expect(await screen.findByRole('alert')).toHaveTextContent('projects:read');
  });
});
