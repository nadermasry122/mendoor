/* ══════════════════════════════════════════════════════════════
   mendooR — Gerätefakten für den Reparaturassistenten

   Warum das nötig ist: Der Assistent bekam bisher nur Gerätename,
   Typenschild-Text und die aus iFixit/Archiv/Web geholten Chunks.
   Fragen nach der Materialbilanz („Wie viel Gold steckt drin?“)
   konnten damit nicht beantwortet werden, obwohl die App die Zahlen
   auf dem Ergebnis- und dem Zusammensetzungs-Screen bereits anzeigt.

   Deshalb schickt der Client die angezeigten Fakten kompakt mit. Der
   Worker macht daraus drei zusätzliche, zitierfähige Einträge
   („App-Daten“), die wie jede andere Quelle durch Zitierung und
   Nummerierung laufen — aber immer vollständig in den Kontext kommen
   und Vorrang haben, weil sie geprüfte, studienbelegte Werte der
   Geräteklasse sind.

   Übertragen werden Rohwerte (keine fertigen Werte-Strings), damit
   Formatierung und Wortlaut an einer Stelle im Worker entstehen.
   ══════════════════════════════════════════════════════════════ */

/** Feste ID der synthetischen Quelle in Quellenliste und Prompt. */
export const FACTS_SOURCE_ID = 'app-material';

/** Chunk-IDs bewusst im reservierten Bereich (Bundle nutzt c1…c70). */
const MATERIAL_CHUNK_ID = 'c9001';
const ELEMENTS_CHUNK_ID = 'c9002';
const SPECS_CHUNK_ID = 'c9003';

const MAX_TEXT = 2600;
const MAX_PARTS = 12;
const MAX_ELEMENTS = 12;
const MAX_SPECS = 14;
const MAX_SOURCES = 6;
const MAX_CONTAINS = 10;

const toText = (value, max = 160) =>
  String(value ?? '')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);

const toNumber = (value, { max = 1e7 } = {}) => {
  const n = Number(value);
  if (!Number.isFinite(n) || n < 0 || n > max) return null;
  return n;
};

const decimal = (value, digits = 1) => {
  const rounded = Number(value.toFixed(digits));
  return String(rounded).replace('.', ',');
};

const toList = (value, max = MAX_CONTAINS, maxItem = 40) =>
  Array.isArray(value)
    ? [...new Set(value.map((item) => toText(item, maxItem)).filter(Boolean))].slice(0, max)
    : [];

function grams(value) {
  if (!Number.isFinite(value) || value <= 0) return '';
  if (value < 1) return `${Math.round(value * 1000)} mg`;
  if (value < 10) return `${decimal(value)} g`;
  if (value < 1000) return `${Math.round(value)} g`;
  return `${decimal(value / 1000)} kg`;
}

const percent = (value) => `${decimal(value, value % 1 === 0 ? 0 : 1)} %`;

const SPEC_SOURCE_LABELS = {
  datasheet: 'Datenblatt',
  wikidata: 'Wikidata',
  class: 'Geräteklasse (typisch)',
};

/*
 * Eingabe des Clients prüfen und begrenzen. Alles ist optional: Fehlt
 * ein Feld, bleibt der Block kürzer — es wird nichts erfunden.
 */
export function normalizeFacts(value) {
  if (!value || typeof value !== 'object') return null;

  const parts = Array.isArray(value.parts)
    ? value.parts
        .slice(0, MAX_PARTS)
        .map((part) => {
          const label = toText(part?.label, 60);
          const share = toNumber(part?.share, { max: 100 });
          if (!label || share === null) return null;
          return {
            key: toText(part?.key, 30),
            label,
            examples: toText(part?.examples, 120),
            share,
            grams: toNumber(part?.grams, { max: 1e6 }),
            tolerance: toNumber(part?.tolerance, { max: 1 }),
            basis: toText(part?.basis, 20),
            recyclable: toText(part?.recyclable, 20),
            hazardous: Boolean(part?.hazardous),
            contains: toList(part?.contains, 8, 40),
          };
        })
        .filter(Boolean)
    : [];

  const elements = Array.isArray(value.elements)
    ? value.elements
        .slice(0, MAX_ELEMENTS)
        .map((element) => {
          const label = toText(element?.label, 40);
          const mg = toNumber(element?.mg, { max: 1e6 });
          if (!label || mg === null) return null;
          return { label, symbol: toText(element?.symbol, 4), mg };
        })
        .filter(Boolean)
    : [];

  const sources = Array.isArray(value.sources)
    ? value.sources
        .slice(0, MAX_SOURCES)
        .map((source) => {
          const label = toText(source?.label, 200);
          if (!label) return null;
          const url = toText(source?.url, 300);
          return { label, url: /^https?:\/\//.test(url) ? url : '' };
        })
        .filter(Boolean)
    : [];

  const specs = Array.isArray(value.specs)
    ? value.specs
        .slice(0, MAX_SPECS)
        .map((row) => {
          const label = toText(row?.label, 60);
          const rowValue = toText(row?.value, 80);
          if (!label || !rowValue) return null;
          return { label, value: rowValue, source: toText(row?.source, 20) };
        })
        .filter(Boolean)
    : [];

  const weightG = toNumber(value.weightG, { max: 1e6 });
  const className = toText(value.className ?? value.label, 80);

  const facts = {
    className,
    model: toText(value.model, 100),
    derivedFrom: toText(value.derivedFrom, 80),
    quality: toText(value.quality, 40),
    qualityHint: toText(value.qualityHint, 200),
    basis: toText(value.basis, 200),
    caveat: toText(value.caveat, 300),
    weightG,
    weightIsExact: Boolean(value.weightIsExact),
    componentsUsed: Boolean(value.componentsUsed),
    metalsShare: toNumber(value.metalsShare, { max: 100 }),
    electronicsShare: toNumber(value.electronicsShare, { max: 100 }),
    contains: toList(value.contains, MAX_CONTAINS, 40),
    parts,
    elements,
    elementNote: toText(value.elementNote, 200),
    specs,
    sources,
  };

  if (
    !parts.length &&
    !elements.length &&
    !specs.length &&
    !facts.contains.length &&
    !weightG &&
    !facts.caveat
  ) {
    return null;
  }
  return facts;
}

/* ── Textblöcke für den Prompt ─────────────────────────────── */
export function factsTexts(facts) {
  if (!facts) return { material: '', elements: '', specs: '' };

  const header = [
    facts.className ? `Geräteklasse: ${facts.className}` : '',
    facts.model ? `Modell laut Datenblatt/Wikidata: ${facts.model}` : '',
    facts.derivedFrom ? `Abgeleitet von: ${facts.derivedFrom}` : '',
    facts.quality ? `Datenqualität: ${facts.quality}` : '',
    facts.weightG
      ? facts.weightIsExact
        ? `Gewicht: ${grams(facts.weightG)} (Herstellerangabe bzw. Datenblatt)`
        : `Gewicht: ca. ${grams(facts.weightG)} (Klassendurchschnitt, kein Messwert am Gerät)`
      : '',
    facts.componentsUsed
      ? 'Bauteile: Akku und Display aus Gerätedaten berechnet; die übrigen Anteile sind Studienwerte der Geräteklasse.'
      : '',
  ]
    .filter(Boolean)
    .join('\n');

  const partLines = (facts.parts || []).map((part) => {
    const bits = [`≈ ${percent(part.share)}`];
    if (part.tolerance > 0) bits.push(`± ${percent(part.tolerance * 100)}`);
    if (part.grams > 0) bits.push(`ca. ${grams(part.grams)}`);
    if (part.basis === 'device') bits.push('aus Gerätedaten berechnet');
    if (part.basis === 'class') bits.push('Studienwert');
    if (part.hazardous) bits.push('Sondermüll');
    if (part.recyclable) bits.push(`Recycling: ${part.recyclable}`);

    const examples = part.examples ? ` (${part.examples})` : '';
    const contains = Array.isArray(part.contains) && part.contains.length
      ? ` · enthält: ${part.contains.join(', ')}`
      : '';
    return `- ${part.label}${examples}: ${bits.join(' · ')}${contains}`;
  });

  const containsLine = facts.contains?.length
    ? `Wertstoffe in diesen Materialgruppen (App-Anzeige): ${facts.contains.join(', ')}.`
    : '';

  const shareLines = [];
  if (Number.isFinite(facts.metalsShare)) {
    shareLines.push(`Metalle gesamt: ≈ ${percent(facts.metalsShare)}`);
  }
  if (Number.isFinite(facts.electronicsShare)) {
    shareLines.push(`Elektronik & Platinen gesamt: ≈ ${percent(facts.electronicsShare)}`);
  }

  const material = [
    header,
    partLines.length ? `Materialanteile am Gewicht (Schätzwerte):\n${partLines.join('\n')}` : '',
    shareLines.length ? `Kennzahlen der App: ${shareLines.join(' · ')}` : '',
    containsLine,
    facts.basis ? `Datenbasis: ${facts.basis}` : '',
    facts.caveat ? `Einordnung: ${facts.caveat}` : '',
    facts.qualityHint ? `Datenqualität: ${facts.qualityHint}` : '',
    partLines.length
      ? 'Hinweis: Die App-Daten nennen für Materialgruppen Massenanteil und Masse, keine Stückzahlen (z. B. Anzahl der Leiterplatten).'
      : '',
  ]
    .filter(Boolean)
    .join('\n');

  const elementLines = (facts.elements || []).map((element) =>
    `${element.label}${element.symbol ? ` (${element.symbol})` : ''}: ${grams(element.mg / 1000)} je Gerät`
  );

  const elements = elementLines.length
    ? [
        `Rohstoffmengen je Gerät (Schätzwerte der Geräteklasse, keine Messung am Exemplar):\n${elementLines
          .map((line) => `- ${line}`)
          .join('\n')}`,
        facts.elementNote ? `Quelle: ${facts.elementNote}` : '',
      ]
        .filter(Boolean)
        .join('\n')
    : '';

  const specs = (facts.specs || [])
    .map((row) => {
      const origin = SPEC_SOURCE_LABELS[row.source] || '';
      return `- ${row.label}: ${row.value}${origin ? ` (${origin})` : ''}`;
    })
    .join('\n');

  return {
    material: material.slice(0, MAX_TEXT),
    elements: elements.slice(0, MAX_TEXT),
    specs: specs ? `Technische Daten aus der App:\n${specs}`.slice(0, MAX_TEXT) : '',
  };
}

/*
 * Fakten → zitierfähige Quelle + Chunks. Bewusst dieselbe Form wie ein
 * aus dem Netz geholter Eintrag, damit Auswahl, Zitierung und
 * Nummerierung unverändert funktionieren.
 */
export function factsToBundle(facts) {
  if (!facts) return null;
  const { material, elements, specs } = factsTexts(facts);
  if (!material && !elements && !specs) return null;

  const title = facts.className
    ? `Materialbilanz ${facts.className} (App-Daten)`
    : 'Materialbilanz (App-Daten)';

  const chunks = [];
  if (material) {
    chunks.push({
      id: MATERIAL_CHUNK_ID,
      sourceId: FACTS_SOURCE_ID,
      heading: 'Materialbilanz und Gewicht (App-Daten)',
      text: material,
    });
  }
  if (elements) {
    chunks.push({
      id: ELEMENTS_CHUNK_ID,
      sourceId: FACTS_SOURCE_ID,
      heading: 'Rohstoffmengen je Gerät (App-Daten)',
      text: elements,
    });
  }
  if (specs) {
    chunks.push({
      id: SPECS_CHUNK_ID,
      sourceId: FACTS_SOURCE_ID,
      heading: 'Technische Daten (App-Daten)',
      text: specs,
    });
  }

  return {
    source: {
      id: FACTS_SOURCE_ID,
      type: 'app',
      title,
      url: facts.sources?.[0]?.url || '',
      snippet: material.split('\n').slice(0, 3).join(' · ').slice(0, 480),
      meta: 'Werte, die die App auf dem Ergebnis- und Zusammensetzungs-Screen anzeigt',
      license: '',
      attribution: 'mendooR (Studienwerte, siehe Quellen)',
    },
    chunks,
  };
}

/** Bundle um die Fakten ergänzen — ohne die Originaldaten zu verändern. */
export function withFacts(bundle, facts) {
  const extra = factsToBundle(facts);
  if (!extra) return bundle;
  return {
    ...bundle,
    sources: [...(bundle.sources || []), extra.source],
    chunks: [...(bundle.chunks || []), ...extra.chunks],
  };
}
