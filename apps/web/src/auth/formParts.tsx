import { useId, useState } from 'react';
import type { InputHTMLAttributes, ReactNode } from 'react';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
import { ApiError } from '../lib/apiClient';

export function TextField({
  label,
  hint,
  error,
  ...props
}: { label: string; hint?: string; error?: string } & InputHTMLAttributes<HTMLInputElement>) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="block text-label-md font-semibold mb-1.5">
        {label}
      </label>
      <input
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-err` : hint ? `${id}-hint` : undefined}
        className="w-full rounded-xl border border-outline-variant bg-surface-container-lowest px-3.5 py-2.5 text-body-md outline-none focus:border-primary focus:ring-2 focus:ring-primary/25 aria-[invalid=true]:border-error"
        {...props}
      />
      {error ? (
        <p id={`${id}-err`} className="mt-1.5 text-label-sm text-error">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="mt-1.5 text-label-sm text-on-surface-variant">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export function PasswordField({
  label,
  hint,
  error,
  ...props
}: { label: string; hint?: string; error?: string } & Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'type'
>) {
  const [visible, setVisible] = useState(false);
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="block text-label-md font-semibold mb-1.5">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type={visible ? 'text' : 'password'}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-err` : hint ? `${id}-hint` : undefined}
          className="w-full rounded-xl border border-outline-variant bg-surface-container-lowest pl-3.5 pr-11 py-2.5 text-body-md outline-none focus:border-primary focus:ring-2 focus:ring-primary/25 aria-[invalid=true]:border-error"
          {...props}
        />
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? 'Hide password' : 'Show password'}
          aria-pressed={visible}
          className="absolute inset-y-0 right-0 px-3 text-on-surface-variant hover:text-on-surface cursor-pointer"
        >
          {visible ? (
            <EyeOff className="w-4 h-4" aria-hidden="true" />
          ) : (
            <Eye className="w-4 h-4" aria-hidden="true" />
          )}
        </button>
      </div>
      {error ? (
        <p id={`${id}-err`} className="mt-1.5 text-label-sm text-error">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="mt-1.5 text-label-sm text-on-surface-variant">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export function SubmitButton({
  busy,
  children,
  variant = 'primary',
  ...props
}: {
  busy?: boolean;
  children: ReactNode;
  variant?: 'primary' | 'danger';
} & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  const color =
    variant === 'danger'
      ? 'bg-error text-on-error hover:opacity-90'
      : 'bg-primary text-on-primary hover:bg-primary-container';
  return (
    <button
      type="submit"
      disabled={busy || props.disabled}
      className={`w-full inline-flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-label-md font-semibold transition-colors disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer ${color}`}
      {...props}
    >
      {busy && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
      {children}
    </button>
  );
}

/** Form-level error. role="alert" makes screen readers announce it. */
export function FormError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <div
      role="alert"
      className="rounded-xl bg-error-container text-on-error-container px-3.5 py-2.5 text-label-md"
    >
      {message}
    </div>
  );
}

/** Turns any thrown value into text for the user, and picks out per-field messages. */
export function describeError(err: unknown): { message: string; fields: Record<string, string> } {
  if (err instanceof ApiError) {
    const fields: Record<string, string> = {};
    for (const e of err.fieldErrors) fields[e.path] ??= e.message;
    const message = err.unreachable
      ? 'We could not reach the server. Make sure the API is running and try again.'
      : err.status === 429
        ? 'Too many attempts. Please wait a few minutes and try again.'
        : err.status >= 500
          ? 'Something went wrong on our side. Please try again.'
          : err.message;
    return { message, fields };
  }
  return {
    message: 'We could not reach the server. Check your connection and try again.',
    fields: {},
  };
}
