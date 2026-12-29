import { Component, type ErrorInfo, type ReactNode } from 'react';

interface State {
  error: Error | null;
}

export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('FitTrack AI crashed', error, info);
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="grid min-h-dvh place-items-center p-6 text-center">
        <div className="max-w-sm">
          <h1 className="text-xl font-semibold">Something went wrong</h1>
          <p className="mt-2 text-sm text-muted">Your data is safe on this device. Reload the app to continue.</p>
          <pre className="mt-4 overflow-auto rounded-xl bg-surface p-3 text-left text-xs text-rose-300">{this.state.error.message}</pre>
          <button className="mt-5 h-11 rounded-2xl bg-accent-gradient px-5 font-semibold text-black" onClick={() => location.reload()}>
            Reload
          </button>
        </div>
      </div>
    );
  }
}
