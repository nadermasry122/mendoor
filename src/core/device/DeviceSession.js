import { Observable } from '../Observable.js';
import { DeviceClassifier } from './DeviceClassifier.js';
import { DEMO_DEVICE } from '../../constants/content.js';

const MAX_RECENT = 5;
const MAX_RAW_TEXT = 2000;
const MAX_CANDIDATES = 8;

/* ══════════════════════════════════════════════════════════════
   DeviceSession — aktuelles Gerät und Scan-Historie
   ──────────────────────────────────────────────────────────────
   Hält den Gerätekontext (ADR D9): Name, bereinigter Typenschild-
   Text und OCR-Vorschläge — bewusst nur im Speicher, damit keine
   Seriennummern persistiert werden.

   Drei Zugriffe mit klarer Semantik:
     open(name, meta)     → neuer Scan (Historie ergänzen)
     update(name)         → Korrektur (Historie ergänzen)
     select(name)         → vorhandenen Eintrag öffnen (Historie unverändert)
     adoptRouteName(name) → Name aus URL/History übernehmen (keine Historie)
   ══════════════════════════════════════════════════════════════ */
export class DeviceSession extends Observable {
  #state;
  #classifier;

  constructor({
    initialName = DEMO_DEVICE,
    defaultDevice = DEMO_DEVICE,
    classifier = new DeviceClassifier(),
  } = {}) {
    super();
    this.#classifier = classifier;
    const name = String(initialName || defaultDevice).trim() || defaultDevice;
    this.#state = {
      name,
      deviceClass: this.#classifier.classify(name),
      rawText: '',
      candidates: [],
      recentScans: [],
    };
  }

  getSnapshot = () => this.#state;

  get name() {
    return this.#state.name;
  }

  get deviceClass() {
    return this.#state.deviceClass;
  }

  get rawText() {
    return this.#state.rawText;
  }

  get candidates() {
    return this.#state.candidates;
  }

  get recentScans() {
    return this.#state.recentScans;
  }

  open(name, meta = {}) {
    const trimmed = this.#normalize(name);
    if (!trimmed) return null;

    const deviceClass = this.#classifier.classify(trimmed);
    this.#setState({
      name: trimmed,
      deviceClass,
      rawText: String(meta.rawText || '').slice(0, MAX_RAW_TEXT),
      candidates: Array.isArray(meta.candidates) ? meta.candidates.slice(0, MAX_CANDIDATES) : [],
      recentScans: this.#withEntry(trimmed, meta.label || 'Erkannt via Scan', deviceClass),
    });
    return trimmed;
  }

  update(name) {
    const trimmed = this.#normalize(name);
    if (!trimmed) return null;

    const deviceClass = this.#classifier.classify(trimmed);
    this.#setState({
      ...this.#state,
      name: trimmed,
      deviceClass,
      recentScans: this.#withEntry(trimmed, 'Korrigiert', deviceClass),
    });
    return trimmed;
  }

  /* Vorhandenen Eintrag öffnen: Name und Kontext wechseln, Liste bleibt. */
  select(name) {
    const trimmed = this.#normalize(name);
    if (!trimmed) return null;
    this.#setState({
      ...this.#state,
      name: trimmed,
      deviceClass: this.#classifier.classify(trimmed),
    });
    return trimmed;
  }

  /* Route/History hat Vorrang: Name übernehmen, Typenschild-Kontext behalten. */
  adoptRouteName(name) {
    const trimmed = this.#normalize(name);
    if (!trimmed || trimmed === this.#state.name) return null;
    this.#setState({
      ...this.#state,
      name: trimmed,
      deviceClass: this.#classifier.classify(trimmed),
    });
    return trimmed;
  }

  /*
   * Nachträgliche Verfeinerung durch einen externen Hinweis (z. B.
   * Wikidata-Beschreibung). Aktualisiert das aktuelle Gerät nur, wenn
   * der Name noch passt, und den passenden Historieneintrag unabhängig
   * davon. Gleiche Klasse → kein neuer Snapshot.
   */
  refineClass(name, hint) {
    const trimmed = this.#normalize(name);
    if (!trimmed || !hint) return null;

    const deviceClass = this.#classifier.classifyRemote(trimmed, hint);
    const currentMatches = this.#state.name === trimmed;
    let changed = currentMatches && deviceClass.id !== this.#state.deviceClass.id;

    const recentScans = this.#state.recentScans.map((entry) => {
      if (entry.name !== trimmed || entry.deviceClass.id === deviceClass.id) return entry;
      changed = true;
      return { ...entry, deviceClass };
    });

    if (!changed) return null;

    this.#setState({
      ...this.#state,
      deviceClass: currentMatches ? deviceClass : this.#state.deviceClass,
      recentScans,
    });
    return deviceClass;
  }

  #setState(next) {
    this.#state = Object.freeze(next);
    this.emit(this.#state);
  }

  #normalize(name) {
    return String(name || '').trim();
  }

  #withEntry(name, label, deviceClass) {
    const entry = {
      id: `${name}-${Date.now()}`,
      name,
      deviceClass,
      meta: label,
    };
    const withoutDupe = this.#state.recentScans.filter((item) => item.name !== name);
    return [entry, ...withoutDupe].slice(0, MAX_RECENT);
  }
}
