/* ══════════════════════════════════════════════════════════════
   Gerätefakten für den Reparaturassistenten (Client-Seite)

   Der Assistent soll Fragen beantworten können, deren Antwort die App
   längst anzeigt — z. B. „Wie viel Gold steckt in dem Gerät?“ auf dem
   Zusammensetzungs-Screen. Deshalb gehen die angezeigten Werte als
   kompakter Datensatz mit jeder Frage an `/api/ai`; dort werden sie
   als zitierfähige „App-Daten“ in den Prompt gehoben
   (siehe `functions/facts.js`).

   Übertragen werden Rohwerte, keine formatierten Strings: Wortlaut und
   Rundung entstehen an einer Stelle im Worker.
   ══════════════════════════════════════════════════════════════ */
import { resolveMaterialProfile } from './materials.js';

export function buildDeviceFacts(device, specs = null) {
  const profile = resolveMaterialProfile(device, specs);
  if (!profile) return null;

  return {
    className: profile.label,
    quality: profile.qualityLabel,
    basis: profile.basis,
    caveat: profile.caveat,
    weightG: profile.weightG,
    weightIsExact: profile.weightIsExact,
    parts: profile.parts.map((part) => ({
      label: part.label,
      share: part.share,
      grams: part.grams,
      tolerance: part.tolerance,
      hazardous: part.hazardous,
    })),
    elements: profile.elements.map((element) => ({
      label: element.label,
      symbol: element.symbol,
      mg: element.mg,
    })),
    elementNote: profile.elementNote,
    /* Zeilen des Screens „Einzelheiten“ (Datenblatt + Wikidata), damit
       auch Fragen zu Display, Akku oder Abmessungen beantwortbar sind. */
    specs: Array.isArray(specs?.rows)
      ? specs.rows.map((row) => ({ label: row.label, value: row.value, source: row.source }))
      : [],
    sources: profile.sources.map((source) => ({ label: source.label, url: source.url })),
  };
}
