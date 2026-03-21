import { Component, type ReactNode } from 'react';

interface Props { children: ReactNode }
interface State { error: Error | null }

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  render() {
    const { error } = this.state;
    if (error) {
      return (
        <div style={{
          padding: 32, fontFamily: 'monospace', background: '#fff1f2',
          color: '#9f1239', border: '2px solid #be123c', borderRadius: 8,
          margin: 24, whiteSpace: 'pre-wrap', overflow: 'auto',
        }}>
          <strong style={{ fontSize: 16 }}>⚠ Render Error</strong>
          <br /><br />
          {error.message}
          <br /><br />
          <code style={{ fontSize: 11 }}>{error.stack}</code>
          <br /><br />
          <button
            onClick={() => this.setState({ error: null })}
            style={{ padding: '6px 14px', cursor: 'pointer' }}
          >
            Retry
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
