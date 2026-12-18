/*
 * Entsorgungs- und Wiederverkaufs-Helfer.
 *
 * Die Karten-URL öffnet auf Mobilgeräten die Standard-Karten-App:
 *   · iOS     → Apple Maps
 *   · Android → Standard-Maps-App über das geo:-Schema
 *   · Desktop → Google Maps im Browser
 *
 * Die Funktion ist bewusst synchron: window.open() bleibt so an die
 * Nutzerinteraktion gebunden und wird nicht vom Popup-Blocker geschluckt.
 * Eine Standortfreigabe übernimmt die jeweilige Karten-App.
 */

const RECYCLING_QUERY = 'Recyclinghof in der Nähe';
const SHORT_QUERY = 'Recyclinghof';

export function buildRecyclingMapUrl(userAgent = '') {
  const ua = String(userAgent || '');
  const isIOS = /iPad|iPhone|iPod/i.test(ua);
  const isAndroid = /Android/i.test(ua);

  if (isIOS) {
    return `https://maps.apple.com/?q=${encodeURIComponent(SHORT_QUERY)}`;
  }
  if (isAndroid) {
    return `geo:0,0?q=${encodeURIComponent(SHORT_QUERY)}`;
  }
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(RECYCLING_QUERY)}`;
}

export function recyclingMapUrl() {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  return buildRecyclingMapUrl(ua);
}

export function resaleSearchUrls(device) {
  const query = encodeURIComponent(String(device || '').trim());
  return {
    kleinanzeigen: `https://www.kleinanzeigen.de/s-suchanfrage.html?keywords=${query}`,
    ebay: `https://www.ebay.de/sch/i.html?_nkw=${query}&LH_Sold=1&LH_Complete=1`,
  };
}
