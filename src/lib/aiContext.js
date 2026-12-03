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
    model: specs?.deviceLabel || '',
    derivedFrom: profile.derivedFrom,
    quality: profile.qualityLabel,
    qualityHint: profile.qualityHint,
    basis: profile.basis,
    caveat: profile.caveat,
    weightG: profile.weightG,
    weightIsExact: profile.weightIsExact,
    componentsUsed: profile.componentsUsed,
    /* Kennzahlen des Ergebnis-Screens, damit Fragen wie „Wie viel
       Elektronik steckt drin?“ nicht aus einzelnen Zeilen geraten
       werden müssen. */
    metalsShare: profile.metalsShare,
    electronicsShare: profile.electronicsShare,
    /* Rohstoffliste des Screens „Zusammensetzung“. */
    contains: [...profile.contains],
    /* Jede Zeile der Materialtabelle mit allem, was dort steht: Anteil,
       Streuung, Masse, Beispiele, Herkunft und enthaltene Rohstoffe.
       Ohne diese Felder kennt die KI zwar den Gruppennamen, aber nicht
       die Angaben, die direkt daneben auf dem Screen stehen. */
    parts: profile.parts.map((part) => ({
      key: part.key,
      label: part.label,
      examples: part.examples,
      share: part.share,
      grams: part.grams,
      tolerance: part.tolerance,
      basis: part.basis,
      recyclable: part.recyclable,
      hazardous: part.hazardous,
      contains: [...(part.contains || [])],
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
    sources: [
      ...profile.sources.map((source) => ({ label: source.label, url: source.url })),
      ...(Array.isArray(specs?.sources)
        ? specs.sources.filter((source) => source.url).map((source) => ({ label: source.label, url: source.url }))
        : []),
    ].filter(
      (source, index, list) => list.findIndex((entry) => entry.url === source.url && entry.label === source.label) === index
    ),
  };
}
