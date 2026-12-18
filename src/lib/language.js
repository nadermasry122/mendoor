/* ══════════════════════════════════════════════════════════════
   Browsersprache des Nutzers

   Der Reparaturassistent antwortet immer in der Sprache, die im
   Browser eingestellt ist — nicht in der Sprache der Frage und nicht
   pauschal auf Deutsch. Die Oberfläche selbst bleibt deutsch; nur die
   KI-Antwort folgt der Browsersprache.

   `navigator.languages` ist die Präferenzliste, `navigator.language`
   der erste Eintrag. Fehlt beides (sehr alte Browser, Server-Rendering),
   bleibt Deutsch als Fallback der App.
   ══════════════════════════════════════════════════════════════ */
export function browserLanguage() {
  if (typeof navigator === 'undefined') return 'de';

  const candidates = [
    ...(Array.isArray(navigator.languages) ? navigator.languages : []),
    navigator.language,
  ];

  for (const value of candidates) {
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return 'de';
}
