import React, { type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle } from 'lucide-react';
import { Button, ReloadButton } from './ui';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  error: Error | null;
}

/** Keeps one broken panel from blanking the whole app. */
export class ErrorBoundary extends React.Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Panel crashed:', error, info.componentStack);
  }

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;

    return (
      <div
        role="alert"
        className="glass-card rounded-3xl p-8 sm:p-10 text-center flex flex-col items-center gap-3"
      >
        <div className="w-10 h-10 rounded-2xl bg-rose-500/10 text-rose-500 flex items-center justify-center">
          <AlertTriangle className="w-5 h-5" />
        </div>
        <p className="text-sm font-semibold text-slate-900 dark:text-white">
          This panel hit an error
        </p>
        <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md font-mono break-words">
          {error.message}
        </p>
        <div className="flex items-center gap-2 pt-1">
          <Button size="sm" onClick={() => this.setState({ error: null })}>
            Try again
          </Button>
          <ReloadButton onClick={() => window.location.reload()} />
        </div>
      </div>
    );
  }
}
