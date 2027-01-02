/* ══════════════════════════════════════════════════════════════
   Suchbegriffsbildung und Aufbereitung
   Herkunft: test/app.js (ADR D5), unverändert portiert.
   ══════════════════════════════════════════════════════════════ */

/* Ein internes Herstellercode-Token (6+ Zeichen, Buchstaben UND Ziffern). */
export function isModelCodeToken(token) {
  const hasLetter = /[A-Za-z]/.test(token);
  const hasDigit = /\d/.test(token);
  return token.length >= 6 && hasLetter && hasDigit;
}

/*
 * bestSearchTerm — baut EINEN guten ausgehenden Suchbegriff aus einem
 * Gerätenamen. Modellnummern und Trennzeichen-Zusätze werden entfernt,
 * menschenlesbare Produktnamen bleiben vollständig erhalten.
 *
 * Typische Eingaben:
 *   "iPhone 15 Pro Max – A2849"     → "iPhone 15 Pro Max"
 *   "Sony WH-1000XM5 – YY2954"      → "Sony WH-1000XM5"
 *   "MacBook Air 15\" (M2, 2023)"   → unverändert (alle Wörter)
 *   "Samsung Galaxy Watch6"          → unverändert (Watch6 ist Produktname)
 *   "iPhone 15 Pro Max A2849"        → "iPhone 15 Pro Max"
 */
export function bestSearchTerm(deviceName) {
  let clean = String(deviceName || '').trim().replace(/\s+/g, ' ');
  if (!clean) return '';

  /* Zusatz „Name – Code“ / „Name - Code“ / „Name — Code“ abtrennen,
     wenn der rechte Teil wie eine kompakte Modellnummer aussieht. */
  const separators = clean.split(/\s+[–—-]\s+/);
  if (separators.length > 1) {
    const tail = separators[separators.length - 1].trim();
    const tailTokens = tail.split(' ');
    const tailLooksLikeCode =
      tailTokens.length <= 2 &&
      tailTokens.every((t) => /^[A-Za-z0-9][A-Za-z0-9\-\/._]*$/.test(t)) &&
      (/^[A-Z]{3,20}$/.test(tail) || /[0-9]/.test(tail)) &&
      (/^[A-Z0-9\-\/.\s]+$/.test(tail) || tail.length <= 12);
    if (tailLooksLikeCode) {
      const head = separators.slice(0, -1).join(' - ').trim();
      if (head) clean = head;
    }
  }

  /* Angehängte, alleinstehende Modellnummer am Ende entfernen
     (z. B. „iPhone 15 Pro Max A2849“ oder „Dyson V15 Detect SV22“).
     Nur wenn genügend menschenlesbare Wörter davor bleiben und der
     letzte Token kein gemischtes Produktwort wie „Watch6“ ist. */
  const tokens = clean.split(' ').filter(Boolean);
  if (tokens.length >= 3) {
    const last = tokens[tokens.length - 1];
    const isStandaloneCode =
      last.length >= 4 &&
      /^[A-Z0-9][A-Z0-9\-\/._]*$/.test(last) &&
      /[A-Z]/.test(last) &&
      /[0-9]/.test(last);
    if (isStandaloneCode) tokens.pop();
  }

  return tokens.join(' ');
}

/*
 * buildQueryCascade — Kaskade von spezifisch zu breit für die iFixit-Suche.
 */
export function buildQueryCascade(device) {
  const clean = device.trim().replace(/\s+/g, ' ');
  const tokens = clean.split(' ').filter(Boolean);
  const cascade = [clean];

  if (tokens.length > 2) cascade.push(tokens.slice(0, 2).join(' '));
  if (tokens.length > 1) cascade.push(tokens[0]);

  tokens.forEach((t) => {
    if (/^[A-Z]{1,4}\d{2,6}[A-Z]{0,4}$/i.test(t) && !cascade.includes(t)) cascade.push(t);
  });

  return [...new Set(cascade)];
}

/*
 * Normalisierung für den Exakt-Abgleich (nur Darstellung/Trennzeichen,
 * keine Fuzzy-Logik): Groß-/Kleinschreibung, Akzente, gängige Trennzeichen
 * und mehrfache Leerzeichen werden vereinheitlicht.
 */
export function normalizeSearchTerm(value) {
  if (typeof value !== 'string') return '';
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .replace(/\s+/g, ' ');
}

/*
 * Exakter Treffer: Der Suchbegriff muss vollständig mit einer
 * Modellbezeichnung des Ergebnisses übereinstimmen. iFixit liefert bei
 * Anleitungen den Gerätenamen in `category` (das `subject` ist dort das
 * Bauteil, z. B. „Battery“); bei Geräte-/Wiki-Treffern steht er in
 * `display_title` bzw. `title`. Varianten wie XC70/XC90 oder Pro/Pro Max
 * bleiben dadurch getrennt.
 */
export function matchesExactSearchTerm(searchTerm, result) {
  const target = normalizeSearchTerm(searchTerm);
  if (!target || !result || typeof result !== 'object') return false;

  return ['category', 'model', 'subject', 'display_title', 'title'].some(
    (field) => normalizeSearchTerm(result[field]) === target
  );
}

/* Trefferart für die Anleitungssuche: exact | related | none. */
export function classifyGuideMatches(searchTerm, results) {
  if (!Array.isArray(results) || results.length === 0) return 'none';
  return results.some((result) => matchesExactSearchTerm(searchTerm, result))
    ? 'exact'
    : 'related';
}

/*
 * Live-Vorschläge der manuellen Eingabe einordnen: exact | related | none.
 * Die Vorschläge sind reine Modellnamen (Strings) oder Objekte mit Titel.
 * Bei exaktem Treffer werden keine verwandten Modelle angezeigt; sonst
 * bleiben die ähnlichen Modelle als antippbare Orientierung erhalten.
 */
export function classifyModelSuggestions(searchTerm, suggestions) {
  const target = normalizeSearchTerm(searchTerm);
  if (!target) return { match: 'none', suggestions: [] };

  const unique = [];
  const seen = new Set();
  for (const item of Array.isArray(suggestions) ? suggestions : []) {
    const raw =
      typeof item === 'string'
        ? item
        : item && typeof item === 'object'
          ? item.display_title || item.title || item.model || item.name || ''
          : '';
    const name = String(raw).replace(/\s+/g, ' ').trim();
    const key = normalizeSearchTerm(name);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    unique.push(name);
  }

  const exact = unique.some((name) => normalizeSearchTerm(name) === target);
  if (exact) return { match: 'exact', suggestions: [] };

  const related = unique.filter((name) => normalizeSearchTerm(name) !== target).slice(0, 6);
  return related.length > 0
    ? { match: 'related', suggestions: related }
    : { match: 'none', suggestions: [] };
}

/* iFixit-Schwierigkeit (string oder {name}) → deutsches Label + CSS-Stufe. */
export function mapDifficulty(diff) {
  if (!diff) return null;
  const raw = typeof diff === 'object' ? diff.name || '' : diff;
  if (!raw) return null;
  const d = raw.toLowerCase();
  if (d.includes('very') || d.includes('hard') || d.includes('difficult')) return { label: 'Sehr schwierig', level: 'hard' };
  if (d.includes('moderate') || d.includes('medium')) return { label: 'Mittel', level: 'medium' };
  if (d.includes('easy')) return { label: 'Einfach', level: 'easy' };
  return { label: raw, level: 'medium' };
}

const TYPE_MAP = {
  replacement: 'Austausch',
  installation: 'Einbau',
  repair: 'Reparatur',
  disassembly: 'Zerlegung',
  teardown: 'Teardown',
  technique: 'Technik',
};

export function translateType(t) {
  if (!t) return null;
  return TYPE_MAP[t.toLowerCase()] || t;
}
