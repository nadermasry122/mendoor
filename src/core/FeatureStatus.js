/* ══════════════════════════════════════════════════════════════
   FeatureStatus — unveränderliches Wertobjekt je Funktionsbereich
   ──────────────────────────────────────────────────────────────
   Vier Zustände, die die Oberfläche als Ampel abbildet:

     unknown  → grau   (noch nicht geprüft)
     checking → amber  (Prüfung läuft)
     up       → grün   (Dienst antwortet)
     down     → rot    (Dienst nicht erreichbar)

   Instanzen werden nie mutiert, sondern ersetzt. Dadurch bleibt die
   Referenz zwischen zwei Änderungen stabil (useSyncExternalStore) und
   jeder Vergleich ist ein Identitätsvergleich.
   ══════════════════════════════════════════════════════════════ */

export const FeatureState = Object.freeze({
  UNKNOWN: 'unknown',
  CHECKING: 'checking',
  UP: 'up',
  DOWN: 'down',
});

export const STATUS_TEXT = Object.freeze({
  [FeatureState.UNKNOWN]: 'noch nicht geprüft',
  [FeatureState.CHECKING]: 'wird geprüft …',
  [FeatureState.UP]: 'verfügbar',
  [FeatureState.DOWN]: 'nicht erreichbar',
});

export class FeatureStatus {
  constructor({ status = FeatureState.UNKNOWN, reason = null, checkedAt = null, latencyMs = null } = {}) {
    this.status = status;
    this.reason = reason;
    this.checkedAt = checkedAt;
    this.latencyMs = latencyMs;
    Object.freeze(this);
  }

  get isUp() {
    return this.status === FeatureState.UP;
  }

  get isDown() {
    return this.status === FeatureState.DOWN;
  }

  get isPending() {
    return this.status === FeatureState.CHECKING;
  }

  get isKnown() {
    return this.status === FeatureState.UP || this.status === FeatureState.DOWN;
  }

  get label() {
    return STATUS_TEXT[this.status] || STATUS_TEXT[FeatureState.UNKNOWN];
  }

  with(patch = {}) {
    return new FeatureStatus({ ...this, ...patch });
  }

  equals(other) {
    return (
      other instanceof FeatureStatus &&
      other.status === this.status &&
      other.reason === this.reason &&
      other.checkedAt === this.checkedAt &&
      other.latencyMs === this.latencyMs
    );
  }

  static unknown(reason = null) {
    return new FeatureStatus({ status: FeatureState.UNKNOWN, reason });
  }

  static checking() {
    return new FeatureStatus({ status: FeatureState.CHECKING });
  }

  static up({ latencyMs = null, checkedAt = Date.now() } = {}) {
    return new FeatureStatus({ status: FeatureState.UP, latencyMs, checkedAt });
  }

  static down({ reason = null, latencyMs = null, checkedAt = Date.now() } = {}) {
    return new FeatureStatus({ status: FeatureState.DOWN, reason, latencyMs, checkedAt });
  }
}

/* Gemeinsame Instanz für unbekannte IDs: hält die Snapshot-Referenz stabil. */
export const UNKNOWN_STATUS = FeatureStatus.unknown();
