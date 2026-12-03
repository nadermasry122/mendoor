/*
 * Zentrale Konfiguration der mendooR-Marketingseite.
 *
 * WICHTIG vor dem Livegang:
 *   1. baseUrl auf die tatsächliche Domain der Website setzen.
 *   2. appUrl auf die tatsächliche URL der mendooR-App setzen.
 *   3. Betreiber- und Kontaktdaten für Impressum/Datenschutz eintragen.
 *
 * Die Werte werden beim Build in HTML, sitemap.xml, robots.txt und
 * security.txt eingesetzt. Es werden keine Secrets benötigt.
 */
export const site = {
  name: 'mendooR',
  legalName: 'mendooR – Bachelorprojekt',
  claim: 'Aus alt mach neu. Ohne Recherche-Marathon.',
  description:
    'mendooR erkennt Elektrogeräte am Typenschild und bündelt Reparaturanleitungen, Ersatzteilwissen und Reuse-Ideen in einer browserbasierten App.',

  // TODO: Nach dem Deployment auf die endgültige Domain ändern.
  baseUrl: 'https://mendoor-web.kimanhhang122.workers.dev',

  // Im Test-Branch zeigt die Seite auf den Test-Worker (mendoor-testing).
  // Vor dem Livegang auf die endgültige App-URL (Prod: mendoor1) umstellen.
  appUrl: 'https://mendoor-testing.kimanhhang122.workers.dev/',

  // TODO: Echte Kontaktadresse eintragen (wird auch in security.txt genutzt).
  email: 'kontakt@example.com',

  // TODO: Vollständige Betreiberangaben für das Impressum eintragen.
  operator: {
    name: '[Vorname Nachname]',
    street: '[Straße und Hausnummer]',
    city: '[PLZ und Ort]',
    country: 'Deutschland'
  },

  // Datum der letzten inhaltlichen Prüfung (ISO 8601).
  lastReviewed: '2026-11-20',

  themeColor: '#14A05F',
  backgroundColor: '#F4F6F1'
};

export const isPlaceholder = (value) =>
  typeof value === 'string' && /\[.+\]|example\.com/.test(value);

export const placeholderFields = () => {
  const fields = [];
  if (isPlaceholder(site.email)) fields.push('email');
  for (const [key, value] of Object.entries(site.operator)) {
    if (isPlaceholder(value)) fields.push(`operator.${key}`);
  }
  if (site.baseUrl.includes('workers.dev')) fields.push('baseUrl (workers.dev-Testdomain)');
  return fields;
};
