import React from 'react';

interface AppErrorBoundaryProps {
  children: React.ReactNode;
}

interface AppErrorBoundaryState {
  error: Error | null;
}

export class AppErrorBoundary extends React.Component<
  AppErrorBoundaryProps,
  AppErrorBoundaryState
> {
  state: AppErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): AppErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('[Tevzavi] Uncaught UI error:', error, info);
  }

  private handleTryAgain = () => {
    this.setState({ error: null });
  };

  private handleReload = () => {
    window.location.reload();
  };

  render() {
    if (!this.state.error) {
      return this.props.children;
    }

    const message = this.state.error?.message || 'An unexpected rendering error occurred.';

    return (
      <div
        role="alert"
        style={{
          position: 'fixed',
          inset: 0,
          background: 'radial-gradient(circle at 50% 25%, #161b26 0%, #08090b 70%)',
          color: '#f4efe6',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '24px',
          fontFamily:
            'Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
          zIndex: 9999,
        }}
      >
        <div
          style={{
            width: 'min(92vw, 420px)',
            background: '#0d0f13',
            border: '1px solid rgba(212, 168, 83, 0.45)',
            borderRadius: '20px',
            padding: '24px',
            boxShadow: '0 24px 64px rgba(0, 0, 0, 0.8)',
            display: 'flex',
            flexDirection: 'column',
            gap: '14px',
            textAlign: 'center',
          }}
        >
          <div
            style={{
              fontSize: '0.7rem',
              letterSpacing: '0.18em',
              textTransform: 'uppercase',
              color: '#d4a853',
              fontWeight: 700,
            }}
          >
            Tevzavi Recovery
          </div>
          <h2
            style={{
              margin: 0,
              fontSize: '1.25rem',
              fontWeight: 700,
              color: '#f8fafc',
            }}
          >
            Something went wrong
          </h2>
          <p
            style={{
              margin: 0,
              fontSize: '0.84rem',
              lineHeight: 1.5,
              color: '#94a3b8',
              wordBreak: 'break-word',
              background: '#08090b',
              border: '1px solid rgba(148, 163, 184, 0.16)',
              borderRadius: '12px',
              padding: '10px 12px',
            }}
          >
            {message}
          </p>
          <div style={{ display: 'flex', gap: '10px', justifyContent: 'center' }}>
            <button
              type="button"
              onClick={this.handleTryAgain}
              style={{
                flex: 1,
                padding: '11px 16px',
                borderRadius: '999px',
                border: '1px solid rgba(212, 168, 83, 0.5)',
                background: 'rgba(212, 168, 83, 0.14)',
                color: '#f2c97d',
                fontWeight: 700,
                fontSize: '0.86rem',
                cursor: 'pointer',
              }}
            >
              Try Again
            </button>
            <button
              type="button"
              onClick={this.handleReload}
              style={{
                flex: 1,
                padding: '11px 16px',
                borderRadius: '999px',
                border: 'none',
                background: 'linear-gradient(135deg, #e7c070, #b88732)',
                color: '#08090b',
                fontWeight: 800,
                fontSize: '0.86rem',
                cursor: 'pointer',
              }}
            >
              Reload Game
            </button>
          </div>
        </div>
      </div>
    );
  }
}
