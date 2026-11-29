import { Observable } from './Observable.js';
import { FeatureState, FeatureStatus, UNKNOWN_STATUS } from './FeatureStatus.js';

/* ══════════════════════════════════════════════════════════════
   FeatureStatusStore — zentrale Ampel aller Funktionsbereiche
   ──────────────────────────────────────────────────────────────
   Kennt je Feature genau einen FeatureStatus. Dienste melden ihren
   Zustand selbst (checking/up/down), der FeatureMonitor überträgt das
   Ergebnis der Gesundheitsprüfung, und die UI liest per
   useSyncExternalStore genau einen Eintrag.

   Lokale Funktionen (Materialien, Entsorgung, Community-Linkouts)
   starten grün: Sie hängen von keinem Netz ab und können nicht
   ausfallen. Remote-Funktionen starten grau, bis die erste Prüfung
   ein Ergebnis liefert.
   ══════════════════════════════════════════════════════════════ */
export class FeatureStatusStore extends Observable {
  #entries = new Map();
  #labels = new Map();
  #local = new Set();
  #snapshot;

  constructor(definitions = []) {
    super();
    for (const definition of definitions) {
      const id = definition.id;
      this.#labels.set(id, definition.label || id);
      if (definition.local) {
        this.#local.add(id);
        this.#entries.set(id, FeatureStatus.up());
      } else {
        this.#entries.set(id, FeatureStatus.unknown());
      }
    }
    this.#snapshot = this.#buildSnapshot();
  }

  /* Stabile Getter für React: Eintrag und Gesamtbild. */
  get = (id) => this.#entries.get(id) || UNKNOWN_STATUS;

  getSnapshot = () => this.#snapshot;

  labelFor(id) {
    return this.#labels.get(id) || id;
  }

  has(id) {
    return this.#entries.has(id);
  }

  ids() {
    return [...this.#entries.keys()];
  }

  /* Einheitlicher Schreibpfad: vergleicht, ersetzt, benachrichtigt. */
  set(id, next) {
    const current = this.#entries.get(id);
    if (!current || !(next instanceof FeatureStatus) || current.equals(next)) return false;
    this.#entries.set(id, next);
    this.#snapshot = this.#buildSnapshot();
    this.emit(this.#snapshot);
    return true;
  }

  checking(id) {
    return this.set(id, FeatureStatus.checking());
  }

  up(id, meta = {}) {
    return this.set(id, FeatureStatus.up(meta));
  }

  down(id, { reason = null, latencyMs = null } = {}) {
    return this.set(id, FeatureStatus.down({ reason, latencyMs }));
  }

  unknown(id, reason = null) {
    return this.set(id, FeatureStatus.unknown(reason));
  }

  /* Alle Remote-Features auf „wird geprüft“ setzen (ohne lokale). */
  markChecking(ids = this.ids()) {
    let changed = false;
    for (const id of ids) {
      if (this.#local.has(id)) continue;
      changed = this.checking(id) || changed;
    }
    return changed;
  }

  /* Antwort von /api/health übernehmen.
     report = { features: { guides: { status, reason, latencyMs }, … } } */
  applyReport(report) {
    const features = report && typeof report === 'object' ? report.features : null;
    if (!features || typeof features !== 'object') return false;

    let changed = false;
    for (const [id, entry] of Object.entries(features)) {
      if (!this.#entries.has(id) || !entry) continue;
      const checkedAt = Number(entry.checkedAt) || Date.now();
      const latencyMs = Number.isFinite(entry.latencyMs) ? entry.latencyMs : null;
      const next =
        entry.status === FeatureState.UP
          ? FeatureStatus.up({ latencyMs, checkedAt })
          : FeatureStatus.down({ reason: entry.reason || null, latencyMs, checkedAt });
      changed = this.set(id, next) || changed;
    }
    return changed;
  }

  /* Zurück in den Ausgangszustand (z. B. wenn die Sitzung neu beginnt). */
  reset() {
    let changed = false;
    for (const id of this.#entries.keys()) {
      const next = this.#local.has(id) ? FeatureStatus.up() : FeatureStatus.unknown();
      changed = this.set(id, next) || changed;
    }
    return changed;
  }

  /* Kompakte Zählung für die Zusammenfassung. */
  summary() {
    return { ...this.#snapshot.counts, total: this.#snapshot.total };
  }

  #buildSnapshot() {
    const entries = {};
    const counts = { up: 0, down: 0, checking: 0, unknown: 0 };
    for (const [id, entry] of this.#entries) {
      entries[id] = entry;
      counts[entry.status] = (counts[entry.status] || 0) + 1;
    }
    return Object.freeze({
      entries: Object.freeze(entries),
      counts: Object.freeze(counts),
      total: this.#entries.size,
      updatedAt: Date.now(),
    });
  }
}
