/* ══════════════════════════════════════════════════════════════
   Gerätedaten zusammenführen und Bauteilmassen berechnen (ADR D10)

   Drei Quellen, klar getrennt:
     1. Datenblatt  (src/constants/devices.js)  → Display, Akku, SoC
     2. Wikidata    (/api/specs, live)          → Masse, Maße, Jahr, Hersteller
     3. Geräteklasse (Materialprofil)           → alles Übrige

   Aus Displaydiagonale und Akkukapazität lassen sich zwei Bauteile
   berechnen, die in den Studien nur pauschal in „sonstiger Elektronik“
   stecken. Die Umrechnungsfaktoren sind aus einem veröffentlichten
   Teardown kalibriert (siehe unten) und werden mit Toleranz angegeben —
   es sind Rechenwerte, keine Messungen am gescannten Gerät.
   ══════════════════════════════════════════════════════════════ */
import { findDatasheet } from '../constants/devices.js';
import { formatNumber } from './materials.js';

/*
 * Kalibrierung aus: Life Cycle Assessment of a Smartphone (ICT4S 2016,
 * doi:10.2991/ict4s-16.2016.15) — Teardown eines 152-g-Geräts:
 *   Akku    48 g bei 3100 mAh / 3,8 V ≈ 11,8 Wh → 245 Wh/kg
 *   Display 21 g bei 5,2″ 16:9          ≈ 74,5 cm² → 0,28 g/cm²
 * Beide Werte liegen im literatureüblichen Bereich (Li-Ion-Zellen
 * 200–250 Wh/kg; Displaymodule 0,25–0,32 g/cm²).
 */
export const BATTERY_WH_PER_KG = 245;
export const DISPLAY_G_PER_CM2 = 0.28;

/* Toleranz der Rechenwerte, in der UI als „±“ ausgewiesen. */
export const BATTERY_TOLERANCE = 0.15;
export const DISPLAY_TOLERANCE = 0.2;

/* Nennspannung, wenn nur mAh bekannt sind (Li-Ion, Geräteklasse). */
const NOMINAL_VOLTAGE = 3.85;

/* Client-Gegenprobe zum Worker-Abgleich (functions/specs.js).
   Der Worker bewertet die Wikidata-Treffer bereits, aber die Anzeige
   verlässt sich nicht darauf: Passt der zurückgelieferte Name nicht zum
   gescannten Gerät, werden die Fremddaten verworfen. Sonst stünde die
   Masse eines anderen Modells in der Bilanz. */
const GUARD_STOP_TOKENS = new Set([
  'der', 'die', 'das', 'und', 'für', 'mit', 'von', 'the', 'and', 'for', 'with',
  'model', 'modell', 'typ', 'type', 'series', 'serie', 'edition', 'generation', 'gen',
  'smartphone', 'handy', 'notebook', 'laptop', 'tablet',
]);

/* Variantenwörter müssen auf beiden Seiten gleich sein (siehe
   functions/specs.js — dieselbe Regel, bewusst gespiegelt). */
const GUARD_VARIANTS = new Set([
  'max', 'plus', 'ultra', 'mini', 'lite', 'pro', 'se', 'fe', 'air',
  'fold', 'flip', 'note', 'play', 'neo',
]);

function guardTokens(value) {
  return String(value || '')
    .toLowerCase()
    .split(/[^a-z0-9äöüß]+/)
    .filter((token) => token && !GUARD_STOP_TOKENS.has(token));
}

export function specsMatchDevice(device, specs) {
  if (!specs) return false;
  const tokens = guardTokens(device);
  if (tokens.length === 0) return false;

  const haystack = `${specs.label || ''} ${specs.description || ''}`.toLowerCase();
  const numeric = tokens.filter((token) => /\d/.test(token));
  if (numeric.length > 0 && !numeric.every((token) => haystack.includes(token))) return false;

  const labelTokens = guardTokens(specs.label);
  const variants = (list) => [...new Set(list.filter((token) => GUARD_VARIANTS.has(token)))];
  const deviceVariants = variants(tokens);
  const labelVariants = variants(labelTokens);
  if (
    deviceVariants.length !== labelVariants.length ||
    deviceVariants.some((token) => !labelVariants.includes(token))
  ) {
    return false;
  }

  const matched = tokens.filter((token) => haystack.includes(token));
  return matched.length / tokens.length >= 0.5;
}

/* Fläche eines Displays in cm² aus Diagonale und Pixelverhältnis.
   Die Diagonale allein reicht nicht: Bei gleicher Diagonale hat ein
   breiteres Panel (19,5:9) weniger Fläche als ein 16:9-Panel. */
export function screenAreaCm2(inch, resolution) {
  const diagonal = Number(inch) * 2.54;
  if (!Number.isFinite(diagonal) || diagonal <= 0) return null;
  const [w, h] = Array.isArray(resolution) ? resolution.map(Number) : [];
  if (!w || !h) return null;
  return (diagonal * diagonal * (w * h)) / (w * w + h * h);
}

export function batteryWattHours(battery) {
  if (!battery) return null;
  if (Number.isFinite(Number(battery.wh)) && Number(battery.wh) > 0) return Number(battery.wh);
  if (Number.isFinite(Number(battery.mah)) && Number(battery.mah) > 0) {
    return (Number(battery.mah) * NOMINAL_VOLTAGE) / 1000;
  }
  return null;
}

export function batteryMassG(wh) {
  const value = Number(wh);
  if (!Number.isFinite(value) || value <= 0) return null;
  return (value / BATTERY_WH_PER_KG) * 1000;
}

export function displayMassG(areaCm2) {
  const value = Number(areaCm2);
  if (!Number.isFinite(value) || value <= 0) return null;
  return value * DISPLAY_G_PER_CM2;
}

/* „6,1″ · 2556 × 1179“ */
export function formatScreen(screen) {
  if (!screen || !screen.inch) return '';
  const res = Array.isArray(screen.resolution) ? screen.resolution.join(' × ') : '';
  return res ? `${formatNumber(screen.inch, screen.inch % 1 === 0 ? 0 : 1)}″ · ${res}` : `${formatNumber(screen.inch, 1)}″`;
}

function formatBattery(battery, wh) {
  if (!battery && !wh) return '';
  const parts = [];
  if (battery?.mah) parts.push(`${formatNumber(battery.mah, 0)} mAh`);
  if (wh) parts.push(`${formatNumber(wh, 1)} Wh`);
  return parts.join(' · ');
}

function formatDimensions(specs) {
  const { heightMm, widthMm, thicknessMm } = specs || {};
  if (!heightMm && !widthMm) return '';
  const parts = [heightMm, widthMm, thicknessMm]
    .filter((value) => Number.isFinite(Number(value)) && Number(value) > 0)
    .map((value) => formatNumber(value, Number(value) % 1 === 0 ? 0 : 1));
  return parts.length > 0 ? `${parts.join(' × ')} mm` : '';
}

/*
 * Datenblatt + Wikidata + Klassenstandard zu einer Sicht zusammenführen.
 *
 * `remote` ist die Antwort von /api/specs (darf null sein, wenn Wikidata
 * nichts Passendes hat oder offline ist). Das Datenblatt gewinnt bei
 * Display und Akku, Wikidata bei Masse und Maßen — es ist die aktuellere
 * und für das konkrete Modell verlässlichere Quelle.
 */
export function buildDeviceSpecs(device, remote, classWeightG = 0) {
  const datasheet = findDatasheet(device);
  const wikidata = remote?.found && specsMatchDevice(device, remote.specs) ? remote.specs : null;

  const weight = {
    grams: datasheet?.weightG || wikidata?.massG || classWeightG || 0,
    basis: datasheet?.weightG ? 'datasheet' : wikidata?.massG ? 'wikidata' : 'class',
  };

  const batteryWh = batteryWattHours(datasheet?.battery);
  const area = datasheet?.screen
    ? screenAreaCm2(datasheet.screen.inch, datasheet.screen.resolution)
    : null;

  const batteryGrams = batteryMassG(batteryWh);
  const displayGrams = displayMassG(area);

  const rows = [];
  if (weight.grams > 0) {
    rows.push({
      key: 'weight',
      label: weight.basis === 'class' ? 'Gewicht (typisch)' : 'Gewicht',
      value: `${formatNumber(weight.grams, 0)} g`,
      source: weight.basis,
    });
  }
  if (datasheet?.screen) {
    rows.push({ key: 'display', label: 'Display', value: formatScreen(datasheet.screen), source: 'datasheet' });
  }
  if (datasheet?.battery) {
    rows.push({
      key: 'battery',
      label: 'Akku',
      value: formatBattery(datasheet.battery, batteryWh),
      source: 'datasheet',
    });
  }
  if (datasheet?.soc) {
    rows.push({ key: 'soc', label: 'Prozessor', value: datasheet.soc, source: 'datasheet' });
  }
  const dimensions = formatDimensions(wikidata);
  if (dimensions) {
    rows.push({ key: 'dimensions', label: 'Abmessungen', value: dimensions, source: 'wikidata' });
  }
  const releaseYear = datasheet?.releaseYear || wikidata?.releaseYear;
  if (releaseYear) {
    rows.push({
      key: 'release',
      label: 'Erschienen',
      value: String(releaseYear),
      source: datasheet?.releaseYear ? 'datasheet' : 'wikidata',
    });
  }
  const manufacturer = wikidata?.manufacturer || '';
  if (manufacturer) {
    rows.push({ key: 'manufacturer', label: 'Hersteller', value: manufacturer, source: 'wikidata' });
  }

  const sources = [];
  if (datasheet?.source) {
    sources.push({
      key: 'datasheet',
      label: datasheet.name,
      note:
        datasheet.source === 'wikipedia'
          ? 'Wikipedia-Infobox (CC BY-SA 4.0)'
          : 'Herstellerdatenblatt',
      url: datasheet.url || '',
    });
  }
  if (wikidata?.wikidataUrl) {
    sources.push({
      key: 'wikidata',
      label: `Wikidata ${wikidata.qid}`,
      note: 'Wikidata (CC0)',
      url: wikidata.wikidataUrl,
    });
  }

  return {
    deviceLabel: datasheet?.name || wikidata?.label || '',
    weightG: weight.grams,
    weightBasis: weight.basis,
    batteryWh,
    screenInch: datasheet?.screen?.inch || null,
    areaCm2: area,
    rows,
    sources,
    /* Bauteile, die aus Datenblattwerten berechnet wurden. */
    components: {
      battery: batteryGrams
        ? { grams: batteryGrams, tolerance: BATTERY_TOLERANCE, wh: batteryWh }
        : null,
      display: displayGrams
        ? { grams: displayGrams, tolerance: DISPLAY_TOLERANCE, areaCm2: area }
        : null,
    },
    hasDeviceData: Boolean(datasheet || wikidata),
    hasDatasheet: Boolean(datasheet),
  };
}
