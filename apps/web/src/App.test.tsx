import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import App from './App';
import { SESSION, mockApi } from './test/fakeApi';

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
}

describe('App routing', () => {
  beforeEach(() => {
    mockApi({ 'GET /auth/me': () => ({ json: SESSION }) });
  });
  afterEach(() => vi.unstubAllGlobals());

  it('renders the 404 page for unknown URLs', async () => {
    renderAt('/this-does-not-exist');
    expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeInTheDocument();
  });

  it('lazy-loads a page from its URL', async () => {
    renderAt('/developer/api-keys');
    expect(await screen.findByRole('heading', { level: 1 }, { timeout: 5000 })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Page not found' })).toBeNull();
  });

  it('offers a skip link to the main content', async () => {
    renderAt('/');
    expect(await screen.findByRole('link', { name: 'Skip to main content' })).toHaveAttribute(
      'href',
      '#main-content',
    );
    expect(await screen.findByRole('main')).toHaveAttribute('id', 'main-content');
  });
});
