import { useState } from 'react';
import { AuthLayout } from '../../auth/AuthLayout';
import { useAuth, useSession } from '../../auth/AuthProvider';
import { FormError, describeError } from '../../auth/formParts';
import { initialsOf } from '../../auth/tenants';

export function SelectOrganizationPage() {
  const session = useSession();
  const { switchTenant, logout } = useAuth();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function choose(id: string) {
    setBusyId(id);
    setError(null);
    try {
      await switchTenant(id);
    } catch (err) {
      setError(describeError(err).message);
      setBusyId(null);
    }
  }

  return (
    <AuthLayout
      title="Choose an organization"
      subtitle={`Signed in as ${session.user.email}. Pick the workspace to open.`}
      footer={
        <button
          type="button"
          onClick={() => void logout()}
          className="text-primary font-semibold hover:underline cursor-pointer"
        >
          Sign out
        </button>
      }
    >
      <div className="space-y-2.5">
        <FormError message={error} />
        {session.tenants.length === 0 && (
          <p className="text-body-md text-on-surface-variant">
            You are not a member of any organization yet. Ask an administrator to invite you.
          </p>
        )}
        <ul className="space-y-2.5">
          {session.tenants.map((t) => (
            <li key={t.id}>
              <button
                type="button"
                disabled={busyId !== null}
                onClick={() => void choose(t.id)}
                className="w-full flex items-center gap-3 rounded-xl border border-outline-variant px-3.5 py-3 text-left hover:bg-surface-container-low disabled:opacity-60 cursor-pointer"
              >
                <span
                  aria-hidden="true"
                  className="w-9 h-9 rounded-lg bg-primary text-on-primary flex items-center justify-center text-xs font-bold shrink-0"
                >
                  {initialsOf(t.name)}
                </span>
                <span className="min-w-0">
                  <span className="block text-label-md font-semibold truncate">{t.name}</span>
                  <span className="block text-label-sm text-on-surface-variant">{t.role.name}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </AuthLayout>
  );
}
