import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router';
import { AuthLayout } from '../../auth/AuthLayout';
import { FormError, SubmitButton, TextField, describeError } from '../../auth/formParts';
import { authApi } from '../../lib/authApi';

export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await authApi.forgotPassword(email.trim());
      setSent(true);
    } catch (err) {
      setError(describeError(err).message);
    } finally {
      setBusy(false);
    }
  }

  const back = (
    <Link to="/login" className="text-primary font-semibold hover:underline">
      Back to sign in
    </Link>
  );

  if (sent) {
    return (
      <AuthLayout title="Check your email" footer={back}>
        <p role="status" className="text-body-md text-on-surface-variant">
          If an account exists for <strong className="text-on-surface">{email.trim()}</strong>, we
          have sent a link to reset the password. It is valid for 1 hour.
        </p>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Reset your password"
      subtitle="Enter your email and we will send you a reset link."
      footer={back}
    >
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <FormError message={error} />
        <TextField
          label="Email"
          type="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          autoComplete="username"
          autoFocus
          required
        />
        <SubmitButton busy={busy}>Send reset link</SubmitButton>
      </form>
    </AuthLayout>
  );
}
