/* ══════════════════════════════════════════════════════════════
   FeatureRegistry — Katalog aller Funktionsbereiche des MVP
   ──────────────────────────────────────────────────────────────
   Jeder Eintrag beschreibt einen „Tab“ der Ergebnisliste bzw. einen
   Dienst (OCR). Die Registry ist die einzige Wahrheit für ID, Label,
   Icon, Lokal/Remote und ob der Bereich in der Statusübersicht
   erscheint. UI und Monitor lesen ausschließlich hier.
   ══════════════════════════════════════════════════════════════ */

export const FEATURE_DEFINITIONS = Object.freeze([
  {
    id: 'specs',
    label: 'Einzelheiten',
    source: 'Wikidata',
    icon: 'clipboard',
    local: false,
    tab: true,
    description: 'Technische Daten & Materialzusammensetzung',
  },
  {
    id: 'materials',
    label: 'Zusammensetzung',
    source: 'Studienwerte (lokal)',
    icon: 'flask',
    local: true,
    tab: false,
    description: 'Materialanteile und Bauteilmassen (in Einzelheiten)',
  },
  {
    id: 'guides',
    label: 'Repairguides',
    source: 'iFixit',
    icon: 'wrench',
    local: false,
    tab: true,
    description: 'Community-Anleitungen',
  },
  {
    id: 'community',
    label: 'Community',
    source: 'Reddit (Link-out)',
    icon: 'message',
    local: true,
    tab: true,
    description: 'Reparatur-Foren',
  },
  {
    id: 'archive',
    label: 'Archiv',
    source: 'Internet Archive',
    icon: 'file',
    local: false,
    tab: true,
    description: 'Alte Bedienungsanleitungen',
  },
  {
    id: 'websearch',
    label: 'Web-Suche',
    source: 'Tavily',
    icon: 'globe',
    local: false,
    tab: true,
    description: 'Fachartikel auf geprüften Seiten',
  },
  {
    id: 'ai',
    label: 'Reparaturassistent',
    source: 'Workers AI',
    icon: 'sparkle',
    local: false,
    tab: true,
    description: 'Belegte Antworten und Schritte',
  },
  {
    id: 'disposal',
    label: 'Entsorgung',
    source: 'Sammelstellen (lokal)',
    icon: 'recycle',
    local: true,
    tab: true,
    description: 'Recycling und Wiederverwendung',
  },
  {
    id: 'vision',
    label: 'Scan (OCR)',
    source: 'Cloud Vision',
    icon: 'scan',
    local: false,
    tab: false,
    description: 'Texterkennung des Typenschilds',
  },
]);

export class FeatureRegistry {
  #definitions;
  #byId;

  constructor(definitions = FEATURE_DEFINITIONS) {
    this.#definitions = [...definitions];
    this.#byId = new Map(this.#definitions.map((definition) => [definition.id, definition]));
  }

  list({ tab = null } = {}) {
    if (tab === null) return [...this.#definitions];
    return this.#definitions.filter((definition) => Boolean(definition.tab) === tab);
  }

  get(id) {
    return this.#byId.get(id) || null;
  }

  has(id) {
    return this.#byId.has(id);
  }

  localIds() {
    return this.list().filter((definition) => definition.local).map((definition) => definition.id);
  }

  remoteIds() {
    return this.list().filter((definition) => !definition.local).map((definition) => definition.id);
  }
}
