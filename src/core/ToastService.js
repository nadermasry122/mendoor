import { Observable } from './Observable.js';

/*
 * ToastService — kurzlebige Hinweise.
 * Eigenes Zustandsobjekt statt React-State, damit auch die Kernschicht
 * (z. B. ein Dienst) einen Hinweis auslösen könnte, ohne React zu kennen.
 */
export class ToastService extends Observable {
  #message = null;
  #timer = null;
  #durationMs;

  constructor({ durationMs = 2400 } = {}) {
    super();
    this.#durationMs = durationMs;
  }

  getSnapshot = () => this.#message;

  show = (message) => {
    this.#message = message;
    this.emit(message);
    clearTimeout(this.#timer);
    this.#timer = setTimeout(() => this.hide(), this.#durationMs);
  };

  hide = () => {
    clearTimeout(this.#timer);
    this.#timer = null;
    if (this.#message === null) return;
    this.#message = null;
    this.emit(null);
  };

  destroy() {
    clearTimeout(this.#timer);
    super.destroy();
  }
}
