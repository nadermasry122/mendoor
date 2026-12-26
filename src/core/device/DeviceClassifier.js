import { MATERIAL_PROFILES, PROFILE_MATCHERS } from '../../constants/materials.js';

/* ══════════════════════════════════════════════════════════════
   DeviceClassifier — ordnet einen Gerätenamen einer Geräteklasse zu
   ──────────────────────────────────────────────────────────────
   Einzige Stelle, die Namen über die Profil-Matcher klassifiziert.
   Die sichtbaren Merkmale (Label, Icon) stammen aus MATERIAL_PROFILES,
   damit Materialbilanz und Darstellung dieselbe Klasse verwenden.
   ══════════════════════════════════════════════════════════════ */
export class DeviceClassifier {
  #profiles;
  #matchers;
  #descriptors = new Map();

  /**
   * @param {object} [deps] Abhängigkeiten (für Tests austauschbar).
   * @param {object} [deps.profiles] Profiltabelle (Standard: MATERIAL_PROFILES).
   * @param {Array<[RegExp, string]>} [deps.matchers] Muster (Standard: PROFILE_MATCHERS).
   */
  constructor({ profiles = MATERIAL_PROFILES, matchers = PROFILE_MATCHERS } = {}) {
    this.#profiles = profiles;
    this.#matchers = matchers;
  }

  /**
   * Ermittelt die Profil-ID zu einem Gerätenamen.
   * Der erste Treffer gewinnt; ohne Treffer oder Namen → `generic`.
   *
   * @param {string} device Gerätename.
   * @returns {string} Profil-ID.
   */
  detectId(device) {
    const name = String(device || '').trim();
    if (!name) return 'generic';
    for (const [pattern, id] of this.#matchers) {
      if (pattern.test(name)) return id;
    }
    return 'generic';
  }

  /**
   * Klassifiziert ein Gerät für die Darstellung.
   *
   * @param {string} device Gerätename.
   * @returns {{ id: string, label: string, icon: string }} Eingefrorene Beschreibung.
   */
  classify(device) {
    const id = this.detectId(device);
    if (this.#descriptors.has(id)) return this.#descriptors.get(id);

    const profile = this.#profiles[id] || this.#profiles.generic;
    const descriptor = Object.freeze({
      id: profile.id,
      label: profile.label,
      icon: profile.icon,
    });
    this.#descriptors.set(id, descriptor);
    return descriptor;
  }
}
