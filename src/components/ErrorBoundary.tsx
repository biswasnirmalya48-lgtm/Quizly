import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Unhandled application error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center p-6 bg-canvas text-ink">
          <div className="w-full max-w-[440px] surface-card rounded-[3px] p-6 text-center animate-modal-in">
            <div className="h-2.5 -mx-6 -mt-6 mb-6 halftone-stripe border-b-2 border-ink" />
            <h1 className="font-display font-black text-[38px] leading-none uppercase poster-title-shadow">
              Something tripped
            </h1>
            <p className="mt-3 text-[14px] font-medium text-ink-secondary leading-relaxed">
              We hit an unexpected issue. Refresh the page to jump right back into your study session.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-6 poster-btn-primary min-h-[42px] px-5 py-2 rounded-[3px] text-[14px]"
            >
              Reload QUIZLY
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
