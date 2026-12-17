import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ModalShell } from './SharedPrimitives';

describe('ModalShell', () => {
  it('renders nothing when closed', () => {
    render(
      <ModalShell open={false} onClose={() => {}} title="Edit user">
        body
      </ModalShell>,
    );
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('is an accessible dialog named by its title', () => {
    render(
      <ModalShell open onClose={() => {}} title="Edit user" subtitle="Update details">
        <input aria-label="Name" />
      </ModalShell>,
    );
    expect(screen.getByRole('dialog', { name: 'Edit user' })).toHaveAttribute('aria-modal', 'true');
  });

  it('closes on Escape', async () => {
    const onClose = vi.fn();
    render(
      <ModalShell open onClose={onClose} title="Edit user">
        <input aria-label="Name" />
      </ModalShell>,
    );
    await userEvent.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('moves focus into the dialog and keeps Tab inside it', async () => {
    render(
      <ModalShell open onClose={() => {}} title="Edit user">
        <input aria-label="Name" />
      </ModalShell>,
    );
    const dialog = screen.getByRole('dialog');
    expect(dialog.contains(document.activeElement)).toBe(true);
    for (let i = 0; i < 5; i++) await userEvent.tab();
    expect(dialog.contains(document.activeElement)).toBe(true);
  });
});
