import { afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import App from '../App';
import { SESSION, mockApi } from '../test/fakeApi';

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
}

afterEach(() => vi.unstubAllGlobals());

describe('signed-out behaviour', () => {
  it('sends visitors to the login page', async () => {
    mockApi({
      'GET /auth/me': () => ({ status: 401, json: { message: 'Authentication required' } }),
      'POST /auth/refresh': () => ({ status: 401 }),
    });
    renderAt('/users');
    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument();
  });

  it('shows an error for a wrong password and stays on the page', async () => {
    mockApi({
      'GET /auth/me': () => ({ status: 401 }),
      'POST /auth/refresh': () => ({ status: 401 }),
      'POST /auth/login': () => ({ status: 401, json: { message: 'Invalid email or password' } }),
    });
    renderAt('/login');
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText('Email'), 'a@b.co');
    await user.type(screen.getByLabelText('Password'), 'wrong-password-1');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password');
  });

  it('asks for the two-factor code when the account has it on, then signs in', async () => {
    let signedIn = false;
    mockApi({
      'GET /auth/me': () => (signedIn ? { json: SESSION } : { status: 401 }),
      'POST /auth/refresh': () => ({ status: 401 }),
      'POST /auth/login': () => ({ json: { mfaRequired: true, mfaToken: 'challenge-token-123' } }),
      'POST /auth/mfa/login': ({ body }) => {
        expect(body).toEqual({ mfaToken: 'challenge-token-123', code: '123456' });
        signedIn = true;
        return { json: SESSION };
      },
    });
    renderAt('/login');
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText('Email'), 'a@b.co');
    await user.type(screen.getByLabelText('Password'), 'correct-password-1');
    await user.click(screen.getByRole('button', { name: 'Sign in' }));

    expect(
      await screen.findByRole('heading', { name: 'Two-factor authentication' }),
    ).toBeInTheDocument();
    await user.type(screen.getByLabelText('Authentication code'), '123456');
    await user.click(screen.getByRole('button', { name: 'Verify and sign in' }));
    // Signed in: the app shell (with the sign-out button) appears.
    expect(await screen.findByRole('button', { name: 'Sign out' })).toBeInTheDocument();
  });
});

describe('signed-in behaviour', () => {
  it('shows the real organization and user in the shell, and signs out', async () => {
    let loggedOut = false;
    mockApi({
      'GET /auth/me': () => (loggedOut ? { status: 401 } : { json: SESSION }),
      'POST /auth/refresh': () => ({ status: 401 }),
      'POST /auth/logout': () => {
        loggedOut = true;
        return { status: 204 };
      },
    });
    renderAt('/');
    expect((await screen.findAllByText('Acme Global Inc.')).length).toBeGreaterThan(0);
    expect(screen.getAllByText('Sarah Chen').length).toBeGreaterThan(0);

    await userEvent.setup().click(screen.getByRole('button', { name: 'Sign out' }));
    await waitFor(() =>
      expect(screen.getByRole('heading', { name: 'Sign in' })).toBeInTheDocument(),
    );
  });

  it('makes the user pick an organization when none is active', async () => {
    mockApi({
      'GET /auth/me': () => ({ json: { ...SESSION, activeTenantId: null, permissions: [] } }),
    });
    renderAt('/');
    expect(
      await screen.findByRole('heading', { name: 'Choose an organization' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Acme Global Inc\./ })).toBeInTheDocument();
  });
});

describe('password reset pages', () => {
  it('rejects a reset link without a token', async () => {
    mockApi({
      'GET /auth/me': () => ({ status: 401 }),
      'POST /auth/refresh': () => ({ status: 401 }),
    });
    renderAt('/reset-password');
    expect(await screen.findByRole('heading', { name: 'Link not valid' })).toBeInTheDocument();
  });

  it('forgot-password gives the same confirmation either way', async () => {
    mockApi({
      'GET /auth/me': () => ({ status: 401 }),
      'POST /auth/refresh': () => ({ status: 401 }),
      'POST /auth/forgot-password': () => ({ status: 204 }),
    });
    renderAt('/forgot-password');
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText('Email'), 'anyone@example.com');
    await user.click(screen.getByRole('button', { name: 'Send reset link' }));
    expect(await screen.findByRole('status')).toHaveTextContent('If an account exists');
  });
});
