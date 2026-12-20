import type { ReactNode } from 'react';
import { AlertTriangle, Inbox } from 'lucide-react';

export function LoadingRows({ rows = 5 }: { rows?: number }) {
  return (
    <div role="status" aria-live="polite" className="space-y-2 p-4">
      <span className="sr-only">Loading</span>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="h-10 rounded-lg bg-surface-container animate-pulse" />
      ))}
    </div>
  );
}

export function ErrorPanel({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-center gap-3 p-10 text-center">
      <AlertTriangle className="w-8 h-8 text-error" aria-hidden="true" />
      <p className="text-body-md text-on-surface">{message}</p>
      <button
        type="button"
        onClick={onRetry}
        className="rounded-xl bg-primary text-on-primary px-4 py-2 text-label-md font-semibold cursor-pointer"
      >
        Try again
      </button>
    </div>
  );
}

export function EmptyPanel({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 p-10 text-center">
      <Inbox className="w-8 h-8 text-on-surface-variant" aria-hidden="true" />
      <p className="text-label-md font-semibold">{title}</p>
      {children && <p className="text-body-md text-on-surface-variant">{children}</p>}
    </div>
  );
}
