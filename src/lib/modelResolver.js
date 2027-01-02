/* ══════════════════════════════════════════════════════════════
   Modell-Resolving: Herstellercode → kanonischer Gerätename
   ──────────────────────────────────────────────────────────────
   Reine, React-freie Logik. Die dynamische Auflösung über iFixit
   `/suggest` passiert im IfixitService; hier liegen nur:
     · Erkennung, ob eine Eingabe wie ein Modellcode aussieht,
     · kleine Familienregeln für Codes, die iFixit nicht kennt,
     · Ableitung eines kanonischen Titels aus iFixit-Vorschlägen.
   ══════════════════════════════════════════════════════════════ */

/*
 * Familienregeln decken Modellnummern-Präfixe ab, die iFixit nicht
 * als Suchbegriff indexiert. Bewusst wenige, verifizierte Familien –
 * keine endlose Einzelmodell-Liste. Neue Familien hier ergänzen.
 */
const MODEL_FAMILIES = [
  {
    pattern: /\bCUH[-\s]?ZCT[12][A-Z0-9]*\b/i,
    canonical: 'DualShock 4',
    label: 'DualShock 4 (PS4-Controller)',
  },
  {
    pattern: /\bCFI[-\s]?ZCT[12][A-Z0-9]*\b/i,
    canonical: 'DualSense',
    label: 'DualSense (PS5-Controller)',
  },
];

function cleanValue(value) {
  return String(value || '').trim().replace(/\s+/g, ' ');
}

/*
 * Prüft, ob eine Eingabe eher wie eine kompakte Modellnummer aussieht.
 * Ein einzelnes Token mit Buchstaben UND Ziffern zählt ebenso wie zwei
 * großgeschriebene Code-Token („CUH ZCT1E“). Menschenlesbare Namen wie
 * „Dell Latitude 5420“ oder „Volvo XC70“ lösen dies nicht aus.
 */
export function looksLikeModelCode(value) {
  const clean = cleanValue(value);
  if (!clean || clean.length < 3 || clean.length > 40) return false;
  if (!/[A-Za-z]/.test(clean) || !/\d/.test(clean)) return false;

  if (/\s/.test(clean)) {
    const tokens = clean.split(' ');
    if (tokens.length > 2) return false;
    return tokens.every((token) => /^[A-Z0-9][A-Z0-9\-\/._:]*$/.test(token));
  }

  return /^[A-Za-z0-9][A-Za-z0-9\-\/._:+]*$/.test(clean);
}

/* Lokale Familienauflösung für Codes, die iFixit nicht indexiert. */
export function resolveModelFamily(value) {
  const clean = cleanValue(value);
  if (!clean) return null;
  for (const family of MODEL_FAMILIES) {
    if (family.pattern.test(clean)) {
      return {
        canonical: family.canonical,
        label: family.label,
        source: 'family',
      };
    }
  }
  return null;
}

/*
 * Leitet aus einem iFixit-Suggest-Treffer einen kanonischen Gerätenamen
 * ab. Bevorzugt den generischen Wiki-Titel (z. B. „DualShock 4“) vor
 * dem variantenspezifischen display_title („DualShock 4 CUH-ZCT1“).
 * Reine Code-Titel taugen nicht als kanonischer Name.
 */
export function canonicalFromSuggestion(result) {
  if (!result || typeof result !== 'object') return null;

  const title = cleanValue(String(result.title || '').replace(/_/g, ' '));
  const display = cleanValue(
    String(result.display_title || result.model || result.name || '').replace(/_/g, ' ')
  );

  for (const candidate of [title, display]) {
    if (candidate.length < 3) continue;
    if (/^[A-Z0-9][A-Z0-9\-\s\/._:]*$/.test(candidate) && /[A-Za-z]/.test(candidate) && /\d/.test(candidate)) {
      continue;
    }
    return candidate;
  }
  return null;
}
