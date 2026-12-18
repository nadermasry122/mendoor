/* ══════════════════════════════════════════════════════════════
   Datenblattwerte je Modell (ADR D10, Stufe 2)

   Wikidata liefert Masse und Abmessungen, aber keine Akkukapazität
   und keine Displaydiagonale. Genau diese zwei Werte braucht die
   Bauteil-Rechnung (Akku- und Displaymasse). Deshalb steht hier eine
   kleine, überprüfte Tabelle — bewusst nur Modelle, deren Datenblatt
   nachlesbar ist.

   Regeln:
     · `source: 'wikipedia'` → Werte aus der Infobox des verlinkten
       Artikels (CC BY-SA 4.0), dort mit Belegen versehen.
     · `source: 'datasheet'` → Herstellerangabe; Link führt zur
       Produktseite.
     · Kein Eintrag = keine Bauteil-Rechnung. Die App fällt dann auf
       die Studiennewerte der Geräteklasse zurück und sagt das auch.
   ══════════════════════════════════════════════════════════════ */

/*
 * `match` wird gegen den Gerätenamen geprüft (erster Treffer gewinnt,
 * Reihenfolge von speziell nach allgemein).
 *
 * `screen`: Diagonale in Zoll + Auflösung. Aus beidem wird die Fläche
 * berechnet — die Diagonale allein reicht nicht, weil 19.5:9 und 16:9
 * bei gleicher Diagonale unterschiedlich groß sind.
 */
export const DEVICE_DATASHEETS = [
  {
    match: /iphone\s?14\s?pro\s?max/i,
    name: 'iPhone 14 Pro Max',
    weightG: 240,
    screen: { inch: 6.7, resolution: [2796, 1290] },
    battery: { mah: 4323, wh: 16.68 },
    soc: 'Apple A16 Bionic',
    releaseYear: 2022,
    source: 'wikipedia',
    url: 'https://en.wikipedia.org/wiki/IPhone_14_Pro',
  },
  {
    match: /iphone\s?14\s?pro/i,
    name: 'iPhone 14 Pro',
    weightG: 206,
    screen: { inch: 6.1, resolution: [2556, 1179] },
    battery: { mah: 3200, wh: 12.38 },
    soc: 'Apple A16 Bionic',
    releaseYear: 2022,
    source: 'wikipedia',
    url: 'https://en.wikipedia.org/wiki/IPhone_14_Pro',
  },
  {
    match: /iphone\s?13\b/i,
    name: 'iPhone 13',
    weightG: 174,
    screen: { inch: 6.1, resolution: [2532, 1170] },
    battery: { mah: 3227 },
    soc: 'Apple A15 Bionic',
    releaseYear: 2021,
    source: 'wikipedia',
    url: 'https://en.wikipedia.org/wiki/IPhone_13',
  },
  {
    match: /galaxy\s?s21\s?(ultra|\+|plus)?/i,
    name: 'Samsung Galaxy S21',
    weightG: 169,
    screen: { inch: 6.2, resolution: [2400, 1080] },
    battery: { mah: 4000 },
    soc: 'Exynos 2100 / Snapdragon 888',
    releaseYear: 2021,
    source: 'wikipedia',
    url: 'https://en.wikipedia.org/wiki/Samsung_Galaxy_S21',
  },
  {
    match: /galaxy\s?s23\s?(ultra|\+|plus)?/i,
    name: 'Samsung Galaxy S23',
    weightG: 168,
    screen: { inch: 6.1, resolution: [2340, 1080] },
    battery: { mah: 3900 },
    soc: 'Snapdragon 8 Gen 2 for Galaxy',
    releaseYear: 2023,
    source: 'wikipedia',
    url: 'https://en.wikipedia.org/wiki/Samsung_Galaxy_S23',
  },
  {
    match: /pixel\s?7\s?pro/i,
    name: 'Google Pixel 7 Pro',
    weightG: 212,
    screen: { inch: 6.7, resolution: [3120, 1440] },
    battery: { mah: 5000 },
    soc: 'Google Tensor G2',
    releaseYear: 2022,
    source: 'wikipedia',
    url: 'https://en.wikipedia.org/wiki/Pixel_7',
  },
  {
    match: /pixel\s?7\b/i,
    name: 'Google Pixel 7',
    weightG: 197,
    screen: { inch: 6.3, resolution: [2400, 1080] },
    battery: { mah: 4355 },
    soc: 'Google Tensor G2',
    releaseYear: 2022,
    source: 'wikipedia',
    url: 'https://en.wikipedia.org/wiki/Pixel_7',
  },
  {
    match: /fairphone\s?5\b/i,
    name: 'Fairphone 5',
    weightG: 212,
    screen: { inch: 6.46, resolution: [1224, 2700] },
    battery: { mah: 4200 },
    soc: 'Qualcomm QCM6490',
    releaseYear: 2023,
    source: 'wikipedia',
    url: 'https://en.wikipedia.org/wiki/Fairphone_5',
  },
  {
    match: /macbook\s?air\s?(m2|2022)/i,
    name: 'MacBook Air (M2, 2022)',
    weightG: 1240,
    screen: { inch: 13.6, resolution: [2560, 1664] },
    battery: { wh: 52.6 },
    soc: 'Apple M2',
    releaseYear: 2022,
    source: 'datasheet',
    url: 'https://www.apple.com/macbook-air/',
  },
];

/* Erstes passendes Datenblatt zum Gerätenamen (oder null). */
export function findDatasheet(device) {
  const name = String(device || '');
  if (!name.trim()) return null;
  return DEVICE_DATASHEETS.find((entry) => entry.match.test(name)) || null;
}
