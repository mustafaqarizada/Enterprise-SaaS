import { useState } from 'react';
import type { FormEvent } from 'react';
import { Copy, Download, ShieldCheck, ShieldOff } from 'lucide-react';
import type { MfaSetupResponse } from '@nexus/shared';
import { useAuth, useSession } from '../auth/AuthProvider';
import {
  FormError,
  PasswordField,
  SubmitButton,
  TextField,
  describeError,
} from '../auth/formParts';
import { authApi } from '../lib/authApi';
import type { ToastType } from '../types';

type Step =
  { name: 'idle' } | { name: 'scan'; setup: MfaSetupResponse } | { name: 'codes'; codes: string[] };

export function SecurityPage({
  onShowToast,
}: {
  onShowToast: (message: string, type?: ToastType) => void;
}) {
  const session = useSession();
  const { reload } = useAuth();
  const enabled = session.user.mfaEnabled;

  const [step, setStep] = useState<Step>({ name: 'idle' });
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (err) {
      setError(describeError(err).message);
    } finally {
      setBusy(false);
    }
  }

  const startSetup = () =>
    run(async () => setStep({ name: 'scan', setup: await authApi.mfaSetup() }));

  const confirm = (e: FormEvent) => {
    e.preventDefault();
    return run(async () => {
      const res = await authApi.mfaEnable(code.trim());
      setCode('');
      setStep({ name: 'codes', codes: res.recoveryCodes });
      await reload();
    });
  };

  const disable = (e: FormEvent) => {
    e.preventDefault();
    return run(async () => {
      await authApi.mfaDisable({ password, code: code.trim() });
      setPassword('');
      setCode('');
      await reload();
      onShowToast('Two-factor authentication turned off', 'info');
    });
  };

  const copyCodes = async (codes: string[]) => {
    await navigator.clipboard.writeText(codes.join('\n'));
    onShowToast('Recovery codes copied', 'success');
  };

  const downloadCodes = (codes: string[]) => {
    const url = URL.createObjectURL(new Blob([codes.join('\n') + '\n'], { type: 'text/plain' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'nexus-recovery-codes.txt';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="max-w-2xl space-y-6">
      <header>
        <h1 className="text-headline-lg">Account security</h1>
        <p className="text-body-md text-on-surface-variant mt-1">
          Signed in as {session.user.name} ({session.user.email}).
        </p>
      </header>

      <section
        aria-labelledby="mfa-heading"
        className="bg-surface-container-lowest border border-surface-container rounded-2xl p-6 space-y-4"
      >
        <div className="flex items-start gap-3">
          {enabled ? (
            <ShieldCheck className="w-6 h-6 text-emerald-600 shrink-0" aria-hidden="true" />
          ) : (
            <ShieldOff className="w-6 h-6 text-on-surface-variant shrink-0" aria-hidden="true" />
          )}
          <div>
            <h2 id="mfa-heading" className="text-headline-sm">
              Two-factor authentication
            </h2>
            <p className="text-body-md text-on-surface-variant mt-1">
              {enabled
                ? 'On. Signing in needs a code from your authenticator app.'
                : 'Off. Add a second step to sign-in using an authenticator app such as Google Authenticator, 1Password or Authy.'}
            </p>
          </div>
        </div>

        <FormError message={error} />

        {!enabled && step.name === 'idle' && (
          <button
            type="button"
            disabled={busy}
            onClick={() => void startSetup()}
            className="rounded-xl bg-primary text-on-primary px-4 py-2.5 text-label-md font-semibold disabled:opacity-60 cursor-pointer"
          >
            Set up two-factor
          </button>
        )}

        {step.name === 'scan' && (
          <form onSubmit={(e) => void confirm(e)} className="space-y-4" noValidate>
            <p className="text-body-md">
              1. Scan this QR code with your authenticator app. 2. Enter the 6-digit code it shows.
            </p>
            <img
              src={step.setup.qrDataUrl}
              alt="QR code for your authenticator app"
              width={220}
              height={220}
              className="rounded-xl border border-outline-variant"
            />
            <p className="text-label-sm text-on-surface-variant">
              Cannot scan? Enter this key manually:{' '}
              <code className="font-mono-data text-on-surface break-all">{step.setup.secret}</code>
            </p>
            <TextField
              label="6-digit code"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              inputMode="numeric"
              autoComplete="one-time-code"
              required
            />
            <SubmitButton busy={busy}>Turn on two-factor</SubmitButton>
          </form>
        )}

        {step.name === 'codes' && (
          <div className="space-y-3" role="region" aria-label="Recovery codes">
            <p className="text-body-md">
              <strong>Save these recovery codes now.</strong> Each works once if you lose your
              authenticator. They will not be shown again.
            </p>
            <ul className="grid grid-cols-2 gap-2 font-mono-data text-body-md bg-surface-container-low rounded-xl p-4">
              {step.codes.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void copyCodes(step.codes)}
                className="inline-flex items-center gap-2 rounded-xl border border-outline-variant px-3.5 py-2 text-label-md font-semibold hover:bg-surface-container-low cursor-pointer"
              >
                <Copy className="w-4 h-4" aria-hidden="true" /> Copy
              </button>
              <button
                type="button"
                onClick={() => downloadCodes(step.codes)}
                className="inline-flex items-center gap-2 rounded-xl border border-outline-variant px-3.5 py-2 text-label-md font-semibold hover:bg-surface-container-low cursor-pointer"
              >
                <Download className="w-4 h-4" aria-hidden="true" /> Download
              </button>
              <button
                type="button"
                onClick={() => setStep({ name: 'idle' })}
                className="rounded-xl bg-primary text-on-primary px-3.5 py-2 text-label-md font-semibold cursor-pointer"
              >
                I have saved them
              </button>
            </div>
          </div>
        )}

        {enabled && step.name === 'idle' && (
          <form onSubmit={(e) => void disable(e)} className="space-y-4 pt-2" noValidate>
            <h3 className="text-label-md font-semibold">Turn off two-factor</h3>
            <PasswordField
              label="Password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              required
            />
            <TextField
              label="Authenticator or recovery code"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              autoComplete="one-time-code"
              required
            />
            <SubmitButton busy={busy} variant="danger">
              Turn off two-factor
            </SubmitButton>
          </form>
        )}
      </section>
    </div>
  );
}
