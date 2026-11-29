/* Laufzeit-Flags der App (nur aus der URL, kein State). */
export const DEBUG_MODE =
  typeof location !== 'undefined' && new URLSearchParams(location.search).get('debug') === '1';
