// Catches render crashes in a pane and shows a clear message instead of a blank window.
import { Component, type ReactNode } from 'react';

interface Props { label: string; children: ReactNode }

export class ErrorBoundary extends Component<Props, { error: string | null }> {
  state = { error: null as string | null };
  static getDerivedStateFromError(e: unknown): { error: string } {
    return { error: e instanceof Error ? e.message : String(e) };
  }
  render(): ReactNode {
    if (this.state.error === null) return this.props.children;
    return (
      <div className="error" role="alert">
        The {this.props.label} hit a problem and was stopped: {this.state.error}.{' '}
        <button type="button" className="chip" onClick={() => this.setState({ error: null })}>Try again</button>
      </div>
    );
  }
}
