import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  {children: React.ReactNode},
  ErrorBoundaryState
> {
  constructor(props: {children: React.ReactNode}) {
    super(props);
    this.state = {hasError: false, errorMessage: ''};
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'An unexpected application error occurred.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('Signal Hackers AI runtime error:', error, info);
  }

  private handleResetAndReload = (): void => {
    try {
      localStorage.clear();
    } catch {
      // Ignore storage errors
    }
    window.location.reload();
  };

  render(): React.ReactNode {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="archer-grid-bg flex min-h-screen w-full items-center justify-center p-6 text-slate-100">
        <div className="archer-panel w-full max-w-md rounded-2xl p-6 text-center">
          <h1 className="text-lg font-bold tracking-wider text-white">
            SIGNAL HACKERS AI
          </h1>
          <p className="mt-2 text-sm text-rose-300">
            Something went wrong while starting the interface.
          </p>
          <p className="mt-2 break-words rounded-lg border border-cyan-500/20 bg-[#020a0f] px-3 py-2 font-mono text-xs text-slate-300">
            {this.state.errorMessage}
          </p>
          <div className="mt-5 flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-xl border border-cyan-400/50 bg-cyan-500/20 px-4 py-2 text-xs font-semibold text-cyan-100 hover:bg-cyan-500/30 transition-colors"
            >
              Reload
            </button>
            <button
              type="button"
              onClick={this.handleResetAndReload}
              className="rounded-xl border border-rose-400/50 bg-rose-500/20 px-4 py-2 text-xs font-semibold text-rose-100 hover:bg-rose-500/30 transition-colors"
            >
              Reset Local Data
            </button>
          </div>
        </div>
      </div>
    );
  }
}
