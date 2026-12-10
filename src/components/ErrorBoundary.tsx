import { Component, type ErrorInfo, type ReactNode } from 'react';
import { STORAGE_KEY } from '../lib/store';

interface Props {
  children: ReactNode;
  /** Changing this (e.g. the route) clears the error so the user can move on. */
  resetKey?: string;
}

/** Last line of defence: an unexpected error shows a recovery card instead of a blank page. */
export default class ErrorBoundary extends Component<Props, { error: Error | null }> {
  state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Expense Tracker crashed:', error, info.componentStack);
  }

  componentDidUpdate(prev: Props) {
    if (prev.resetKey !== this.props.resetKey && this.state.error) this.setState({ error: null });
  }

  private downloadBackup = () => {
    let raw = '{}';
    try {
      raw = localStorage.getItem(STORAGE_KEY) ?? '{}';
    } catch {
      /* storage blocked */
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([raw], { type: 'application/json' }));
    a.download = 'expense-tracker-backup.json';
    a.click();
    URL.revokeObjectURL(a.href);
  };

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="card crash">
        <h2>Something went wrong on this page</h2>
        <p className="muted">Your data is safe. Try again, or download a backup to be sure.</p>
        <div className="crash-actions">
          <button type="button" className="btn btn-primary" onClick={() => this.setState({ error: null })}>Try again</button>
          <button type="button" className="btn" onClick={() => location.reload()}>Reload app</button>
          <button type="button" className="btn" onClick={this.downloadBackup}>Download backup</button>
        </div>
      </div>
    );
  }
}
