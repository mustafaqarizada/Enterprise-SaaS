import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router';
import { Loader2 } from 'lucide-react';
import { SelectOrganizationPage } from '../pages/auth/SelectOrganizationPage';
import { AuthLayout } from './AuthLayout';
import { useAuth } from './AuthProvider';

/**
 * Guards every signed-in page. Signed out -> login (remembering where they were going).
 * Signed in but no organization chosen yet -> the organization picker.
 */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { state, retry } = useAuth();
  const location = useLocation();

  if (state.status === 'loading') {
    return (
      <div
        role="status"
        aria-live="polite"
        className="min-h-screen flex items-center justify-center text-on-surface-variant"
      >
        <Loader2 className="w-6 h-6 animate-spin" aria-hidden="true" />
        <span className="sr-only">Loading</span>
      </div>
    );
  }
  if (state.status === 'error') {
    return (
      <AuthLayout title="Connection problem" subtitle={state.message}>
        <button
          type="button"
          onClick={retry}
          className="w-full rounded-xl bg-primary text-on-primary px-4 py-2.5 text-label-md font-semibold cursor-pointer"
        >
          Try again
        </button>
      </AuthLayout>
    );
  }
  if (state.status === 'anonymous') {
    const from = location.pathname + location.search;
    return <Navigate to="/login" replace state={{ from }} />;
  }
  if (!state.session.activeTenantId) return <SelectOrganizationPage />;
  return <>{children}</>;
}
