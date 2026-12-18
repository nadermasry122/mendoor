import test from 'node:test';
import assert from 'node:assert/strict';

test('Worker-Endpunkt /api/ai: Bundle, Prompt, Antwort, Debug', async () => {
/* ── Upstream-Antworten stubben (kein Netz, keine Schlüssel) ── */
const calls = [];
globalThis.fetch = async (url, init = {}) => {
  const u = String(url);
  calls.push(u);
  const json = (data) => new Response(JSON.stringify(data), { headers: { 'Content-Type': 'application/json' } });

  if (u.startsWith('https://www.ifixit.com/api/2.0/search/')) {
    return json({ results: [{ dataType: 'guide', guideid: 111, title: 'Dell Latitude 5420 Battery Replacement', subject: 'Dell Latitude 5420', category: 'Laptop' }] });
  }
  if (u.includes('/api/2.0/guides/111')) {
    return json({
      guideid: 111,
      title: 'Dell Latitude 5420 Battery Replacement',
      summary: 'Akku tauschen',
      difficulty: { name: 'Moderate' },
      time_required_max: 3600,
      url: 'https://www.ifixit.com/Guide/111',
      steps: [
        {
          title: 'Gehäuse öffnen',
          lines: [{ text: 'Entferne die acht Schrauben an der Unterseite.' }, { text: 'Hebe die Abdeckung vorsichtig ab.' }],
          media: { type: 'image', data: [{ standard: 'https://ifixit.example/step1.jpg', medium: 'https://ifixit.example/step1m.jpg' }] },
        },
        { title: 'Akku abstecken', lines: [{ text: 'Ziehe den Akkustecker senkrecht nach oben ab.' }], media: { type: 'image', data: [{ standard: 'https://ifixit.example/step2.jpg' }] } },
      ],
    });
  }
  if (u.startsWith('https://archive.org/advancedsearch.php')) {
    return json({ response: { docs: [
      { identifier: 'manual-free', title: 'Latitude 5420 Service Manual', year: 2019, description: 'Servicehandbuch' },
      { identifier: 'manual-locked', title: 'Latitude 5420 User Guide', year: 2019, description: 'Benutzerhandbuch' },
    ] } });
  }
  if (u === 'https://archive.org/metadata/manual-free') {
    return json({ licenseurl: 'http://creativecommons.org/publicdomain/mark/1.0/', files: [{ name: 'manual-free_djvu.txt' }] });
  }
  if (u === 'https://archive.org/metadata/manual-locked') {
    return json({ files: [{ name: 'manual-locked_djvu.txt' }] });
  }
  if (u.startsWith('https://archive.org/download/manual-free/')) {
    return new Response('Kapitel 1. Entferne zuerst den Akku. '.repeat(80));
  }
  if (u === 'https://api.tavily.com/search') {
    const q = JSON.parse(init.body).query;
    return json({ results: [
      {
        title: 'Latitude 5420 Mainboard reinigen — Repair Guide',
        url: 'https://repair.example/latitude-5420-reinigen',
        content: 'Oxidierte Kontakte mit Isopropanol reinigen. Platine vorher abklemmen.',
        raw_content: 'Oxidierte Kontakte mit Isopropanol reinigen. Platine vorher abklemmen. '.repeat(60),
        score: 0.8,
      },
      {
        title: 'Latitude 5420 kaufen — Angebot',
        url: 'https://shop.example/latitude-5420',
        content: 'Günstig kaufen',
        score: 0.9,
      },
    ], query: q });
  }
  return new Response('not found', { status: 404 });
};

const { getBundle } = await import('../functions/bundle.js');
const { handleAi } = await import('../functions/ai.js');

const testEnv = { TAVILY_API_KEY: { get: async () => 'test-key' } };
const { bundle, cached } = await getBundle('Dell Latitude 5420', testEnv, { rawText: 'Dell Latitude 5420 S/N: ABC123456 19V 3.34A' });
assert.equal(cached, false);
assert.equal(bundle.sources.length, 4, JSON.stringify(bundle.sources.map((s) => s.type)));
assert.ok(bundle.stats.steps >= 2);
assert.ok(bundle.stats.images >= 2);
assert.ok(bundle.chunks.length >= 4);

const ifixit = bundle.sources.find((s) => s.type === 'ifixit');
assert.equal(ifixit.license, 'CC BY-NC-SA 3.0');
assert.equal(bundle.images[0].url, 'https://ifixit.example/step1.jpg');

const free = bundle.sources.find((s) => s.url.includes('manual-free'));
const locked = bundle.sources.find((s) => s.url.includes('manual-locked'));
assert.ok(free.license.includes('creativecommons'));
assert.equal(locked.license, '');
assert.ok(!bundle.chunks.some((c) => c.sourceId === locked.id), 'gesperrtes Archiv darf keine Chunks liefern');
assert.ok(bundle.chunks.some((c) => c.sourceId === free.id));

const web = bundle.sources.find((s) => s.type === 'web');
assert.equal(web.kind, 'repair');
assert.ok(!bundle.sources.some((s) => s.url.includes('shop.example')), 'Shop muss gefiltert sein');

/* ── Endpunkt mit gefälschtem Modell ── */
const modelReply = {
  status: 'answered',
  answer: 'Die Kontakte sind oxidiert [c1].',
  steps: [{ title: 'Reinigen', text: 'Isopropanol nutzen, vorher abklemmen [c1].', sources: ['c1'], stepRef: 'c1' }],
  followUp: null,
};
const env = { AI: { run: async () => ({ response: JSON.stringify(modelReply), usage: { total_tokens: 42 } }) } };
const req = new Request('http://local/api/ai', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', 'cf-connecting-ip': '1.2.3.4' },
  body: JSON.stringify({ device: 'Dell Latitude 5420', question: 'Die Teile sind oxidiert, wie reinige ich sie?', rawText: 'S/N ABC123456' }),
});
const resp = await handleAi(req, env);
const data = await resp.json();
assert.equal(resp.status, 200, JSON.stringify(data));
assert.equal(data.status, 'answered');
assert.ok(data.sources.length >= 1);
assert.ok(/\[1\]/.test(data.answer), data.answer);
assert.ok(!/\[c1\]/.test(data.answer));
assert.ok(data.steps.length === 1);
assert.ok(data.usage.total_tokens === 42);
assert.ok(data.context.chunks >= 1);

/* Debug-POST: kein AI-Aufruf, Prompt sichtbar */
const dbgReq = new Request('http://local/api/ai?debug=1', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ device: 'Dell Latitude 5420', question: 'Wie öffne ich das Gehäuse?' }),
});
const dbg = await (await handleAi(dbgReq, env)).json();
assert.equal(dbg.debug, true);
assert.ok(dbg.messages.length >= 2);
assert.ok(/Gehäuse/.test(JSON.stringify(dbg.messages)));

/* ── App-Daten: angezeigte Materialbilanz kommt als Quelle mit ── */
const facts = {
  className: 'Smartphone',
  quality: 'Studiendaten',
  basis: '100 zerlegte Mobiltelefone, Makro-Bilanz (2022)',
  weightG: 152,
  weightIsExact: true,
  electronicsShare: 38,
  contains: ['Gold', 'Silber', 'Kupfer'],
  parts: [
    { label: 'Kunststoffe', examples: 'PC/ABS, PP', share: 37, grams: 56.2, tolerance: 0.08, basis: 'class', recyclable: 'eingeschränkt' },
    { label: 'Nichteisenmetalle', share: 25, grams: 38, tolerance: 0.11, basis: 'class' },
    {
      label: 'Leiterplatten',
      examples: 'Platinen mit Edelmetallkontakten',
      share: 21,
      grams: 31.9,
      tolerance: 0.08,
      basis: 'class',
      recyclable: 'sehr gut',
      contains: ['Gold', 'Silber', 'Palladium', 'Kupfer', 'Zinn'],
    },
  ],
  elements: [
    { label: 'Gold', symbol: 'Au', mg: 30 },
    { label: 'Silber', symbol: 'Ag', mg: 305 },
  ],
  elementNote: 'Öko-Institut, zitiert in Szamałek & Galos 2016.',
  sources: [{ label: 'Bruno et al. 2022', url: 'https://doi.org/10.1016/j.jenvman.2022.114677' }],
};

const factsDbg = await (
  await handleAi(
    new Request('http://local/api/ai?debug=1', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        device: 'Samsung Galaxy S7',
        question: 'Wie viel Gold steckt in dem Gerät?',
        facts,
      }),
    }),
    env
  )
).json();

const factsPrompt = JSON.stringify(factsDbg.messages);
assert.ok(/App-Daten/.test(factsPrompt), 'Prompt nennt die App-Daten als Quellentyp');
assert.ok(/Gold \(Au\): 30 mg/.test(factsPrompt), 'Prompt enthält die Goldmenge');
assert.ok(/ca\. 152 g/.test(factsPrompt) === false, 'Herstellerangabe ohne „ca.“');
assert.ok(/≈ 37 %/.test(factsPrompt), 'Anteile mit Näherungszeichen');
assert.match(factsPrompt, /Leiterplatten \(Platinen mit Edelmetallkontakten\).*enthält: Gold/);
assert.match(factsPrompt, /Elektronik & Platinen gesamt: ≈ 38 %/);
assert.equal(factsDbg.facts.elements.length, 2, 'Fakten werden normalisiert zurückgegeben');
assert.ok(
  factsDbg.selectedChunks.filter((chunk) => chunk.sourceId === 'app-material').length >= 2,
  'App-Chunks sind Teil der Auswahl'
);

/* Auch eine fremdsprachige Frage muss die komplette Datenbasis behalten. */
const multiDbg = await (
  await handleAi(
    new Request('http://local/api/ai?debug=1', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        device: 'Samsung Galaxy S7',
        question: 'How many circuit boards and how much gold are in it?',
        language: 'en-US',
        facts,
      }),
    }),
    env
  )
).json();
const multiAppChunks = multiDbg.selectedChunks.filter((chunk) => chunk.sourceId === 'app-material');
assert.ok(multiAppChunks.length >= 2, 'App-Daten bleiben bei englischer Frage vollständig');
assert.equal(multiDbg.language, 'en');
assert.equal(multiDbg.languageSource, 'question');
assert.match(JSON.stringify(multiDbg.messages), /Antwortsprache: English \(en\) – erkannt aus der aktuellen Frage/);
assert.match(JSON.stringify(multiDbg.messages), /Antworte in der unter „Antwortsprache“/);
assert.match(JSON.stringify(multiDbg.messages), /Leiterplatten/);

/* Deutscher Fragetext schlägt die englische Browsersprache. */
const germanInEnglishBrowser = await (
  await handleAi(
    new Request('http://local/api/ai?debug=1', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        device: 'Samsung Galaxy S7',
        question: 'Wie viel Gold steckt im Gerät?',
        language: 'en-US',
        facts,
      }),
    }),
    env
  )
).json();
assert.equal(germanInEnglishBrowser.language, 'de');
assert.equal(germanInEnglishBrowser.languageSource, 'question');
assert.match(
  JSON.stringify(germanInEnglishBrowser.messages),
  /Antwortsprache: Deutsch \(de\) – erkannt aus der aktuellen Frage/
);

/* Kurze Rückfrage ohne Sprachsignal erbt die Sprache aus dem Verlauf. */
const followUp = await (
  await handleAi(
    new Request('http://local/api/ai?debug=1', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        device: 'Samsung Galaxy S7',
        question: 'Silber?',
        language: 'en-US',
        history: [
          { role: 'user', content: 'Wie viel Gold steckt drin?' },
          { role: 'assistant', content: 'Rund 30 mg.' },
        ],
        facts,
      }),
    }),
    env
  )
).json();
assert.equal(followUp.language, 'de');
assert.equal(followUp.languageSource, 'history');

/* Modell zitiert die App-Daten → sie erscheinen als Quelle “App-Daten” */
const factsAnswer = {
  status: 'answered',
  answer: 'Laut Materialbilanz der App sind es rund 30 mg Gold je Gerät [c9002].',
  steps: [],
  followUp: null,
};
const factsEnv = { AI: { run: async () => ({ response: JSON.stringify(factsAnswer) }) } };
const factsResp = await (
  await handleAi(
    new Request('http://local/api/ai', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'cf-connecting-ip': '5.6.7.8' },
      body: JSON.stringify({ device: 'Samsung Galaxy S7', question: 'Wie viel Gold steckt drin?', facts }),
    }),
    factsEnv
  )
).json();
assert.equal(factsResp.status, 'answered');
const appSource = factsResp.sources.find((source) => source.type === 'app');
assert.ok(appSource, 'App-Daten stehen in der Quellenliste');
assert.match(appSource.title, /Materialbilanz/);
assert.equal(factsResp.context.appFacts, true);
assert.ok(/\[1\]/.test(factsResp.answer), factsResp.answer);

/* Gerätehinweis: Titel mit Gen 3, Gerät ohne */
const b2 = { sources: [
  { type: 'ifixit', title: 'Lenovo ThinkPad T14 Gen 3 Battery Replacement' },
  { type: 'ifixit', title: 'Lenovo ThinkPad T14 Gen 3 Fan Replacement' },
] };
const { detectDeviceVariant } = await import('../functions/rag.js');
assert.equal(detectDeviceVariant('ThinkPad T14', b2).suggestedDevice, 'Lenovo ThinkPad T14 Gen 3');

});

test('Worker: SPA-Fallback für Deep-Links', async () => {
  const worker = (await import('../functions/_worker.js')).default;

  /* Nachbildung der Asset-Bindung inklusive der beiden Eigenheiten, die
     live beobachtet wurden: unbekannte Pfade und /index.html antworten mit
     einer Weiterleitung auf "/", und zwischengespeicherte Assets werden mit
     304 beantwortet (Cache-Control: must-revalidate). */
  const shellCalls = [];
  const env = {
    ASSETS: {
      async fetch(request) {
        const { pathname } = new URL(request.url);
        if (pathname === '/') {
          shellCalls.push(request.headers.get('if-none-match'));
          return new Response('<div id="root"></div>', {
            status: 200,
            headers: { 'Content-Type': 'text/html' },
          });
        }
        if (pathname === '/index.html' || pathname === '/scanner') {
          return new Response(null, { status: 307, headers: { Location: '/' } });
        }
        if (pathname === '/assets/app.js') {
          return new Response('console.log(1)', { status: 200 });
        }
        if (pathname === '/hero.jpg') {
          if (request.headers.get('if-none-match')) return new Response(null, { status: 304 });
          return new Response('jpeg', { status: 200, headers: { 'Content-Type': 'image/jpeg' } });
        }
        return new Response('not found', { status: 404 });
      },
    },
  };

  const ctx = {};
  const get = (path, headers) =>
    worker.fetch(new Request(`https://mendoor.example${path}`, { headers }), env, ctx);

  // Client-Route ohne Datei → index.html (sonst 404 beim Teilen von Links)
  for (const path of [
    '/device/iphone-14-pro',
    '/device/iphone-14-pro/repairguides/111/akku-austauschen',
    '/inspiration/dashcam',
  ]) {
    const res = await get(path);
    assert.equal(res.status, 200, path);
    assert.match(await res.text(), /id="root"/, path);
  }

  // Asset-Schicht leitet auf / um → trotzdem die App-Shell mit 200 liefern
  const redirected = await get('/scanner');
  assert.equal(redirected.status, 200);
  assert.match(await redirected.text(), /id="root"/);

  // Bedingte Header des Original-Requests dürfen die Shell nicht treffen
  const withConditionalHeaders = await get('/scanner', { 'If-None-Match': '"abc"' });
  assert.equal(withConditionalHeaders.status, 200);
  assert.match(await withConditionalHeaders.text(), /id="root"/);
  assert.equal(shellCalls.at(-1), null);

  // Echte Assets bleiben unberührt
  const asset = await get('/assets/app.js');
  assert.equal(asset.status, 200);
  assert.equal(await asset.text(), 'console.log(1)');

  /* Revalidierung eines Bildes: 304 ist ein Treffer und muss beim Browser
     ankommen. Sonst ersetzt die App-Shell das Bild, und es bleibt nur der
     Alt-Text (Startseite nach Rückkehr von der Produktseite). */
  const revalidated = await get('/hero.jpg', { 'If-None-Match': '"etag"' });
  assert.equal(revalidated.status, 304);
  assert.equal(await revalidated.text(), '');

  // Health-Check bleibt beim Worker
  const ping = await get('/api/ping');
  assert.equal(ping.status, 200);
  assert.equal((await ping.json()).status, 'ok');
});
