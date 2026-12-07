import { Component } from 'react';
import { RefreshCw, Home } from 'lucide-react';

const CHUNK_ERROR = /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module/i;

/** Catches render crashes and shows a friendly recovery screen instead of a blank page. */
export class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error) {
    // A new deploy replaced old chunks: reload once to fetch the fresh build.
    if (CHUNK_ERROR.test(error?.message || '')) {
      const key = 'hh-chunk-reload';
      if (!sessionStorage.getItem(key)) {
        sessionStorage.setItem(key, '1');
        window.location.reload();
        return;
      }
    }
    console.error('[ui] crashed:', error);
  }

  componentDidUpdate(prevProps) {
    if (this.state.error && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ error: null });
    }
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="flex min-h-[70vh] flex-col items-center justify-center px-6 text-center">
        <div className="bg-brand-gradient mb-6 flex h-16 w-16 items-center justify-center rounded-3xl text-3xl shadow-(--shadow-glow)">🏡</div>
        <h1 className="text-3xl font-semibold text-ink">Something went off track</h1>
        <p className="mt-2 max-w-md text-muted">Sorry about that. Reloading the page usually fixes it. If it keeps happening, head back home and try again.</p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <button type="button" onClick={() => window.location.reload()} className="bg-brand-gradient inline-flex h-11 items-center gap-2 rounded-xl px-5 text-sm font-semibold text-white shadow-(--shadow-glow)">
            <RefreshCw size={17} /> Reload page
          </button>
          <a href="/" className="inline-flex h-11 items-center gap-2 rounded-xl border border-line-strong bg-surface px-5 text-sm font-semibold text-ink">
            <Home size={17} /> Go home
          </a>
        </div>
      </div>
    );
  }
}

export default ErrorBoundary;
