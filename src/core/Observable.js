/* ══════════════════════════════════════════════════════════════
   Observable — kleinstes gemeinsames Fundament der Kernschicht
   ──────────────────────────────────────────────────────────────
   Alle Zustandsobjekte (Status, Navigation, Gerätesitzung, Toast)
   erben hiervon. Die React-Schicht konsumiert sie über
   `useSyncExternalStore`, die Kernschicht bleibt frei von React.

   `getSnapshot` muss immer dieselbe Referenz liefern, solange sich
   nichts geändert hat — sonst rendert React endlos.
   ══════════════════════════════════════════════════════════════ */
export class Observable {
  #listeners = new Set();

  /* Stabile Arrow-Property: kann direkt an useSyncExternalStore gehen. */
  subscribe = (listener) => {
    if (typeof listener !== 'function') return () => {};
    this.#listeners.add(listener);
    return () => {
      this.#listeners.delete(listener);
    };
  };

  get listenerCount() {
    return this.#listeners.size;
  }

  /* Ein fehlerhafter Listener darf nie den auslösenden Dienst kippen. */
  emit(payload) {
    for (const listener of [...this.#listeners]) {
      try {
        listener(payload);
      } catch (error) {
        console.error('[mendooR] Status-Listener fehlgeschlagen:', error);
      }
    }
  }

  destroy() {
    this.#listeners.clear();
  }
}
