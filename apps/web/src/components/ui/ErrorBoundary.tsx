import React from 'react';
import { AlertTriangle } from 'lucide-react';

interface Props {
  children: React.ReactNode;
  /** Changing this value (e.g. the URL) clears a previous error. */
  resetKey?: string;
}

interface State {
  error: Error | null;
}

export class ErrorBoundary extends React.Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidUpdate(prev: Props) {
    if (this.state.error && prev.resetKey !== this.props.resetKey) {
      this.setState({ error: null });
    }
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    // Phase 6 replaces this with real error reporting (e.g. Sentry).
    console.error('UI error caught by boundary', error, info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div
        role="alert"
        className="mx-auto mt-16 max-w-lg rounded-2xl border border-error/20 bg-error-container/40 p-8 text-center"
      >
        <AlertTriangle className="mx-auto mb-3 h-8 w-8 text-error" aria-hidden="true" />
        <h1 className="text-headline-md text-on-surface">Something went wrong</h1>
        <p className="text-body-md text-on-surface-variant mt-2">
          This page hit an unexpected error. Your data is safe. Try reloading the page.
        </p>
        <button
          type="button"
          onClick={() => window.location.reload()}
          className="mt-5 inline-flex cursor-pointer items-center rounded-lg bg-primary px-4 py-2 text-label-md text-on-primary hover:bg-primary-container"
        >
          Reload page
        </button>
      </div>
    );
  }
}
