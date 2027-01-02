import { test as base, expect } from '@playwright/test';

/*
 * Gemeinsame E2E-Fixtures.
 *
 * Jede Testseite erhält `page.mock` — ein steuerbares Abbild der externen
 * Dienste. Damit lassen sich Erfolgs-, Leer- und Fehlerpfade erzwingen,
 * ohne echte APIs oder Schlüssel zu verwenden.
 */

const PIXEL = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64'
);

export const DEVICE = 'Dell Latitude 5420';

/* ── Fixture-Daten ─────────────────────────────────────────── */

export const VISION_TEXT = 'Dell Latitude 5420\nService Tag: ABC1234\n19V 3.34A';

export function visionPayload() {
  return {
    text: VISION_TEXT,
    words: [
      { text: 'Dell', confidence: 96 },
      { text: 'Latitude', confidence: 94 },
      { text: '5420', confidence: 92 },
      { text: '19V', confidence: 88 },
    ],
    provider: 'mock-vision',
  };
}

/* iFixit liefert bei Anleitungen den Gerätenamen in `category` und das
   Bauteil in `subject` — die Fixtures bilden diese echte Form ab. */
export function guideSearchResults() {
  return {
    results: [
      {
        dataType: 'guide',
        guideid: 111,
        title: 'Dell Latitude 5420 Akku austauschen',
        subject: 'Akku',
        category: 'Dell Latitude 5420',
        difficulty: 'Moderate',
        type: 'replacement',
        image: { standard: 'https://img.example/guide1.jpg' },
      },
      {
        dataType: 'guide',
        guideid: 112,
        title: 'Dell Latitude 5420 Tastatur austauschen',
        subject: 'Tastatur',
        category: 'Dell Latitude 5420',
        difficulty: 'Easy',
        type: 'replacement',
        image: { standard: 'https://img.example/guide2.jpg' },
      },
    ],
  };
}

export function codeGuideSearchResults(category) {
  return {
    results: [
      {
        dataType: 'guide',
        guideid: 311,
        title: `${category} Battery Replacement`,
        subject: 'Battery',
        category,
        difficulty: 'Moderate',
        type: 'replacement',
        image: { standard: 'https://img.example/guide-code.jpg' },
      },
    ],
  };
}

export function relatedGuideSearchResults() {
  return {
    results: [
      {
        dataType: 'guide',
        guideid: 211,
        title: 'Volvo XC90 Akku austauschen',
        subject: 'Akku',
        category: 'Volvo XC90',
        difficulty: 'Moderate',
        type: 'replacement',
        image: { standard: 'https://img.example/guide3.jpg' },
      },
      {
        dataType: 'guide',
        guideid: 212,
        title: 'Volvo XC90 Bremsbeläge austauschen',
        subject: 'Bremsbeläge',
        category: 'Volvo XC90',
        difficulty: 'Easy',
        type: 'replacement',
        image: { standard: 'https://img.example/guide4.jpg' },
      },
    ],
  };
}

/* Live-Vorschläge des /suggest-Endpunkts (Gerätebezeichnungen). */
export function suggestPayload(query) {
  const clean = String(query || '').trim();
  const lower = clean.toLowerCase();
  if (lower.includes('cuh')) {
    return {
      query: clean,
      results: [
        {
          dataType: 'wiki',
          wikiid: 950,
          namespace: 'CATEGORY',
          langid: 'de',
          title: 'DualShock_4',
          display_title: 'DualShock 4 CUH-ZCT1',
        },
      ],
    };
  }
  if (lower.includes('cfi')) return { query: clean, results: [] };
  let names = [];
  if (lower.includes('volvo')) names = ['Volvo XC90 2018', '2002 - 2014 Volvo XC90'];
  else if (lower.includes('iphone')) names = ['iPhone 14 Pro', 'iPhone 14 Pro Max'];
  else if (lower.includes('dell') || lower.includes('latitude')) {
    names = ['Dell Latitude 5420', 'Dell Latitude 14 5420 Rugged'];
  }
  return {
    query: clean,
    results: names.map((name, index) => ({
      dataType: 'wiki',
      wikiid: 900 + index,
      namespace: 'CATEGORY',
      langid: 'de',
      title: name.replace(/\s+/g, '_'),
      display_title: name,
    })),
  };
}

export function guideDetailPayload() {
  return {
    guideid: 111,
    title: 'Dell Latitude 5420 Akku austauschen',
    summary: 'Akku in wenigen Schritten tauschen.',
    introduction_raw: 'Eine kurze Anleitung zum Austausch des Akkus.',
    conclusion_raw: 'Baue das Gerät in umgekehrter Reihenfolge zusammen.',
    difficulty: 'Moderate',
    time_required: '20 Minuten',
    category: 'Laptop',
    url: 'https://www.ifixit.com/Guide/111',
    image: { standard: 'https://img.example/guide1.jpg' },
    tools: [{ text: 'Kreuzschlitz PH0' }],
    steps: [
      {
        title: 'Schrauben lösen',
        lines: [{ text_raw: 'Löse die acht Schrauben an der Unterseite.' }],
        media: { type: 'image', data: [{ standard: 'https://img.example/step1.jpg' }] },
      },
      {
        title: 'Akku abstecken',
        lines: [{ text_raw: 'Ziehe den Akkustecker senkrecht nach oben ab.' }],
        media: { type: 'image', data: [{ standard: 'https://img.example/step2.jpg' }] },
      },
    ],
  };
}

export function specsPayload(device = DEVICE) {
  /* Fixture bleibt plausibel: Smartphone-Maße für Smartphones,
     Notebook-Maße für den Standardfall Dell Latitude 5420. */
  const phone = /iphone|galaxy|pixel|fairphone/i.test(device);
  const description = phone
    ? 'smartphone by Apple'
    : /playstation|xbox|nintendo|switch|konsole/i.test(device)
      ? 'home video game console'
      : /tesla|auto|car|fahrzeug/i.test(device)
        ? 'electric car'
        : /thermomix|küchen|kuechen|kaffeemaschine|toaster|backofen/i.test(device)
          ? 'kitchen appliance'
          : /samsung\s+ue\d+|fernseher|bravia|monitor|\btv\b/i.test(device)
            ? 'television model'
            : /latitude|thinkpad|macbook|notebook|laptop/i.test(device)
              ? 'business laptop model'
              : '';
  return {
    query: device,
    found: true,
    score: 1,
    specs: {
      qid: phone ? 'Q113800722' : 'Q106659576',
      label: device,
      description,
      massG: phone ? 206 : 1520,
      heightMm: phone ? 148 : 323,
      widthMm: phone ? 72 : 220,
      thicknessMm: phone ? 7.9 : 20,
      releaseYear: phone ? 2022 : 2021,
      manufacturer: phone ? 'Apple' : 'Dell',
      wikidataUrl: phone
        ? 'https://www.wikidata.org/wiki/Q113800722'
        : 'https://www.wikidata.org/wiki/Q106659576',
    },
    candidates: [],
  };
}

/* Ohne Wikidata-Treffer: die App muss dann auf Datenblatt/Klasse zurückfallen. */
export function specsEmptyPayload(device = DEVICE) {
  return { query: device, found: false, specs: null, candidates: [] };
}

/* Statusampel des Workers (functions/health.js). */
export function healthPayload(overrides = {}) {
  const up = () => ({ status: 'up', reason: null, latencyMs: 12 });
  return {
    version: 1,
    checkedAt: new Date().toISOString(),
    durationMs: 20,
    cached: false,
    features: {
      guides: up(),
      specs: up(),
      archive: up(),
      websearch: up(),
      ai: up(),
      vision: up(),
      ...overrides,
    },
  };
}

export function archivePayload() {
  return {
    query: DEVICE,
    count: 2,
    items: [
      {
        identifier: 'manual-1',
        title: 'Latitude 5420 Service Manual',
        year: 2019,
        description: 'Servicehandbuch',
        url: 'https://archive.org/details/manual-1',
      },
      {
        identifier: 'manual-2',
        title: 'Latitude 5420 Owner Manual',
        year: 2020,
        description: 'Benutzerhandbuch',
        url: 'https://archive.org/details/manual-2',
      },
    ],
  };
}

export function webPayload() {
  return {
    query: DEVICE,
    count: 2,
    items: [
      {
        title: 'Latitude 5420 Mainboard reinigen',
        url: 'https://repair.example/latitude-5420',
        snippet: 'Oxidierte Kontakte mit Isopropanol reinigen.',
        kind: 'repair',
      },
      {
        title: 'Dell Latitude 5420 Service Manual',
        url: 'https://dell.example/manual',
        snippet: 'Offizielles Servicehandbuch als PDF.',
        kind: 'manual',
      },
    ],
  };
}

/* Serverseitig aufgelöste Antwort (so wie sie der Worker liefert:
   Zitate bereits umnummeriert, Bild an den Schritt gebunden). */
export function answerPayload(overrides = {}) {
  return {
    status: 'answered',
    answer: 'Die Kontakte sind oxidiert [1]. Reinige sie mit Isopropanol.',
    steps: [
      {
        title: 'Gerät öffnen',
        text: 'Löse die acht Schrauben an der Unterseite [1].',
        sources: [1],
        image: {
          id: 'i1',
          sourceId: 's1',
          url: 'https://img.example/step1.jpg',
          alt: 'Schritt 1',
          license: 'CC BY-NC-SA 3.0',
          attribution: 'iFixit',
        },
      },
      {
        title: 'Kontakte reinigen',
        text: 'Isopropanol auf ein Tuch geben und die Kontakte abtupfen [1].',
        sources: [1],
        image: null,
      },
    ],
    followUp: null,
    sources: [
      {
        id: 's1',
        type: 'ifixit',
        title: 'Dell Latitude 5420 Akku austauschen',
        url: 'https://www.ifixit.com/Guide/111',
        number: 1,
        license: 'CC BY-NC-SA 3.0',
        attribution: 'iFixit',
      },
      {
        id: 'app-material',
        type: 'app',
        title: 'Materialbilanz Notebook (App-Daten)',
        url: 'https://doi.org/10.5281/zenodo.14718719',
        number: 2,
        license: '',
        attribution: 'mendooR',
      },
    ],
    images: [],
    deviceHint: null,
    model: 'mock-model',
    query: DEVICE,
    cached: true,
    context: { chunks: 4, sources: 3, images: 2, steps: 3 },
    usage: null,
    remaining: 19,
    errors: [],
    ...overrides,
  };
}

/* ── Fixture ───────────────────────────────────────────────── */

export const test = base.extend({
  context: async ({ context }, use) => {
    /* window.open abfangen: externe Links werden protokolliert statt
       geöffnet (kein Popup, keine Netzlast). */
    await context.addInitScript(() => {
      window.__opened = [];
      window.open = (url) => {
        window.__opened.push(String(url));
        return null;
      };
    });
    await use(context);
  },

  page: async ({ page }, use) => {
    const mock = {
      visionCalls: 0,
      aiRequests: [],
      aiQueue: [],
      aiStatus: 200,
      failArchive: false,
      failWeb: false,
      failVision: false,
      failGuides: false,
      failSuggest: false,
      emptyGuides: false,
      relatedGuides: false,
      emptyArchive: false,
      emptyWeb: false,
      emptySpecs: false,
      failSpecs: false,
      failHealth: false,
      health: {},
      healthCalls: 0,
      answer: () => answerPayload(),
    };
    page.mock = mock;

    /* 1) Alles Fremde blocken (deterministisch, offline-fähig). */
    await page.route(/^https?:\/\/(?!127\.0\.0\.1:4317|localhost:4317)/, (route) => route.abort());

    /* 2) Bilder: immer ein 1×1-Pixel, damit Layouts nicht auf Netz warten. */
    await page.route(/\.(png|jpe?g|webp|gif)(\?.*)?$/i, (route) =>
      route.fulfill({ status: 200, contentType: 'image/png', body: PIXEL })
    );

    /* 3) Worker-Endpunkte. */
    await page.route('**/api/ping', (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ status: 'ok' }) })
    );

    /* Statusampel: standardmäßig alles grün, per mock.health steuerbar. */
    await page.route('**/api/health**', (route) => {
      mock.healthCalls += 1;
      if (mock.failHealth) return route.abort('failed');
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(healthPayload(mock.health)),
      });
    });

    await page.route('**/api/vision**', async (route) => {
      mock.visionCalls += 1;
      if (mock.failVision) {
        return route.fulfill({
          status: 502,
          contentType: 'application/json',
          body: JSON.stringify({ error: 'Vision API error 500' }),
        });
      }
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(visionPayload()),
      });
    });

    await page.route('**/api/specs**', (route) => {
      if (mock.failSpecs) {
        return route.fulfill({
          status: 502,
          contentType: 'application/json',
          body: JSON.stringify({ error: 'Wikidata error' }),
        });
      }
      const device = new URL(route.request().url()).searchParams.get('q') || DEVICE;
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(
          mock.emptySpecs ? specsEmptyPayload(device) : specsPayload(device)
        ),
      });
    });

    await page.route('**/api/archive**', (route) => {
      if (mock.failArchive) {
        return route.fulfill({
          status: 502,
          contentType: 'application/json',
          body: JSON.stringify({ error: 'Archive.org unreachable' }),
        });
      }
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(mock.emptyArchive ? { ...archivePayload(), count: 0, items: [] } : archivePayload()),
      });
    });

    await page.route('**/api/websearch**', (route) => {
      if (mock.failWeb) {
        return route.fulfill({
          status: 502,
          contentType: 'application/json',
          body: JSON.stringify({ error: 'Tavily error 502' }),
        });
      }
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(mock.emptyWeb ? { ...webPayload(), count: 0, items: [] } : webPayload()),
      });
    });

    await page.route('**/api/ai**', async (route) => {
      const request = route.request();
      if (request.method() === 'GET') {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            debug: true,
            cached: false,
            stats: { sources: 3, chunks: 4, images: 2, steps: 3, chars: 4000 },
            sources: [],
            steps: [],
            images: [],
            chunkPreview: [],
            errors: [],
          }),
        });
      }

      const body = JSON.parse(request.postData() || '{}');
      mock.aiRequests.push(body);

      if (mock.aiStatus !== 200) {
        return route.fulfill({
          status: mock.aiStatus,
          contentType: 'application/json',
          body: JSON.stringify({ error: 'Rate limit exceeded', code: 'RATE_LIMITED' }),
        });
      }

      const next = mock.aiQueue.length > 0 ? mock.aiQueue.shift() : mock.answer(body);
      const payload = typeof next === 'function' ? next(body) : next;
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(payload),
      });
    });

    /* 4) iFixit-Proxy des Workers (Client spricht nur mit /api/ifixit/*). */
    await page.route('**/api/ifixit/**', (route) => {
      const url = new URL(route.request().url());
      const path = url.pathname.slice('/api/ifixit'.length);
      if (path.startsWith('/search/')) {
        if (mock.failGuides) {
          return route.fulfill({ status: 500, contentType: 'application/json', body: '{"error":"down"}' });
        }
        const query = decodeURIComponent(path.slice('/search/'.length));
        if (query === 'CFI-ZCT1W' || query === 'CUH-ZCT1E') {
          return route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify({ results: [] }),
          });
        }
        if (/^DualSense/i.test(query)) {
          return route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify(codeGuideSearchResults('DualSense')),
          });
        }
        if (/^DualShock 4/i.test(query)) {
          return route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify(codeGuideSearchResults('DualShock 4')),
          });
        }
        if (mock.relatedGuides) {
          const payload = query === 'Volvo XC70' ? { results: [] } : relatedGuideSearchResults();
          return route.fulfill({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify(payload),
          });
        }
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify(mock.emptyGuides ? { results: [] } : guideSearchResults()),
        });
      }
      if (path.startsWith('/suggest/')) {
        if (mock.failSuggest) {
          return route.fulfill({ status: 500, contentType: 'application/json', body: '{"error":"down"}' });
        }
        const query = decodeURIComponent(path.slice('/suggest/'.length));
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify(suggestPayload(query)),
        });
      }
      if (path.startsWith('/guides/')) {
        const id = Number((path.match(/\/guides\/(\d+)/) || [])[1]);
        const titles = {
          111: 'Dell Latitude 5420 Akku austauschen',
          112: 'Dell Latitude 5420 Tastatur austauschen',
        };
        const base = guideDetailPayload();
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({
            ...base,
            guideid: id || base.guideid,
            title: titles[id] || base.title,
            url: id ? `https://www.ifixit.com/Guide/${id}` : base.url,
          }),
        });
      }
      return route.fulfill({ status: 404, contentType: 'application/json', body: '{"error":"not found"}' });
    });

    /* 5) iFixit direkt (Fallback bei fehlendem/älterem Worker-Proxy). */
    await page.route('https://www.ifixit.com/api/2.0/search/**', (route) => {
      if (mock.failGuides) {
        return route.fulfill({ status: 500, contentType: 'application/json', body: '{"error":"down"}' });
      }
      const url = route.request().url();
      const query = decodeURIComponent(url.split('/search/')[1].split('?')[0]);
      if (query === 'CFI-ZCT1W' || query === 'CUH-ZCT1E') {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify({ results: [] }),
        });
      }
      if (/^DualSense/i.test(query)) {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify(codeGuideSearchResults('DualSense')),
        });
      }
      if (/^DualShock 4/i.test(query)) {
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify(codeGuideSearchResults('DualShock 4')),
        });
      }
      if (mock.relatedGuides) {
        /* Erste Kaskadenstufe (XC70) leer, breiterer Schritt liefert XC90. */
        const payload = query === 'Volvo XC70' ? { results: [] } : relatedGuideSearchResults();
        return route.fulfill({
          status: 200,
          contentType: 'application/json',
          body: JSON.stringify(payload),
        });
      }
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(mock.emptyGuides ? { results: [] } : guideSearchResults()),
      });
    });

    await page.route('https://www.ifixit.com/api/2.0/suggest/**', (route) => {
      if (mock.failSuggest) {
        return route.fulfill({ status: 500, contentType: 'application/json', body: '{"error":"down"}' });
      }
      const url = route.request().url();
      const query = decodeURIComponent(url.split('/suggest/')[1].split('?')[0]);
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(suggestPayload(query)),
      });
    });

    await page.route('https://www.ifixit.com/api/2.0/guides/**', (route) => {
      /* Titel passend zur angefragten ID — so verhält sich der Mock wie die
         echte API und die URL-Kanonisierung ist prüfbar. */
      const id = Number((route.request().url().match(/guides\/(\d+)/) || [])[1]);
      const titles = {
        111: 'Dell Latitude 5420 Akku austauschen',
        112: 'Dell Latitude 5420 Tastatur austauschen',
      };
      const base = guideDetailPayload();
      const payload = {
        ...base,
        guideid: id || base.guideid,
        title: titles[id] || base.title,
        url: id ? `https://www.ifixit.com/Guide/${id}` : base.url,
      };
      return route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify(payload),
      });
    });

    await use(page);
  },
});

export { expect };

/* ── Navigations-Helfer ────────────────────────────────────── */

/** Start → Scanner → manuelle Eingabe → Ergebnis-Screen. */
export async function gotoResult(page, device = DEVICE) {
  await page.goto('/');
  await expect(page.locator('.hero')).toBeVisible();
  await page.locator('.scanner-box').click();
  await expect(page.locator('.scanner-screen')).toBeVisible();
  await page.locator('.cam-manual').click();
  await expect(page.locator('.sheet[data-open="true"]')).toBeVisible();
  await page.locator('.ocr-input').fill(device);
  await page.getByRole('button', { name: 'Anleitungen suchen' }).click();
  await expect(page.locator('.product-card h2')).toHaveText(device);
}

/** KI-Disclosure öffnen (nur ein Bereich darf offen sein). */
export async function openAssistant(page) {
  const button = page.locator('.disclosure--ai > button.menu-item');
  if ((await button.getAttribute('aria-expanded')) !== 'true') {
    await button.click();
  }
  await expect(button).toHaveAttribute('aria-expanded', 'true');
  await expect(page.locator('.ai-panel')).toBeVisible();
}

/** Frage stellen und auf die nächste Antwort warten. */
export async function ask(page, text) {
  const answers = page.locator('.ai-msg--assistant');
  const before = await answers.count();
  await page.locator('.ai-input__field').fill(text);
  await page.locator('.ai-input__send').click();
  await expect(answers).toHaveCount(before + 1);
}

/** Geöffnete externe Links (window.open) aus der Seite lesen. */
export async function openedLinks(page) {
  return page.evaluate(() => window.__opened || []);
}
