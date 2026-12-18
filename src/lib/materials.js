/* ══════════════════════════════════════════════════════════════
   Materialdaten für ein gescanntes Gerät (ADR D10)

   Drei Ebenen, von grob nach fein:

     1. Geräteklasse  → Massenanteile (Studie/Erhebung, siehe
                        constants/materials.js)
     2. Gerätedaten   → Gewicht, Displaydiagonale, Akkukapazität
                        (Datenblatt + Wikidata, siehe lib/specs.js)
     3. Bauteile      → Akku- und Displaymasse, berechnet aus (2)

   Die Bauteile werden aus der Gesamtmasse herausgerechnet, die
   restlichen Anteile der Klasse auf die Restmasse umgelegt. Dadurch
   summiert sich das Diagramm immer auf 100 % — und jede Zeile trägt
   ihre Herkunft („Gerätedaten“ oder „Studie“) sichtbar mit.
   ══════════════════════════════════════════════════════════════ */
import {
  MATERIAL_GROUPS,
  MATERIAL_PROFILES,
  MATERIAL_QUALITY,
  MATERIAL_SOURCES,
  PROFILE_MATCHERS,
  WEIGHT_OVERRIDES,
} from '../constants/materials.js';

/*
 * Bauteile, die nicht in den Studienprofilen stehen, aber aus
 * Gerätedaten berechnet werden können. Inhaltlich dieselben Felder wie
 * MATERIAL_GROUPS, damit Diagramm, Tabelle und Legende nichts wissen
 * müssen über die Herkunft.
 */
export const COMPONENT_GROUPS = {
  battery: {
    label: 'Akku',
    examples: 'Lithium-Ionen-Zellen, Schutzschaltung',
    recyclable: 'gut',
    hazardous: true,
    contains: ['Lithium', 'Kobalt', 'Nickel'],
  },
  display: {
    label: 'Display & Glas',
    examples: 'Panel, Deckglas, Touchschicht',
    recyclable: 'eingeschränkt',
    contains: ['Glas', 'Indium', 'Seltene Erden'],
  },
};

/* Anteil der Masse, den berechnete Bauteile höchstens belegen dürfen.
   Darüber stimmt etwas nicht (falsches Datenblatt, falsches Gerät) —
   dann bleibt es bei den Klassenwerten. */
const MAX_COMPONENT_SHARE = 0.85;

/* Gerätename → Profil-ID. Erster Treffer gewinnt (Reihenfolge in
   constants/materials.js entscheidet, z. B. LED-TV vor Lampe). */
export function detectProfileId(device) {
  const name = String(device || '').trim();
  if (!name) return 'generic';
  for (const [pattern, id] of PROFILE_MATCHERS) {
    if (pattern.test(name)) return id;
  }
  return 'generic';
}

/* Typisches Gerätegewicht in Gramm — Herstellerangabe, sonst Klassenwert. */
export function detectWeight(device, fallback = 0) {
  const name = String(device || '');
  for (const [pattern, grams] of WEIGHT_OVERRIDES) {
    if (pattern.test(name)) return { grams, exact: true };
  }
  return { grams: fallback, exact: false };
}

export function formatNumber(value, decimals = 1) {
  const n = Number(value);
  if (!Number.isFinite(n)) return '';
  return n.toLocaleString('de-DE', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

/* Gramm → lesbare Masse. Unter 1 g in Milligramm, ab 1 kg in Kilogramm. */
export function formatMass(grams) {
  const g = Number(grams);
  if (!Number.isFinite(g) || g <= 0) return '—';
  if (g < 1) return `${Math.round(g * 1000)} mg`;
  if (g < 1000) return `${formatNumber(g, g < 10 ? 1 : 0)} g`;
  return `${formatNumber(g / 1000, 1)} kg`;
}

export function formatShare(share) {
  return `${formatNumber(share, share % 1 === 0 ? 0 : 1)} %`;
}

/*
 * Anteile auf eine angezeigte Summe von exakt 100 % bringen:
 * gerundet wird auf eine Nachkommastelle, der Rest wandert in den
 * größten Posten. Sonst stünde in der Tabelle 99,9 % oder 100,1 %.
 */
function normalizeShares(parts) {
  if (parts.length === 0) return [];
  const rounded = parts.map((part) => ({
    ...part,
    share: Math.round(Number(part.share) * 10) / 10,
  }));

  const sum = rounded.reduce((acc, part) => acc + part.share, 0);
  const diff = Math.round((100 - sum) * 10) / 10;
  if (diff !== 0) {
    let largest = 0;
    rounded.forEach((part, index) => {
      if (part.share > rounded[largest].share) largest = index;
    });
    rounded[largest].share = Math.round((rounded[largest].share + diff) * 10) / 10;
  }

  return rounded;
}

/* Rohanteile (Prozent) → anzeigbare Posten mit Ton, Gramm und Herkunft. */
function decorate(parts, weightG) {
  return parts.map((part, index) => ({
    key: part.key,
    label: part.label,
    examples: part.examples || '',
    share: part.share,
    tone: (index % 6) + 1,
    grams: weightG > 0 ? (weightG * part.share) / 100 : 0,
    basis: part.basis || 'class',
    tolerance: part.tolerance || 0,
    recyclable: part.recyclable || '',
    hazardous: Boolean(part.hazardous),
    contains: part.contains || [],
  }));
}

/*
 * Klassenanteile + berechnete Bauteile zu einer Bilanz verbinden.
 * Liefert null, wenn keine brauchbaren Bauteile vorliegen.
 */
function composeWithComponents(classParts, weightG, components) {
  const battery = components?.battery?.grams || 0;
  const display = components?.display?.grams || 0;
  const carved = battery + display;

  if (!weightG || carved <= 0 || carved > weightG * MAX_COMPONENT_SHARE) return null;

  const restGrams = weightG - carved;
  const composed = [];

  if (components.battery) {
    composed.push({
      key: 'battery',
      ...COMPONENT_GROUPS.battery,
      share: (battery / weightG) * 100,
      grams: battery,
      basis: 'device',
      tolerance: components.battery.tolerance,
    });
  }
  if (components.display) {
    composed.push({
      key: 'display',
      ...COMPONENT_GROUPS.display,
      share: (display / weightG) * 100,
      grams: display,
      basis: 'device',
      tolerance: components.display.tolerance,
    });
  }

  /* Restmasse nach den relativen Anteilen der Geräteklasse aufteilen.
     Metadaten (Beispiele, Rohstoffe, Recycling, Sondermüll) müssen
     mitkommen: Sonst kennt die Tabelle bei Geräten mit Datenblatt zwar
     die Gruppe „Leiterplatten“, aber nicht mehr die darin enthaltenen
     Rohstoffe — und der Assistent könnte Fragen dazu nicht belegen. */
  for (const part of classParts) {
    composed.push({
      ...part,
      share: (restGrams * part.share) / weightG,
      grams: (restGrams * part.share) / 100,
      basis: 'class',
      tolerance: part.tolerance || 0,
    });
  }

  return composed;
}

/*
 * Profil auflösen:
 *   { id, label, icon, quality, basis, caveat, weightG, weightIsExact,
 *     parts: [{ key, label, share, grams, tone, basis, tolerance, ... }],
 *     metalsShare, electronicsShare, contains, elements, sources,
 *     componentsUsed }
 *
 * `electronicsShare` fasst Leiterplatten und sonstige Elektronik zusammen
 * (die Studienkategorie „sonstige Elektronik“ allein sind nur 17 %).
 *
 * `specs` ist optional (Form siehe lib/specs.js). Ohne Gerätedaten
 * bleibt es bei den Klassenanteilen — dasselbe Verhalten wie vorher.
 */
export function resolveMaterialProfile(device, specs = null) {
  const id = detectProfileId(device);
  const own = MATERIAL_PROFILES[id] || MATERIAL_PROFILES.generic;

  /* Übertragene Profile (Tablet) erben die Anteile ihrer Basisklasse,
     behalten aber eigenes Gewicht und eigene Kennzeichnung. */
  const base = own.derivedFrom
    ? MATERIAL_PROFILES[own.derivedFrom] || own
    : own;

  const classParts = normalizeShares(base.parts || []).map((part, index) => {
    const group = MATERIAL_GROUPS[part.group] || { label: part.group, examples: '' };
    return {
      key: part.group,
      label: group.label,
      examples: group.examples || '',
      share: part.share,
      tolerance: part.tolerance || 0,
      tone: (index % 6) + 1,
      recyclable: group.recyclable || '',
      hazardous: Boolean(group.hazardous),
      contains: group.contains || [],
    };
  });

  const classWeight = Number(own.weight) || Number(base.weight) || 0;
  const weight = detectWeight(device, classWeight);
  const weightG = specs?.weightG || weight.grams;

  const composed = composeWithComponents(classParts, weightG, specs?.components);
  const finalParts = normalizeShares(composed || classParts.map((part) => ({ ...part, basis: 'class' })));

  const parts = decorate(finalParts, weightG);

  const shareOf = (keys) =>
    parts.filter((part) => keys.includes(part.key)).reduce((acc, part) => acc + part.share, 0);

  const quality = MATERIAL_QUALITY[own.quality] || MATERIAL_QUALITY.survey;
  const sourceIds = Array.isArray(own.sources) ? own.sources : base.sources || [];

  return {
    id: own.id,
    label: own.label,
    icon: own.icon,
    basis: own.basis || base.basis || '',
    caveat: own.caveat || base.caveat || '',
    derivedFrom: own.derivedFrom ? MATERIAL_PROFILES[own.derivedFrom]?.label || '' : '',
    quality: own.quality,
    qualityLabel: quality.label,
    qualityShort: quality.short || quality.label,
    qualityHint: quality.hint,
    weightG,
    weightIsExact: Boolean(specs?.weightBasis === 'datasheet' || specs?.weightBasis === 'wikidata' || weight.exact),
    componentsUsed: Boolean(composed),
    parts,
    metalsShare: shareOf(['steel', 'nonFerrous']),
    electronicsShare: shareOf(['pcb', 'electronics', 'display']),
    /* Enthaltene Rohstoffe, ohne Dopplungen, in Reihenfolge der Gruppen. */
    contains: [...new Set(parts.flatMap((part) => part.contains))],
    elements: Array.isArray(base.elements) ? base.elements : [],
    elementNote: base.elementNote || '',
    sources: sourceIds
      .map((key) => ({ key, ...(MATERIAL_SOURCES[key] || {}) }))
      .filter((source) => source.label),
  };
}

/* Für die Kopfzeile der Detailseite: kompakte Kennzahlen. */
export function buildMaterialFacts(profile) {
  return [
    { label: 'Geräteklasse', value: profile.label },
    {
      label: profile.weightIsExact ? 'Gewicht' : 'Gewicht (typisch)',
      value: profile.weightG > 0 ? formatMass(profile.weightG) : 'unbekannt',
    },
    { label: 'Datenbasis', value: profile.componentsUsed ? 'Studie + Gerät' : profile.qualityShort },
  ];
}
