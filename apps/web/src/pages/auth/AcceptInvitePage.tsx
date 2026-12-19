import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router';
import { AuthLayout } from '../../auth/AuthLayout';
import {
  FormError,
  PasswordField,
  SubmitButton,
  TextField,
  describeError,
} from '../../auth/formParts';
import { authApi } from '../../lib/authApi';

export function AcceptInvitePage() {
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await authApi.acceptInvite({
        token,
        password,
        name: name.trim() || undefined,
      });
      setDone(res.email);
    } catch (err) {
      setError(describeError(err).message);
    } finally {
      setBusy(false);
    }
  }

  if (!token) {
    return (
      <AuthLayout title="Invitation not valid">
        <p className="text-body-md text-on-surface-variant">
          This invitation link is incomplete. Ask your administrator to send it again.
        </p>
      </AuthLayout>
    );
  }

  if (done) {
    return (
      <AuthLayout
        title="You have joined"
        footer={
          <Link to="/login" className="text-primary font-semibold hover:underline">
            Sign in
          </Link>
        }
      >
        <p role="status" className="text-body-md text-on-surface-variant">
          The invitation for <strong className="text-on-surface">{done}</strong> was accepted. Sign
          in to open the workspace.
        </p>
      </AuthLayout>
    );
  }

  return (
    <AuthLayout
      title="Accept your invitation"
      subtitle="New to Nexus? Enter your name and choose a password. Already have an account? Leave the name empty and enter your current password."
    >
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <FormError message={error} />
        <TextField
          label="Your name (new accounts only)"
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoComplete="name"
          autoFocus
        />
        <PasswordField
          label="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          hint="New accounts: at least 12 characters."
          autoComplete="current-password"
          required
        />
        <SubmitButton busy={busy}>Accept invitation</SubmitButton>
      </form>
    </AuthLayout>
  );
}
