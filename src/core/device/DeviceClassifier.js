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
    return this.#descriptorForId(this.detectId(device));
  }

  /**
   * Verfeinert die lokale Klassifikation mit einem externen Hinweis
   * (z. B. Wikidata-Beschreibung oder `instance of`-Label). Der Hinweis
   * gewinnt nur, wenn er einer bekannten Klasse zugeordnet werden kann.
   *
   * @param {string} device Gerätename.
   * @param {string} hint Externer Beschreibungstext.
   * @returns {{ id: string, label: string, icon: string }} Eingefrorene Beschreibung.
   */
  classifyRemote(device, hint) {
    const remoteId = this.detectId(hint);
    if (remoteId !== 'generic') return this.#descriptorForId(remoteId);
    return this.classify(device);
  }

  #descriptorForId(id) {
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
