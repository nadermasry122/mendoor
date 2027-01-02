import test from 'node:test';
import assert from 'node:assert/strict';

import { FeatureStatusStore } from '../src/core/FeatureStatusStore.js';
import { FeatureState, FeatureStatus, UNKNOWN_STATUS } from '../src/core/FeatureStatus.js';
import { FeatureError, ErrorCode } from '../src/core/FeatureError.js';
import { HttpClient } from '../src/core/HttpClient.js';
import { RemoteService } from '../src/core/services/BaseService.js';
import { FeatureMonitor } from '../src/core/features/FeatureMonitor.js';
import { FeatureRegistry } from '../src/core/features/FeatureRegistry.js';
import { NavigationService } from '../src/core/navigation/NavigationService.js';
import { DeviceClassifier } from '../src/core/device/DeviceClassifier.js';
import { DeviceSession } from '../src/core/device/DeviceSession.js';
import { TypePlateClassifier } from '../src/core/scanner/TypePlateClassifier.js';
import { ToastService } from '../src/core/ToastService.js';
import { IfixitService } from '../src/core/services/IfixitService.js';
import { WebSearchService } from '../src/core/services/WebSearchService.js';
import { bestSearchTerm as workerBestSearchTerm } from '../functions/sources.js';
import {
  bestSearchTerm,
  normalizeSearchTerm,
  matchesExactSearchTerm,
  classifyGuideMatches,
  classifyModelSuggestions,
} from '../src/lib/search.js';
import {
  looksLikeModelCode,
  resolveModelFamily,
  canonicalFromSuggestion,
} from '../src/lib/modelResolver.js';

/* ── Testfenster: echtes History-/Popstate-Verhalten ohne Browser ── */
class FakeWindow {
  constructor(pathname = '/', { search = '', hash = '', state = null } = {}) {
    this.location = { pathname, search, hash };
    this.listeners = new Map();
    this.history = {
      state,
      pushCalls: 0,
      replaceCalls: 0,
      backCalls: 0,
      pushState: (next, _title, url) => {
        this.history.pushCalls += 1;
        this.history.state = next;
        this.#applyUrl(url);
      },
      replaceState: (next, _title, url) => {
        this.history.replaceCalls += 1;
        this.history.state = next;
        if (url) this.#applyUrl(url);
      },
      back: () => {
        this.history.backCalls += 1;
      },
    };
  }

  addEventListener(type, listener) {
    if (!this.listeners.has(type)) this.listeners.set(type, new Set());
    this.listeners.get(type).add(listener);
  }

  removeEventListener(type, listener) {
    this.listeners.get(type)?.delete(listener);
  }

  pop(state) {
    this.history.state = state;
    for (const listener of this.listeners.get('popstate') || []) listener({ state });
  }

  #applyUrl(url) {
    const [path, query = ''] = String(url).split('?');
    this.location.pathname = path || '/';
    this.location.search = query ? `?${query}` : '';
  }
}

const DEFINITIONS = [
  { id: 'local', label: 'Lokal', local: true },
  { id: 'remote', label: 'Remote' },
  { id: 'second', label: 'Zweiter Remote' },
];

test('FeatureStatusStore: Startzustand, Übergänge, Bericht, Reset', () => {
  const store = new FeatureStatusStore(DEFINITIONS);
  const changes = [];
  const unsubscribe = store.subscribe((snapshot) => changes.push(snapshot));

  // Lokal startet grün, Remote grau.
  assert.equal(store.get('local').status, FeatureState.UP);
  assert.equal(store.get('remote').status, FeatureState.UNKNOWN);
  assert.equal(store.get('unbekannt'), UNKNOWN_STATUS);
  assert.equal(store.get('unbekannt'), store.get('unbekannt'), 'unbekannte ID muss stabil bleiben');
  assert.equal(store.summary().up, 1);
  assert.equal(store.summary().unknown, 2);

  // Identische Zustände lösen kein Rendern aus.
  const snapshot = store.getSnapshot();
  assert.equal(store.set('remote', FeatureStatus.unknown()), false);
  assert.equal(store.getSnapshot(), snapshot);

  // Prüfung → grün/rot.
  store.markChecking(['remote', 'second']);
  assert.equal(store.get('remote').status, FeatureState.CHECKING);
  assert.equal(store.get('local').status, FeatureState.UP, 'lokale Dienste werden nie geprüft');

  store.applyReport({
    features: {
      remote: { status: 'up', latencyMs: 12, checkedAt: 1000 },
      second: { status: 'down', reason: 'HTTP 503', latencyMs: 40, checkedAt: 1000 },
      unbekannt: { status: 'up' },
    },
  });
  assert.equal(store.get('remote').status, FeatureState.UP);
  assert.equal(store.get('remote').checkedAt, 1000);
  assert.equal(store.get('second').status, FeatureState.DOWN);
  assert.equal(store.get('second').reason, 'HTTP 503');
  assert.equal(store.summary().up, 2);
  assert.equal(store.summary().down, 1);
  assert.ok(changes.length > 0);

  store.reset();
  assert.equal(store.get('remote').status, FeatureState.UNKNOWN);
  assert.equal(store.get('local').status, FeatureState.UP);

  unsubscribe();
  assert.equal(store.listenerCount, 0);
});

test('HttpClient: Erfolg, HTTP-Fehler, Abbruch und ungültiges JSON', async () => {
  const okClient = new HttpClient({
    fetchImpl: async () => new Response(JSON.stringify({ found: true }), { status: 200 }),
  });
  assert.deepEqual(await okClient.getJson('/api/test'), { found: true });

  const httpClient = new HttpClient({
    fetchImpl: async () =>
      new Response(JSON.stringify({ error: 'Zu viele Anfragen', code: 'RATE_LIMITED' }), {
        status: 429,
      }),
  });
  await assert.rejects(httpClient.getJson('/api/test'), (error) => {
    assert.ok(error instanceof FeatureError);
    assert.equal(error.code, 'RATE_LIMITED', 'Server-Code bleibt erhalten');
    assert.equal(error.httpStatus, 429);
    assert.equal(error.reason, 'Anfrage-Limit erreicht');
    return true;
  });

  const brokenClient = new HttpClient({
    fetchImpl: async () => new Response('<html>', { status: 200 }),
  });
  await assert.rejects(brokenClient.getJson('/api/test'), (error) => {
    assert.equal(error.code, ErrorCode.INVALID_RESPONSE);
    return true;
  });

  const networkClient = new HttpClient({
    fetchImpl: async () => {
      throw new TypeError('Failed to fetch');
    },
  });
  await assert.rejects(networkClient.getJson('/api/test'), (error) => {
    assert.equal(error.code, ErrorCode.NETWORK);
    assert.equal(error.reason, 'Netzwerk nicht erreichbar');
    return true;
  });

  const timeoutClient = new HttpClient({
    timeoutMs: 5,
    fetchImpl: (url, init) =>
      new Promise((resolve, reject) => {
        init.signal.addEventListener('abort', () => {
          const abort = new Error('aborted');
          abort.name = 'AbortError';
          reject(abort);
        });
      }),
  });
  await assert.rejects(timeoutClient.getJson('/api/test'), (error) => {
    assert.equal(error.code, ErrorCode.TIMEOUT);
    assert.equal(error.reason, 'Zeitüberschreitung');
    return true;
  });
});

test('RemoteService: Status folgt dem Lauf (checking → up/down)', async () => {
  const status = new FeatureStatusStore([{ id: 'demo', label: 'Demo' }]);
  const service = new RemoteService({ id: 'demo', label: 'Demo', status, http: new HttpClient() });

  const result = await service.run('Test', async () => 'ok');
  assert.equal(result, 'ok');
  assert.equal(status.get('demo').status, FeatureState.UP);

  await assert.rejects(
    service.run('Test', async () => {
      throw new FeatureError('kaputt', { code: ErrorCode.HTTP_ERROR, httpStatus: 503 });
    }),
    (error) => {
      assert.equal(error.featureId, 'demo');
      assert.equal(error.operation, 'Test');
      return true;
    }
  );
  assert.equal(status.get('demo').status, FeatureState.DOWN);
  assert.equal(status.get('demo').reason, 'HTTP 503');
});

test('FeatureMonitor: Bericht, Worker-Ausfall und fehlende Statusroute', async () => {
  const registry = new FeatureRegistry([
    { id: 'guides', label: 'iFixit', local: false },
    { id: 'specs', label: 'Wikidata', local: false },
    { id: 'community', label: 'Community', local: true },
  ]);

  const makeMonitor = (healthCheck, guidesPing = async () => ({ latencyMs: 9 })) => {
    const status = new FeatureStatusStore(registry.list());
    const services = {
      health: { check: healthCheck },
      guides: { ping: guidesPing },
    };
    return { status, monitor: new FeatureMonitor({ registry, status, services }) };
  };

  // 1) Bericht wird übernommen.
  {
    const { status, monitor } = makeMonitor(async () => ({
      features: {
        guides: { status: 'up', latencyMs: 20 },
        specs: { status: 'down', reason: 'HTTP 503' },
      },
    }));
    await monitor.probe('Dell');
    assert.equal(status.get('guides').status, FeatureState.UP);
    assert.equal(status.get('specs').status, FeatureState.DOWN);
    assert.equal(status.get('community').status, FeatureState.UP);
  }

  // 2) Worker nicht erreichbar: iFixit direkt prüfen, Worker-Dienste rot.
  {
    const { status, monitor } = makeMonitor(async () => {
      throw new FeatureError('offline', { code: ErrorCode.NETWORK });
    });
    await monitor.probe('Dell');
    assert.equal(status.get('guides').status, FeatureState.UP);
    assert.equal(status.get('specs').status, FeatureState.DOWN);
    assert.equal(status.get('specs').reason, 'Worker nicht erreichbar');
  }

  // 3) Statusroute fehlt (404): grau statt falschem Rot.
  {
    const { status, monitor } = makeMonitor(async () => {
      throw new FeatureError('nicht gefunden', { code: ErrorCode.HTTP_ERROR, httpStatus: 404 });
    });
    await monitor.probe('Dell');
    assert.equal(status.get('specs').status, FeatureState.UNKNOWN);
    assert.equal(status.get('specs').reason, 'Statusabfrage nicht verfügbar');
  }

  // 4) Auch iFixit kann ausfallen.
  {
    const { status, monitor } = makeMonitor(
      async () => {
        throw new FeatureError('offline', { code: ErrorCode.NETWORK });
      },
      async () => {
        throw new FeatureError('offline', { code: ErrorCode.NETWORK });
      }
    );
    await monitor.probe('Dell');
    assert.equal(status.get('guides').status, FeatureState.DOWN);
  }
});

test('NavigationService: Pfade, Gerätename, History und Kanonisierung', () => {
  const win = new FakeWindow('/');
  const nav = new NavigationService({ window: win });

  assert.equal(nav.screen, 'home');
  assert.equal(nav.params.deviceSlug, undefined);

  nav.navigate('result', { device: 'Dell Latitude 5420' });
  assert.equal(win.location.pathname, '/device/dell-latitude-5420');
  assert.equal(nav.screen, 'result');
  assert.equal(nav.params.deviceSlug, 'dell-latitude-5420');
  assert.equal(nav.deviceName, 'Dell Latitude 5420');
  assert.equal(win.history.pushCalls, 1);

  // Doppeltes Ziel erzeugt keinen neuen Eintrag.
  nav.navigate('result');
  assert.equal(win.history.pushCalls, 1);

  // Gerätename aus der Sitzung (z. B. neuer Scan) steuert den nächsten Slug.
  nav.setDeviceName('iPhone 14 Pro');
  nav.navigate('guides');
  assert.equal(win.location.pathname, '/device/iphone-14-pro/repairguides');

  // Guide-Detail + Kanonisierung des Text-Slugs.
  nav.navigate('guideDetail', { guideId: 111 });
  nav.canonicalizeGuide('iPhone 14 Pro Akku austauschen');
  assert.equal(win.location.pathname, '/device/iphone-14-pro/repairguides/111/akku-austauschen');
  assert.equal(nav.params.guideSlug, 'akku-austauschen');

  // Zurück mit vorhandener History nutzt den Browser-Verlauf.
  nav.goBack('home');
  assert.equal(win.history.backCalls, 1);

  // Popstate übernimmt den Gerätenamen aus dem history.state.
  win.pop({
    __mendooR: true,
    screen: 'result',
    params: { deviceSlug: 'pixel-7' },
    depth: 2,
    deviceName: 'Google Pixel 7',
  });
  assert.equal(nav.screen, 'result');
  assert.equal(nav.deviceName, 'Google Pixel 7');
  assert.equal(nav.params.deviceSlug, 'pixel-7');

  nav.destroy();
  assert.equal(win.listeners.get('popstate').size, 0);
});

test('NavigationService: Deep-Link ohne History fällt per replace auf Home zurück', () => {
  const win = new FakeWindow('/device/iphone-14-pro');
  const nav = new NavigationService({ window: win });

  assert.equal(nav.screen, 'result');
  assert.equal(nav.deviceName, 'iPhone 14 Pro');
  assert.equal(win.history.state.depth, 0);

  nav.goBack('home');
  assert.equal(win.history.backCalls, 0);
  assert.equal(nav.screen, 'home');
  assert.equal(win.location.pathname, '/');
  assert.equal(win.history.state.depth, 0);
});

test('DeviceClassifier: teilt die Geräteklassen der Materialprofile', () => {
  const classifier = new DeviceClassifier();

  assert.deepEqual(classifier.classify('Dell Latitude 5420'), {
    id: 'laptop',
    label: 'Notebook',
    icon: 'laptop',
  });
  assert.equal(classifier.classify('iPhone 14 Pro').icon, 'smartphone');
  assert.equal(classifier.classify('Bosch Kühlschrank Serie 6').icon, 'snowflake');
  assert.equal(classifier.classify('PlayStation 5').icon, 'gameController');
  assert.equal(classifier.classify('Tesla Model 3').icon, 'car');
  assert.equal(classifier.classify('Thermomix TM6').icon, 'cookingPot');
  assert.equal(classifier.classify('Samsung Fernseher').icon, 'monitor');
  assert.equal(classifier.classify('Irgendein Gerät').id, 'generic');
  assert.equal(classifier.classify('Irgendein Gerät').icon, 'recycle');
  assert.equal(classifier.classify('').id, 'generic');

  // Externe Beschreibung verfeinert unbekannte Namen, überschreibt aber
  // keine bekannte lokale Klasse mit einem nichtssagenden Text.
  assert.equal(
    classifier.classifyRemote('Mystery Box 9000', 'home video game console').id,
    'console'
  );
  assert.equal(classifier.classifyRemote('Tesla Model 3', 'unbekannter Text').id, 'vehicle');
});

test('TypePlateClassifier: Modellvorschläge aus realen Typenschildern', () => {
  const classifier = new TypePlateClassifier();

  // Screenshot-Fall: OCR-Müll in der Markenzeile darf den Modellcode nicht verdrängen.
  const logitech = classifier.extractCandidates('G502 HERO\nlogitech (1');
  assert.equal(logitech[0], 'G502 HERO');
  assert.ok(logitech.includes('G502'));
  assert.ok(!logitech.includes('logitech (1'));
  assert.equal(classifier.extractCandidates('Logitech G502 Hero')[0], 'Logitech G502 Hero');

  // Repräsentative Geräte aus der Testliste: Bezeichnung + Typenschildnummer.
  const devices = [
    ['Lenovo ThinkPad T14 Gen 4', 'PF-4A89K2'],
    ['Dell OptiPlex 7010 Tower', 'CN-08X92P-74431'],
    ['Brother MFC-L8690CDW', 'E76842J3N19283'],
    ['Ubiquiti UniFi U6-Pro', '74:AC:B9:44:12:8A'],
    ['APC Smart-UPS 1500VA', 'AS2314290811'],
    ['Apple iPhone 15 (A3090)', 'F2L99X81Q4'],
    ['Bosch GSR 18V-55', '3 601 JH5 000'],
    ['Metabo WEV 15-125 Quick', '600468000-4918'],
    ['Husqvarna 550 XP Mark II', '967 69 08-35'],
    ['WMF Stelio 1,7L', '04.1302.0012-44'],
    ['Kärcher BD 50/50 C Bp', '1.127-001.0-442'],
    ["De'Longhi Pinguino PAC EL98", '0151456001-88'],
    ['Sennheiser EW-D 835-S', '508688-91827'],
    ['Synology DiskStation DS923+', '2340SBR891022'],
    ['Look Unique 2.1', 'LK-UN21-09182'],
    ['Bosch GLL 3-80 CG', '3 601 K63 T00'],
    ['Benning ST 755+', '050332-918273'],
    ['Kern PCB 2500-2', 'W240918273'],
    ['Jungheinrich EFG 216k', 'FN649182'],
    ['Zebra ZD421', 'ZD4A042-30EE00EZ'],
    ['Zoll AED Plus', 'X24A918273'],
    ['Solo 330-001', 'SL330-091827'],
  ];

  for (const [model, plate] of devices) {
    const candidates = classifier.extractCandidates(`${model}\n${plate}`);
    assert.equal(candidates[0], model, `${model}: ${candidates.join(' | ')}`);
  }
});

test('TypePlateClassifier: PS5-Controller-Typenschild liefert nur den Modellcode', () => {
  const classifier = new TypePlateClassifier();
  const text = [
    'WIRELESS CONTROLLER MODEL CFI-ZCT1W & 5V-1500mA',
    'RC-29341 FCC ID:AK8CFIZCT1B NOM',
    'CONATEL PY: 2023-05-14-0322 IC:409B-CFIZCT1B',
    'ES5304GTD 11314644 MADE IN CHINA',
    'SONY®',
    'ANATEL 08316',
  ].join('\n');

  const candidates = classifier.extractCandidates(text);
  assert.equal(candidates[0], 'CFI-ZCT1W');
  assert.deepEqual(candidates, ['CFI-ZCT1W']);
});

test('TypePlateClassifier: elektrische Kennwerte werden nicht als Modell erkannt', () => {
  const classifier = new TypePlateClassifier();
  const specs = [
    'DC 5V = 800mA',
    'DC 5V 800mA',
    'DC5V = 800mA',
    'DC5V=800mA',
    'DC5V-800mA',
    '5Vdc 800mA',
    '5V=800mA',
    '5V-1500mA',
    '5V/1500mA',
    '5V ⎓ 1500mA',
    'AC 100-240V ~ 50/60Hz',
    '220-240V ~ 50Hz',
    '19V 3.34A',
    '19V-3.34A',
  ];

  for (const spec of specs) {
    assert.deepEqual(classifier.extractCandidates(spec), [], spec);
  }
  assert.deepEqual(
    classifier.extractCandidates('Model: CFI-ZCT1W DC 5V = 800mA'),
    ['CFI-ZCT1W']
  );
  assert.deepEqual(
    classifier.extractCandidates('Model: CFI-ZCT1W 5V = 800mA'),
    ['CFI-ZCT1W']
  );
});

test('DeviceSession: open/update/select und Scan-Historie', () => {
  const session = new DeviceSession({ initialName: 'Startgerät' });
  const snapshots = [];
  session.subscribe((snapshot) => snapshots.push(snapshot));

  session.open('Dell Latitude 5420', { rawText: 'Service Tag ABC', candidates: ['Dell'] });
  assert.equal(session.name, 'Dell Latitude 5420');
  assert.equal(session.deviceClass.id, 'laptop');
  assert.equal(session.deviceClass.icon, 'laptop');
  assert.equal(session.rawText, 'Service Tag ABC');
  assert.equal(session.recentScans.length, 1);
  assert.equal(session.recentScans[0].meta, 'Erkannt via Scan');
  assert.equal(session.recentScans[0].deviceClass.label, 'Notebook');
  assert.equal(session.recentScans[0].deviceClass.icon, 'laptop');

  // Duplikate wandern nach oben statt doppelt zu erscheinen.
  session.open('iPhone 14 Pro');
  assert.equal(session.recentScans[0].deviceClass.icon, 'smartphone');
  session.open('Dell Latitude 5420');
  assert.equal(session.recentScans.length, 2);
  assert.equal(session.recentScans[0].name, 'Dell Latitude 5420');

  // Vorhandenen Eintrag öffnen: keine neue Historie, kein Reorder.
  const order = session.recentScans.map((entry) => entry.id);
  session.select('iPhone 14 Pro');
  assert.equal(session.name, 'iPhone 14 Pro');
  assert.equal(session.deviceClass.id, 'smartphone');
  assert.deepEqual(session.recentScans.map((entry) => entry.id), order);

  // Korrektur ergänzt die Historie.
  session.update('Google Pixel 7');
  assert.equal(session.name, 'Google Pixel 7');
  assert.equal(session.deviceClass.id, 'smartphone');
  assert.equal(session.recentScans[0].meta, 'Korrigiert');

  // Route übernimmt den Namen, ohne die Typenschild-Daten zu verlieren.
  session.adoptRouteName('Fairphone 5');
  assert.equal(session.name, 'Fairphone 5');
  assert.ok(snapshots.length >= 5);

  // Externe Verfeinerung aktualisiert aktuelles Gerät und Historie.
  const before = snapshots.length;
  session.refineClass('Fairphone 5', 'smartphone by Fairphone');
  assert.equal(snapshots.length, before, 'gleiche Klasse erzeugt keinen Snapshot');

  session.open('Mystery Box 9000');
  assert.equal(session.deviceClass.id, 'generic');
  session.refineClass('Mystery Box 9000', 'home video game console');
  assert.equal(session.deviceClass.id, 'console');
  assert.equal(session.deviceClass.icon, 'gameController');
  assert.equal(session.recentScans[0].deviceClass.icon, 'gameController');
});

test('DeviceSession: unbekanntes Gerät wird nicht als Smartphone klassifiziert', () => {
  const session = new DeviceSession({ initialName: 'Startgerät' });
  session.open('Unbekanntes Ding 3000');

  assert.equal(session.deviceClass.id, 'generic');
  assert.equal(session.deviceClass.icon, 'recycle');
  assert.equal(session.recentScans[0].deviceClass.icon, 'recycle');
});

test('IfixitService: exakt, verwandt und leer ohne Fuzzy-Logik', async () => {
  const guide = (id, subject, title = subject) => ({
    dataType: 'guide',
    guideid: id,
    subject,
    title,
  });

  const makeService = (responses) => {
    const status = new FeatureStatusStore([{ id: 'guides', label: 'iFixit' }]);
    const calls = [];
    const http = {
      getJson: async (url) => {
        const query = decodeURIComponent(url.match(/\/search\/([^?]+)/)[1]);
        calls.push(query);
        const next = responses.shift();
        if (next instanceof Error) throw next;
        return { results: next };
      },
    };
    return { service: new IfixitService({ status, http }), status, calls };
  };

  // Normalisierung: Groß-/Kleinschreibung, Akzente, Trennzeichen, Leerzeichen.
  assert.equal(normalizeSearchTerm('  Dell-Latitude/5420  '), 'dell latitude 5420');
  assert.equal(normalizeSearchTerm('Volvo_XC70'), 'volvo xc70');
  assert.equal(normalizeSearchTerm(null), '');

  // Exakter Abgleich trennt Modellvarianten und ignoriert Zusätze im Titel.
  assert.equal(matchesExactSearchTerm('Volvo XC70', guide(1, 'Volvo XC70')), true);
  assert.equal(matchesExactSearchTerm('volvo-xc70', guide(1, 'Volvo XC70')), true);
  assert.equal(matchesExactSearchTerm('Volvo XC70', guide(1, 'Volvo XC90')), false);
  assert.equal(matchesExactSearchTerm('iPhone 14 Pro', guide(1, 'iPhone 14 Pro Max')), false);
  assert.equal(matchesExactSearchTerm('Dell Latitude 5420', guide(1, 'Dell Latitude 5420 Pro')), false);
  assert.equal(
    matchesExactSearchTerm('Dell Latitude 5420', { guideid: 1, title: 'Dell Latitude 5420 Akku austauschen' }),
    false,
    'Zusätze im Titel gelten nicht als exakter Modelltreffer'
  );
  assert.equal(
    matchesExactSearchTerm('Dell Latitude 5420', { guideid: 1, title: 'Dell Latitude 5420' }),
    true,
    'ohne subject dient ein exakt gleicher Titel als Vergleichswert'
  );
  assert.equal(
    matchesExactSearchTerm('Dell Latitude 5420', {
      guideid: 1,
      subject: 'Battery',
      title: 'Dell Latitude 5420 Battery Replacement',
      category: 'Dell Latitude 5420',
    }),
    true,
    'echte iFixit-Form: Gerätename steht in category, subject ist das Bauteil'
  );
  assert.equal(
    matchesExactSearchTerm('Dell Latitude 5420', {
      guideid: 1,
      subject: 'Battery',
      title: 'Dell Latitude 5420 Battery Replacement',
      category: 'Dell Latitude 5420 Pro',
    }),
    false
  );
  assert.equal(
    matchesExactSearchTerm('iPhone 14 Pro', { dataType: 'wiki', display_title: 'iPhone 14 Pro' }),
    true
  );
  assert.equal(classifyGuideMatches('Volvo XC70', []), 'none');
  assert.equal(classifyGuideMatches('Volvo XC70', [guide(1, 'Volvo XC90')]), 'related');
  assert.equal(classifyGuideMatches('Volvo XC70', [guide(1, 'Volvo XC90'), guide(2, 'Volvo XC70')]), 'exact');

  // Live-Vorschläge: exakt, ähnlich, leer; Duplikate und leere Werte ignoriert.
  assert.deepEqual(classifyModelSuggestions('Dell Latitude 5420', ['Dell Latitude 5420', 'Dell Latitude 14 5420 Rugged']), {
    match: 'exact',
    suggestions: [],
  });
  assert.deepEqual(classifyModelSuggestions('Volvo XC70', ['Volvo XC90 2018', 'volvo xc90 2018', '2002 - 2014 Volvo XC90']), {
    match: 'related',
    suggestions: ['Volvo XC90 2018', '2002 - 2014 Volvo XC90'],
  });
  assert.deepEqual(classifyModelSuggestions('Volvo XC70', []), { match: 'none', suggestions: [] });
  assert.deepEqual(classifyModelSuggestions('', ['Volvo XC90']), { match: 'none', suggestions: [] });

  // 1) Exakter Treffer: erste Kaskadenstufe gewinnt, Ampel bleibt grün.
  {
    const { service, status, calls } = makeService([[guide(1, 'Dell Latitude 5420')]]);
    const result = await service.searchForDevice('Dell Latitude 5420');
    assert.equal(result.match, 'exact');
    assert.equal(result.query, 'Dell Latitude 5420');
    assert.equal(result.results.length, 1);
    assert.deepEqual(result.queries, ['Dell Latitude 5420']);
    assert.deepEqual(calls, ['Dell Latitude 5420']);
    assert.equal(status.get('guides').status, FeatureState.UP);
  }

  // 2) Kein exakter Treffer, aber breitere Kaskade liefert verwandtes Modell.
  {
    const { service, status, calls } = makeService([[], [guide(2, 'Volvo XC90')]]);
    const result = await service.searchForDevice('Volvo XC70');
    assert.equal(result.match, 'related');
    assert.equal(result.query, 'Volvo');
    assert.equal(result.results[0].subject, 'Volvo XC90');
    assert.deepEqual(result.queries, ['Volvo XC70', 'Volvo']);
    assert.deepEqual(calls, ['Volvo XC70', 'Volvo']);
    assert.equal(status.get('guides').status, FeatureState.UP, 'Fallback ist kein Dienstfehler');
  }

  // 3) Leer: alle Kaskadenschritte ohne Ergebnis, Ampel bleibt grün.
  {
    const { service, status, calls } = makeService([[], []]);
    const result = await service.searchForDevice('Nichts Da');
    assert.equal(result.match, 'none');
    assert.equal(result.query, null);
    assert.deepEqual(result.results, []);
    assert.deepEqual(calls, ['Nichts Da', 'Nichts']);
    assert.equal(status.get('guides').status, FeatureState.UP, 'Leerer Treffer ist kein Dienstfehler');
  }

  // 4) Echter API-/Netzfehler: weiterhin Fehlerzustand und Ampel rot.
  {
    const failure = new FeatureError('offline', { code: ErrorCode.NETWORK });
    const { service, status } = makeService([failure]);
    await assert.rejects(service.searchForDevice('Dell Latitude 5420'), failure);
    assert.equal(status.get('guides').status, FeatureState.DOWN);
  }
});

test('IfixitService: Live-Vorschläge über /suggest ohne Statusflackern', async () => {
  const status = new FeatureStatusStore([{ id: 'guides', label: 'iFixit' }]);
  const calls = [];
  const http = {
    getJson: async (url, options) => {
      calls.push({ url, signal: options?.signal });
      if (url.includes('/suggest/offline')) {
        throw new FeatureError('offline', { code: ErrorCode.NETWORK });
      }
      return {
        results: [
          { dataType: 'wiki', display_title: 'Volvo XC90 2018' },
          { dataType: 'wiki', display_title: '2002 - 2014 Volvo XC90' },
          { dataType: 'wiki', title: 'Volvo_XC90_2018' },
          { dataType: 'guide', display_title: 'Volvo XC90 Akku' },
          null,
        ],
      };
    },
  };
  const service = new IfixitService({ status, http });
  const signal = new AbortController().signal;

  assert.deepEqual(await service.suggestModels('V'), [], 'zu kurze Eingabe fragt nicht ab');
  assert.equal(calls.length, 0);

  const names = await service.suggestModels('  Volvo   XC70 ', { signal });
  assert.deepEqual(names, ['Volvo XC90 2018', '2002 - 2014 Volvo XC90']);
  assert.equal(calls.length, 1);
  assert.match(calls[0].url, /\/suggest\/Volvo%20XC70\?/);
  assert.match(calls[0].url, /doctypes=device/);
  assert.match(calls[0].url, /langid=de/);
  assert.match(calls[0].url, /fallbackToDefaultLanguage=true/);
  assert.equal(calls[0].signal, signal);
  assert.equal(status.get('guides').status, FeatureState.UNKNOWN, 'Vorschläge ändern die Ampel nicht');

  await assert.rejects(service.suggestModels('offline'), FeatureError);
  assert.equal(status.get('guides').status, FeatureState.UNKNOWN, 'Fehler bleibt im Fallback der UI');
});

test('ModelResolver: erkennt Modellcodes und löst bekannte Familien auf', () => {
  assert.equal(looksLikeModelCode('CUH-ZCT1E'), true);
  assert.equal(looksLikeModelCode('CUH ZCT1E'), true);
  assert.equal(looksLikeModelCode('CFI-ZCT1W'), true);
  assert.equal(looksLikeModelCode('A2890'), true);
  assert.equal(looksLikeModelCode('Dell Latitude 5420'), false);
  assert.equal(looksLikeModelCode('Volvo XC70'), false);
  assert.equal(looksLikeModelCode(''), false);

  assert.deepEqual(resolveModelFamily('CUH-ZCT1E'), {
    canonical: 'DualShock 4',
    label: 'DualShock 4 (PS4-Controller)',
    source: 'family',
  });
  assert.deepEqual(resolveModelFamily('CUH ZCT1E'), {
    canonical: 'DualShock 4',
    label: 'DualShock 4 (PS4-Controller)',
    source: 'family',
  });
  assert.deepEqual(resolveModelFamily('CFI-ZCT1W'), {
    canonical: 'DualSense',
    label: 'DualSense (PS5-Controller)',
    source: 'family',
  });
  assert.equal(resolveModelFamily('Dell Latitude 5420'), null);

  assert.equal(
    canonicalFromSuggestion({ title: 'DualShock_4', display_title: 'DualShock 4 CUH-ZCT1' }),
    'DualShock 4'
  );
  assert.equal(canonicalFromSuggestion({ title: 'CUH-ZCT1E' }), null);
});

test('Websuche: bestSearchTerm erhält Produktnamen und entfernt Modellcodes', () => {
  assert.equal(bestSearchTerm('iPhone 15 Pro Max – A2849'), 'iPhone 15 Pro Max');
  assert.equal(bestSearchTerm('iPhone 15 Pro Max - A2849'), 'iPhone 15 Pro Max');
  assert.equal(bestSearchTerm('Sony WH-1000XM5 – YY2954'), 'Sony WH-1000XM5');
  assert.equal(bestSearchTerm('Samsung Galaxy Watch6 Classic – SM-R960'), 'Samsung Galaxy Watch6 Classic');
  assert.equal(bestSearchTerm('Samsung Galaxy Watch6'), 'Samsung Galaxy Watch6');
  assert.equal(bestSearchTerm('GoPro HERO12 Black – CHDHX-121'), 'GoPro HERO12 Black');
  assert.equal(bestSearchTerm('Dyson V11 Absolute – SV14'), 'Dyson V11 Absolute');
  assert.equal(bestSearchTerm('Framework Laptop 13 – FRANB'), 'Framework Laptop 13');
  assert.equal(bestSearchTerm("De'Longhi Magnifica S – ECAM 22.110.B"), "De'Longhi Magnifica S");
  assert.equal(
    bestSearchTerm('MacBook Air 15" (M2, 2023) – A2941'),
    'MacBook Air 15" (M2, 2023)'
  );
  assert.equal(bestSearchTerm('iPhone 15 Pro Max A2849'), 'iPhone 15 Pro Max');
  assert.equal(bestSearchTerm(''), '');
  /* Client und Worker müssen denselben Suchbegriff bilden. */
  for (const input of [
    'iPhone 15 Pro Max – A2849',
    'Sony WH-1000XM5 – YY2954',
    'Samsung Galaxy Watch6 Classic – SM-R960',
    'MacBook Air 15" (M2, 2023) – A2941',
    "De'Longhi Magnifica S – ECAM 22.110.B",
  ]) {
    assert.equal(workerBestSearchTerm(input), bestSearchTerm(input), input);
  }
});

test('Websuche: bekannte Modellcode-Familie nutzt kanonischen Namen', async () => {
  const status = new FeatureStatusStore([{ id: 'websearch', label: 'Web-Suche' }]);
  const calls = [];
  const http = {
    getJson: async (url) => {
      calls.push(url);
      return { items: [{ title: 'DualSense', url: 'https://example.test' }] };
    },
  };
  const service = new WebSearchService({ status, http });
  const items = await service.search('CFI-ZCT1W');
  assert.equal(items.length, 1);
  assert.equal(calls[0], '/api/websearch?q=DualSense');
  assert.match(service.googleFallbackUrl('CUH-ZCT1E'), /DualShock%204%20Reparatur/);
});

test('IfixitService: Modellcodes werden dynamisch und per Familie aufgelöst', async () => {
  const dualShockGuide = {
    dataType: 'guide',
    guideid: 501,
    title: 'DualShock 4 Battery Replacement',
    subject: 'Battery',
    category: 'DualShock 4',
  };
  const dualSenseGuide = {
    dataType: 'guide',
    guideid: 502,
    title: 'DualSense Battery Replacement',
    subject: 'Battery',
    category: 'DualSense',
  };

  const makeCodeService = (suggestResults, searchMap) => {
    const status = new FeatureStatusStore([{ id: 'guides', label: 'iFixit' }]);
    const calls = [];
    const http = {
      getJson: async (url) => {
        calls.push(url);
        if (url.includes('/suggest/')) {
          const query = decodeURIComponent(url.match(/\/suggest\/([^?]+)/)[1]);
          return {
            results: typeof suggestResults === 'function' ? suggestResults(query) : suggestResults,
          };
        }
        const query = decodeURIComponent(url.match(/\/search\/([^?]+)/)[1]);
        return { results: searchMap(query) || [] };
      },
    };
    return { service: new IfixitService({ status, http }), status, calls };
  };

  // CUH-ZCT1E: direkte Suche liefert nur verwandte Treffer, `/suggest`
  // liefert den kanonischen Wiki-Titel „DualShock 4“.
  const cuh = makeCodeService(
    [{ dataType: 'wiki', title: 'DualShock_4', display_title: 'DualShock 4 CUH-ZCT1' }],
    (query) => (query === 'DualShock 4' ? [dualShockGuide] : [{
      ...dualShockGuide,
      title: 'DualShock 4 (CUH-ZCT1U) Battery Replacement',
      category: 'DualShock 4',
    }])
  );
  const cuhResult = await cuh.service.searchForDevice('CUH-ZCT1E');
  assert.equal(cuhResult.match, 'exact');
  assert.equal(cuhResult.canonical, 'DualShock 4');
  assert.equal(cuhResult.resolvedBy, 'ifixit');
  assert.equal(cuhResult.resolvedLabel, 'DualShock 4 (PS4-Controller)');
  assert.deepEqual(cuh.calls, [
    '/api/ifixit/search/CUH-ZCT1E?filter=guide&limit=15',
    '/api/ifixit/suggest/CUH-ZCT1E?doctypes=device&langid=de&fallbackToDefaultLanguage=true',
    '/api/ifixit/search/DualShock%204?filter=guide&limit=15',
  ]);

  // CFI-ZCT1W: iFixit kennt den Code nicht; Familienregel → DualSense.
  const cfi = makeCodeService([], (query) => (query === 'DualSense' ? [dualSenseGuide] : []));
  const cfiResult = await cfi.service.searchForDevice('CFI-ZCT1W');
  assert.equal(cfiResult.match, 'exact');
  assert.equal(cfiResult.canonical, 'DualSense');
  assert.equal(cfiResult.resolvedBy, 'family');
  assert.equal(cfiResult.resolvedLabel, 'DualSense (PS5-Controller)');
  assert.deepEqual(cfi.calls, [
    '/api/ifixit/search/CFI-ZCT1W?filter=guide&limit=15',
    '/api/ifixit/suggest/CFI-ZCT1W?doctypes=device&langid=de&fallbackToDefaultLanguage=true',
    '/api/ifixit/search/DualSense?filter=guide&limit=15',
  ]);

  // Live-Vorschläge nutzen bei leerer iFixit-Antwort dieselbe Familienregel.
  const suggestions = makeCodeService([], () => []);
  assert.deepEqual(await suggestions.service.suggestModels('CFI-ZCT1W'), ['DualSense']);
});

test('IfixitService: Worker-Proxy zuerst, direkter Fallback nur bei fehlendem Proxy', async () => {
  const status = new FeatureStatusStore([{ id: 'guides', label: 'iFixit' }]);
  const urls = [];
  const http = {
    getJson: async (url) => {
      urls.push(url);
      if (url.startsWith('/api/ifixit/')) {
        throw new FeatureError('Antwort ist kein gültiges JSON', {
          code: ErrorCode.INVALID_RESPONSE,
          httpStatus: 200,
        });
      }
      return {
        results: [
          {
            dataType: 'guide',
            guideid: 1,
            title: 'Dell Latitude 5420 Battery Replacement',
            subject: 'Battery',
            category: 'Dell Latitude 5420',
          },
        ],
      };
    },
  };
  const service = new IfixitService({ status, http });

  const result = await service.searchForDevice('Dell Latitude 5420');
  assert.equal(result.match, 'exact');
  assert.deepEqual(urls, [
    '/api/ifixit/search/Dell%20Latitude%205420?filter=guide&limit=15',
    'https://www.ifixit.com/api/2.0/search/Dell%20Latitude%205420?filter=guide&limit=15',
  ]);
  assert.equal(status.get('guides').status, FeatureState.UP);
});

test('ToastService: Anzeige, Ablauf und Aufräumen', async () => {
  const toast = new ToastService({ durationMs: 10 });
  assert.equal(toast.getSnapshot(), null);

  toast.show('Hallo');
  assert.equal(toast.getSnapshot(), 'Hallo');
  await new Promise((resolve) => setTimeout(resolve, 25));
  assert.equal(toast.getSnapshot(), null);

  toast.show('Nochmal');
  toast.destroy();
  assert.equal(toast.getSnapshot(), 'Nochmal');
});
