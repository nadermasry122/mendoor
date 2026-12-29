/* ══════════════════════════════════════════════════════════════
   URL-Routing (ADR C11) — sprechende, hierarchische Pfade
   ──────────────────────────────────────────────────────────────
   Statt opaker Hash-Routen (`#/guide/442528`) hat jeder Screen einen
   echten Pfad, der sich merken, kopieren und teilen lässt:

     /                                              Start
     /scanner                                       Scan
     /device/iphone-14-pro                          Ergebnis
     /device/iphone-14-pro/repairguides             Anleitungsliste
     /device/iphone-14-pro/repairguides/442528/display-tauschen
     /device/iphone-14-pro/disposal                 Entsorgung
     /device/iphone-14-pro/details                  Gerätedetails (Daten + Materialien)
     /device/iphone-14-pro/materialien              Gerätedetails, Sprung zu den Materialien
     /inspiration/dashcam                           Reuse-Idee
     /hilfe                                         Hilfe & FAQ

   Zwei Regeln machen das stabil:
   1. Autoritativ ist immer die ID (Geräte-Slug bzw. iFixit-Guide-ID).
      Der Text-Slug dahinter ist kosmetisch und wird beim Laden gegen
      den echten Titel geprüft und ggf. per replaceState korrigiert.
   2. Der Slug ist verlustbehaftet (Umlaute, Ziffern-Groß-/Kleinschreibung).
      Innerhalb der App wird der exakte Gerätename deshalb im
      history.state mitgeführt; der Slug dient nur als Einstieg für
      geteilte Links.
   ══════════════════════════════════════════════════════════════ */

const MAX_SLUG = 80;

/* Wörter mit fester Schreibweise (Marken und Modellfamilien). */
const WORD_CASE = {
  iphone: 'iPhone',
  ipad: 'iPad',
  ipod: 'iPod',
  imac: 'iMac',
  macbook: 'MacBook',
  macmini: 'Mac mini',
  airpods: 'AirPods',
  mac: 'Mac',
  apple: 'Apple',
  watch: 'Watch',
  galaxy: 'Galaxy',
  pixel: 'Pixel',
  nexus: 'Nexus',
  oneplus: 'OnePlus',
  fairphone: 'Fairphone',
  thinkpad: 'ThinkPad',
  ideapad: 'IdeaPad',
  yoga: 'Yoga',
  legion: 'Legion',
  elitebook: 'EliteBook',
  probook: 'ProBook',
  chromebook: 'Chromebook',
  latitude: 'Latitude',
  inspiron: 'Inspiron',
  vostro: 'Vostro',
  precision: 'Precision',
  zenbook: 'ZenBook',
  vivobook: 'VivoBook',
  aspire: 'Aspire',
  nitro: 'Nitro',
  predator: 'Predator',
  swift: 'Swift',
  vaio: 'VAIO',
  satellite: 'Satellite',
  portege: 'Portege',
  playstation: 'PlayStation',
  xbox: 'Xbox',
  nintendo: 'Nintendo',
  surface: 'Surface',
  xperia: 'Xperia',
  redmi: 'Redmi',
  poco: 'POCO',
  dyson: 'Dyson',
  delonghi: 'DeLonghi',
  kitchenaid: 'KitchenAid',
  moccamaster: 'Moccamaster',
  aeg: 'AEG',
  jbl: 'JBL',
  hp: 'HP',
  lg: 'LG',
  msi: 'MSI',
  asus: 'ASUS',
  gtx: 'GTX',
  rtx: 'RTX',
  xps: 'XPS',
  ssd: 'SSD',
  hdd: 'HDD',
  usb: 'USB',
  hdmi: 'HDMI',
  oled: 'OLED',
  lcd: 'LCD',
  led: 'LED',
  tv: 'TV',
  pc: 'PC',
};

/* Text → URL-Segment: „iPhone 14 Pro“ → „iphone-14-pro“. */
export function slugify(value) {
  const slug = String(value ?? '')
    .trim()
    .toLowerCase()
    .replace(/ä/g, 'ae')
    .replace(/ö/g, 'oe')
    .replace(/ü/g, 'ue')
    .replace(/ß/g, 'ss')
    .replace(/['’`´]/g, '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

  return slug.slice(0, MAX_SLUG).replace(/-+$/, '');
}

/* URL-Segment → lesbarer Gerätename: „iphone-14-pro“ → „iPhone 14 Pro“. */
export function prettyDeviceName(slug) {
  return String(slug ?? '')
    .split(/[/-]+/)
    .filter(Boolean)
    .map((word) => {
      const key = word.toLowerCase();
      if (WORD_CASE[key]) return WORD_CASE[key];
      /* Modellcodes (t14, wh-1000xm4, a11) werden großgeschrieben. */
      if (/\d/.test(word)) return word.toUpperCase();
      return key.charAt(0).toUpperCase() + key.slice(1);
    })
    .join(' ');
}

/*
 * Guide-Slug: Das iFixit-Gerätepräfix wird abgeschnitten, damit der Pfad
 * kurz bleibt — „Dell Latitude 5420 Akku austauschen“ →
 * „dell-latitude-5420/repairguides/111/akku-austauschen“.
 */
export function guideSlugFromTitle(title, device = '') {
  const full = slugify(title);
  const deviceSlug = slugify(device);
  if (deviceSlug && full.startsWith(`${deviceSlug}-`)) {
    return full.slice(deviceSlug.length + 1);
  }
  return full;
}

/* Screen + Parameter → Pfad (ohne Query-String). */
export function pathFor(screen, params = {}) {
  const deviceSlug = params.deviceSlug || slugify(params.device || '');

  switch (screen) {
    case 'scanner':
      return '/scanner';
    case 'result':
      return deviceSlug ? `/device/${deviceSlug}` : '/';
    case 'guides':
      return `/device/${deviceSlug}/repairguides`;
    case 'guideDetail':
      return `/device/${deviceSlug}/repairguides/${encodeURIComponent(params.guideId ?? '')}${
        params.guideSlug ? `/${params.guideSlug}` : ''
      }`;
    case 'disposal':
      return `/device/${deviceSlug}/disposal`;
    case 'details':
      return `/device/${deviceSlug}/details`;
    case 'materials':
      return `/device/${deviceSlug}/materialien`;
    case 'inspirationDetail':
      return `/inspiration/${encodeURIComponent(params.inspirationId ?? '')}`;
    case 'help':
      return '/hilfe';
    case 'home':
    default:
      return '/';
  }
}

/* Pfad → Screen + Parameter. Unbekannte Pfade fallen auf den Start zurück. */
export function parsePath(pathname = '/') {
  const segments = String(pathname).split('/').filter(Boolean);
  let decoded;
  try {
    decoded = segments.map((segment) => decodeURIComponent(segment));
  } catch {
    /* Kaputte Kodierung (z. B. halb abgeschnittener Link) → Startseite. */
    return { screen: 'home', params: {} };
  }

  const [first, second, third, fourth, ...rest] = decoded;
  if (!first) return { screen: 'home', params: {} };

  if (first === 'scanner' && !second) return { screen: 'scanner', params: {} };
  if (first === 'hilfe' && !second) return { screen: 'help', params: {} };

  if (first === 'inspiration' && second) {
    return { screen: 'inspirationDetail', params: { inspirationId: second } };
  }

  if (first === 'device' && second) {
    const deviceSlug = second;
    if (!third) return { screen: 'result', params: { deviceSlug } };
    if (third === 'repairguides' && !fourth) return { screen: 'guides', params: { deviceSlug } };
    if (third === 'repairguides' && fourth) {
      const guideSlug = rest.join('/');
      return {
        screen: 'guideDetail',
        params: guideSlug
          ? { deviceSlug, guideId: fourth, guideSlug }
          : { deviceSlug, guideId: fourth },
      };
    }
    if (third === 'disposal' && !fourth) return { screen: 'disposal', params: { deviceSlug } };
    if (third === 'details' && !fourth) return { screen: 'details', params: { deviceSlug } };
    if (third === 'materialien' && !fourth) return { screen: 'materials', params: { deviceSlug } };
  }

  return { screen: 'home', params: {} };
}

/*
 * Alte Hash-Links weiter bedienen (Rückwärtskompatibilität): bereits
 * geteilte URLs wie `/#/guide/111` werden auf den neuen Pfad umgeschrieben.
 */
export function parseLegacyHash(hash) {
  const raw = String(hash ?? '').replace(/^#\/?/, '');
  if (!raw) return null;

  const [route, ...rest] = raw.split('/');
  const id = rest.join('/');

  switch (route) {
    case 'scanner':
      return { screen: 'scanner', params: {} };
    case 'result':
      return { screen: 'result', params: {} };
    case 'guides':
      return { screen: 'guides', params: {} };
    case 'guide':
      return id
        ? { screen: 'guideDetail', params: { guideId: decodeURIComponent(id) } }
        : { screen: 'guides', params: {} };
    case 'inspiration':
      return id
        ? { screen: 'inspirationDetail', params: { inspirationId: decodeURIComponent(id) } }
        : { screen: 'home', params: {} };
    case 'disposal':
      return { screen: 'disposal', params: {} };
    default:
      return null;
  }
}
