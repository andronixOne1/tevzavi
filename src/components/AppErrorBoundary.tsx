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
          background:
            'radial-gradient(ellipse at 20% 0%, rgba(124, 92, 252, 0.22), transparent 52%), radial-gradient(ellipse at 85% 95%, rgba(34, 211, 238, 0.14), transparent 50%), #0b0d14',
          color: '#f8fafc',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '24px',
          fontFamily:
            '"Plus Jakarta Sans", system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
          zIndex: 9999,
        }}
      >
        <div
          style={{
            width: 'min(92vw, 420px)',
            background: '#161a29',
            border: '1px solid rgba(255, 255, 255, 0.12)',
            borderRadius: '22px',
            padding: '24px',
            boxShadow: '0 28px 72px rgba(0, 0, 0, 0.72), inset 0 1px 0 rgba(255, 255, 255, 0.06)',
            display: 'flex',
            flexDirection: 'column',
            gap: '14px',
            textAlign: 'center',
          }}
        >
          <div
            style={{
              fontSize: '0.68rem',
              letterSpacing: '0.14em',
              textTransform: 'uppercase',
              color: '#a78bfa',
              fontWeight: 700,
            }}
          >
            Tevzavi Recovery
          </div>
          <h2
            style={{
              margin: 0,
              fontFamily: '"Space Grotesk", system-ui, sans-serif',
              fontSize: '1.3rem',
              fontWeight: 700,
              letterSpacing: '-0.02em',
              color: '#f8fafc',
            }}
          >
            Something went wrong
          </h2>
          <p
            style={{
              margin: 0,
              fontSize: '0.82rem',
              lineHeight: 1.5,
              color: '#8b95ad',
              wordBreak: 'break-word',
              background: '#0b0d14',
              border: '1px solid rgba(255, 255, 255, 0.08)',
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
                border: '1px solid rgba(255, 255, 255, 0.14)',
                background: 'rgba(255, 255, 255, 0.07)',
                color: '#f8fafc',
                fontWeight: 700,
                fontSize: '0.84rem',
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
                background: '#ffffff',
                color: '#0b0d14',
                fontWeight: 800,
                fontSize: '0.84rem',
                cursor: 'pointer',
                boxShadow: '0 8px 22px rgba(124, 92, 252, 0.3)',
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
