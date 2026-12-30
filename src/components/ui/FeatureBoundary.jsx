import { Component, Fragment } from 'react';
import { StateBox } from './StateBox.jsx';

/* ══════════════════════════════════════════════════════════════
   FeatureBoundary — Fehlergrenze je Funktionsbereich
   ──────────────────────────────────────────────────────────────
   Wenn eine Komponente durch unerwartete Daten oder einen Fehler im
   Renderpfad abstürzt, fängt diese Grenze den Fehler ab. Der Rest der
   App bleibt bedienbar; nur der betroffene Bereich zeigt einen Hinweis
   mit „Erneut versuchen“.

   Als Klassenkomponente umgesetzt, weil React für Error Boundaries
   ausschließlich componentDidCatch/getDerivedStateFromError vorsieht.
   ══════════════════════════════════════════════════════════════ */
export class FeatureBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null, attempt: 0 };
    this.retry = this.retry.bind(this);
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    console.error(`[mendooR] Bereich „${this.props.feature || 'unbenannt'}“ ausgefallen:`, error, info);
    this.props.onError?.(error);
  }

  retry() {
    this.props.onRetry?.();
    this.setState((state) => ({ error: null, attempt: state.attempt + 1 }));
  }

  render() {
    const { error } = this.state;
    if (error) {
      if (this.props.fallback) return this.props.fallback;

      return (
        <StateBox
          icon="wifiOff"
          title="Bereich nicht verfügbar"
          actions={
            <button className="btn btn--primary" onClick={this.retry}>
              Erneut versuchen
            </button>
          }
        >
          {this.props.message ||
            'Dieser Teil konnte nicht geladen werden. Die übrigen Bereiche funktionieren weiter.'}
        </StateBox>
      );
    }

    /* attempt im Key erzwingt beim Wiederholen einen frischen Teilbaum.
       Fragment statt <div>, damit die Fehlergrenze das Layout (z. B.
       .app-main > .screen) nicht verändert. */
    return <Fragment key={this.state.attempt}>{this.props.children}</Fragment>;
  }
}
