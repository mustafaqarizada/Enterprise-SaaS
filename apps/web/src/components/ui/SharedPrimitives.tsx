import React, { useEffect, useId, useRef, useState } from 'react';
import {
  X,
  CheckCircle2,
  AlertTriangle,
  Info,
  ShieldAlert,
  KeyRound,
  Webhook,
  Gauge,
  Blocks,
  Plug,
  ShieldCheck,
} from 'lucide-react';
import { PageId, ToastMessage } from '../../types';

export function AvatarWithFallback({
  src,
  name,
  initials,
  sizeClass = 'w-8 h-8',
  bgClass = 'bg-primary text-on-primary',
}: {
  src?: string;
  name: string;
  initials: string;
  sizeClass?: string;
  bgClass?: string;
}) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`${sizeClass} rounded-full ${bgClass} flex items-center justify-center font-semibold text-xs shrink-0 select-none`}
        title={name}
      >
        {initials}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={name}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`${sizeClass} rounded-full object-cover shrink-0 shadow-xs`}
    />
  );
}

export function ToastStack({
  toasts,
  onDismiss,
}: {
  toasts: ToastMessage[];
  onDismiss: (id: number) => void;
}) {
  if (toasts.length === 0) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-5 right-5 z-[100] flex flex-col gap-2 max-w-sm w-full pointer-events-none"
    >
      {toasts.map((t) => {
        const icon =
          t.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          ) : t.type === 'warning' ? (
            <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
          ) : t.type === 'error' ? (
            <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0" />
          ) : (
            <Info className="w-4 h-4 text-primary-fixed shrink-0" />
          );

        return (
          <div
            key={t.id}
            className="pointer-events-auto flex items-center justify-between gap-3 px-4 py-3 rounded-xl bg-inverse-surface text-inverse-on-surface shadow-xl border border-white/10"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              {icon}
              <span className="text-body-sm font-medium truncate">{t.message}</span>
            </div>
            <button
              type="button"
              onClick={() => onDismiss(t.id)}
              className="text-inverse-on-surface/70 hover:text-white p-0.5 rounded transition-colors cursor-pointer"
              aria-label="Dismiss notification"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}

const FOCUSABLE =
  'a[href],button:not([disabled]),textarea:not([disabled]),input:not([disabled]),select:not([disabled]),[tabindex]:not([tabindex="-1"])';

export function ModalShell({
  open,
  onClose,
  title,
  subtitle,
  maxWidth = 'max-w-2xl',
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  maxWidth?: string;
  children: React.ReactNode;
}) {
  const titleId = useId();
  const subtitleId = useId();
  const dialogRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  });

  useEffect(() => {
    if (!open) return;
    const dialog = dialogRef.current;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    // Move focus into the dialog so keyboard and screen reader users start inside it.
    const focusables = dialog?.querySelectorAll<HTMLElement>(FOCUSABLE);
    (focusables?.[1] ?? focusables?.[0] ?? dialog)?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onCloseRef.current();
        return;
      }
      if (e.key !== 'Tab' || !dialog) return;
      // Trap Tab / Shift+Tab inside the dialog.
      const items = Array.from(dialog.querySelectorAll<HTMLElement>(FOCUSABLE));
      if (items.length === 0) {
        e.preventDefault();
        return;
      }
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);

    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousOverflow;
      previouslyFocused?.focus?.();
    };
  }, [open]);

  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-inverse-surface/45 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={subtitle ? subtitleId : undefined}
        tabIndex={-1}
        className={`bg-surface-container-lowest rounded-2xl shadow-2xl ${maxWidth} w-full overflow-hidden border border-surface-container outline-none`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 bg-surface-container-low/70 border-b border-surface-container flex items-start justify-between gap-4">
          <div>
            <h2 id={titleId} className="text-headline-md text-on-surface font-semibold">
              {title}
            </h2>
            {subtitle && (
              <p id={subtitleId} className="text-body-sm text-on-surface-variant mt-0.5">
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="p-1.5 rounded-lg text-on-surface-variant hover:text-on-surface hover:bg-surface-container transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
        <div className="p-6 max-h-[82vh] overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

export function DeveloperSubNav({
  activePage,
  onNavigate,
  onShowToast,
}: {
  activePage: PageId;
  onNavigate: (page: PageId) => void;
  onShowToast: (msg: string) => void;
}) {
  const tabs: {
    id: PageId;
    label: string;
    count?: string;
    badgeTone?: string;
    icon: React.ReactNode;
  }[] = [
    {
      id: 'settings-hub',
      label: 'All Integrations',
      count: '24',
      icon: <Plug className="w-3.5 h-3.5" />,
    },
    {
      id: 'api-keys',
      label: 'API Keys & Tokens',
      count: '18',
      badgeTone: 'bg-rose-100 text-rose-800',
      icon: <KeyRound className="w-3.5 h-3.5" />,
    },
    {
      id: 'webhooks',
      label: 'Webhooks & Streams',
      count: '62',
      badgeTone: 'bg-emerald-100 text-emerald-800',
      icon: <Webhook className="w-3.5 h-3.5" />,
    },
    {
      id: 'rate-limits',
      label: 'Rate Limits & Quotas',
      count: '15E',
      icon: <Gauge className="w-3.5 h-3.5" />,
    },
    {
      id: 'roles',
      label: 'SSO & RBAC Policies',
      icon: <ShieldCheck className="w-3.5 h-3.5" />,
    },
    {
      id: 'design-system',
      label: 'Design System',
      count: 'v1.4',
      icon: <Blocks className="w-3.5 h-3.5" />,
    },
  ];

  return (
    <div className="flex items-center gap-1.5 overflow-x-auto pb-1 border-b border-surface-container">
      {tabs.map((tab) => {
        const isActive = activePage === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => {
              onNavigate(tab.id);
              if (tab.id === 'roles') {
                onShowToast('Switched to Governance & SSO Policies');
              }
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-2 text-label-sm font-medium whitespace-nowrap rounded-t-lg border-b-2 transition-colors cursor-pointer ${
              isActive
                ? 'border-primary text-primary bg-surface-container-lowest font-semibold'
                : 'border-transparent text-on-surface-variant hover:text-on-surface hover:bg-surface-container-low/70'
            }`}
          >
            {tab.icon}
            <span>{tab.label}</span>
            {tab.count && (
              <span
                className={`px-1.5 py-0.5 rounded font-mono-data text-[10px] ${
                  tab.badgeTone ??
                  (isActive
                    ? 'bg-primary-fixed text-on-primary-fixed'
                    : 'bg-surface-container text-on-surface-variant')
                }`}
              >
                {tab.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
