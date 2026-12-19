import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router';
import { AuthLayout } from '../../auth/AuthLayout';
import { FormError, PasswordField, SubmitButton, describeError } from '../../auth/formParts';
import { authApi } from '../../lib/authApi';

export function ResetPasswordPage() {
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldError, setFieldError] = useState<string | undefined>();

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setFieldError(undefined);
    try {
      await authApi.resetPassword({ token, password });
      setDone(true);
    } catch (err) {
      const d = describeError(err);
      if (d.fields.password) setFieldError(d.fields.password);
      else setError(d.message);
    } finally {
      setBusy(false);
    }
  }

  const toLogin = (
    <Link to="/login" className="text-primary font-semibold hover:underline">
      Go to sign in
    </Link>
  );

  if (!token) {
    return (
      <AuthLayout title="Link not valid" footer={toLogin}>
        <p className="text-body-md text-on-surface-variant">
          This reset link is incomplete.{' '}
          <Link to="/forgot-password" className="text-primary hover:underline">
            Request a new one
          </Link>
          .
        </p>
      </AuthLayout>
    );
  }

  if (done) {
    return (
      <AuthLayout title="Password updated" footer={toLogin}>
        <p role="status" className="text-body-md text-on-surface-variant">
          Your password has been changed and you were signed out everywhere. Sign in with the new
          password.
        </p>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout title="Choose a new password" footer={toLogin}>
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <FormError message={error} />
        <PasswordField
          label="New password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          error={fieldError}
          hint="At least 12 characters."
          autoComplete="new-password"
          autoFocus
          required
        />
        <SubmitButton busy={busy}>Update password</SubmitButton>
      </form>
    </AuthLayout>
  );
}
