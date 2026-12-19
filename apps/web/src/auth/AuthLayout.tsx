import type { ReactNode } from 'react';
import { ShieldCheck } from 'lucide-react';

/** Centered card used by every signed-out page. */
export function AuthLayout({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="min-h-screen bg-surface text-on-surface flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-md">
        <div className="flex items-center justify-center gap-2.5 mb-6">
          <div className="w-9 h-9 rounded-xl bg-primary text-on-primary flex items-center justify-center">
            <ShieldCheck className="w-5 h-5" aria-hidden="true" />
          </div>
          <span className="text-headline-sm">Nexus Enterprise</span>
        </div>
        <main className="bg-surface-container-lowest rounded-2xl border border-surface-container shadow-sm p-6 sm:p-8">
          <h1 className="text-headline-md">{title}</h1>
          {subtitle && <p className="text-body-md text-on-surface-variant mt-1.5">{subtitle}</p>}
          <div className="mt-6">{children}</div>
        </main>
        {footer && (
          <div className="mt-5 text-center text-body-md text-on-surface-variant">{footer}</div>
        )}
      </div>
    </div>
  );
}
