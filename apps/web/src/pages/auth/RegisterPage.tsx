import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router';
import { AuthLayout } from '../../auth/AuthLayout';
import { useAuth } from '../../auth/AuthProvider';
import {
  FormError,
  PasswordField,
  SubmitButton,
  TextField,
  describeError,
} from '../../auth/formParts';

export function RegisterPage() {
  const { state, register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ tenantName: '', name: '', email: '', password: '' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});

  if (state.status === 'authenticated') return <Navigate to="/" replace />;

  const set = (key: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [key]: e.target.value }));

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setFields({});
    try {
      await register({ ...form, email: form.email.trim(), tenantName: form.tenantName.trim() });
      navigate('/', { replace: true });
    } catch (err) {
      const d = describeError(err);
      setError(d.message);
      setFields(d.fields);
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout
      title="Create your organization"
      subtitle="You will be the Owner and can invite your team afterwards."
      footer={
        <>
          Already have an account?{' '}
          <Link to="/login" className="text-primary font-semibold hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} className="space-y-4" noValidate>
        <FormError message={error} />
        <TextField
          label="Organization name"
          value={form.tenantName}
          onChange={set('tenantName')}
          error={fields.tenantName}
          autoComplete="organization"
          autoFocus
          required
        />
        <TextField
          label="Your name"
          value={form.name}
          onChange={set('name')}
          error={fields.name}
          autoComplete="name"
          required
        />
        <TextField
          label="Work email"
          type="email"
          value={form.email}
          onChange={set('email')}
          error={fields.email}
          autoComplete="username"
          required
        />
        <PasswordField
          label="Password"
          value={form.password}
          onChange={set('password')}
          error={fields.password}
          hint="At least 12 characters. A short passphrase works well."
          autoComplete="new-password"
          required
        />
        <SubmitButton busy={busy}>Create organization</SubmitButton>
      </form>
    </AuthLayout>
  );
}
