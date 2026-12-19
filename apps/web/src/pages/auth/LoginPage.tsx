import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router';
import { AuthLayout } from '../../auth/AuthLayout';
import { useAuth } from '../../auth/AuthProvider';
import {
  FormError,
  PasswordField,
  SubmitButton,
  TextField,
  describeError,
} from '../../auth/formParts';

export function LoginPage() {
  const { state, login, completeMfa } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from ?? '/';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mfaToken, setMfaToken] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (state.status === 'authenticated') return <Navigate to={from} replace />;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      if (mfaToken) {
        await completeMfa(mfaToken, code.trim());
        navigate(from, { replace: true });
      } else {
        const outcome = await login(email.trim(), password);
        if (outcome.kind === 'mfa') setMfaToken(outcome.mfaToken);
        else navigate(from, { replace: true });
      }
    } catch (err) {
      const { message } = describeError(err);
      setError(message);
      // The challenge lasts 5 minutes; if it ran out, start over from the password step.
      if (mfaToken && /sign in again/i.test(message)) {
        setMfaToken(null);
        setCode('');
      }
    } finally {
      setBusy(false);
    }
  }

  if (mfaToken) {
    return (
      <AuthLayout
        title="Two-factor authentication"
        subtitle="Enter the 6-digit code from your authenticator app, or one of your recovery codes."
      >
        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          <FormError message={error} />
          <TextField
            label="Authentication code"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            autoComplete="one-time-code"
            autoFocus
            required
          />
          <SubmitButton busy={busy}>Verify and sign in</SubmitButton>
          <button
            type="button"
            onClick={() => {
              setMfaToken(null);
              setCode('');
              setError(null);
            }}
            className="w-full text-label-md text-primary hover:underline cursor-pointer"
          >
            Back to sign in
          </button>
        </form>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Sign in"
      subtitle="Welcome back. Sign in to your workspace."
      footer={
        <>
          New to Nexus?{' '}
          <Link to="/register" className="text-primary font-semibold hover:underline">
            Create an organization
          </Link>
        </>
      }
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
        <PasswordField
          label="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="current-password"
          required
        />
        <div className="text-right -mt-2">
          <Link to="/forgot-password" className="text-label-md text-primary hover:underline">
            Forgot password?
          </Link>
        </div>
        <SubmitButton busy={busy}>Sign in</SubmitButton>
      </form>
    </AuthLayout>
  );
}
