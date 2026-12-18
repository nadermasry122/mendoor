import test from 'node:test';
import assert from 'node:assert/strict';
import { HealthChecker, handleHealth } from '../functions/health.js';

/* Stub-Fetch: antwortet je Host unterschiedlich, ohne Netz. */
function makeFetch(routes) {
  const calls = [];
  const fetchImpl = async (url) => {
    calls.push(String(url));
    const handler = routes[new URL(url).host];
    if (!handler) return new Response('{}', { status: 200 });
    return handler(String(url));
  };
  return { fetchImpl, calls };
}

const secret = (value) => ({ get: async () => value });

test('HealthChecker: billige Erreichbarkeitsprüfungen je Quelle', async () => {
  const { fetchImpl, calls } = makeFetch({
    'www.ifixit.com': () => new Response('{}', { status: 200 }),
    'www.wikidata.org': () => new Response('{}', { status: 503 }),
    'archive.org': () => {
      const error = new Error('The operation was aborted due to timeout');
      error.name = 'TimeoutError';
      throw error;
    },
  });

  let tick = 0;
  const checker = new HealthChecker(
    {
      AI: { run: async () => ({}) },
      TAVILY_API_KEY: secret('tavily-key'),
      GOOGLE_VISION_API_KEY: secret(''),
    },
    { fetchImpl, now: () => (tick += 5) }
  );

  const report = await checker.run();

  assert.equal(report.features.guides.status, 'up');
  assert.equal(report.features.specs.status, 'down');
  assert.equal(report.features.specs.reason, 'HTTP 503');
  assert.equal(report.features.archive.status, 'down');
  assert.equal(report.features.archive.reason, 'Zeitüberschreitung');
  assert.equal(report.features.websearch.status, 'up');
  assert.equal(report.features.vision.status, 'down');
  assert.match(report.features.vision.reason, /Cloud Vision nicht konfiguriert/);
  assert.equal(report.features.ai.status, 'up');

  // Nur die drei echten Quellen werden angefragt (keine Kontingent-Kosten).
  assert.equal(calls.length, 3);
  assert.ok(calls.some((url) => url.includes('ifixit.com')));
  assert.ok(calls.some((url) => url.includes('wikidata.org')));
  assert.ok(calls.some((url) => url.includes('archive.org')));

  assert.equal(checker.probes.length, 6);
});

test('HealthChecker: fehlende Bindings werden als Ausfall gemeldet', async () => {
  const { fetchImpl } = makeFetch({});
  const checker = new HealthChecker({}, { fetchImpl });

  const report = await checker.run();
  assert.equal(report.features.websearch.status, 'down');
  assert.match(report.features.websearch.reason, /Tavily nicht gebunden/);
  assert.equal(report.features.vision.status, 'down');
  assert.equal(report.features.ai.status, 'down');
  assert.match(report.features.ai.reason, /Workers AI nicht gebunden/);
});

test('handleHealth: JSON-Antwort mit CORS, optional ohne Cache', async () => {
  const { fetchImpl } = makeFetch({});
  const originalFetch = globalThis.fetch;
  globalThis.fetch = fetchImpl;
  try {
    const response = await handleHealth(
      new Request('https://mendoor.example/api/health'),
      { AI: { run: async () => ({}) }, TAVILY_API_KEY: secret('k'), GOOGLE_VISION_API_KEY: secret('k') },
      {}
    );

    assert.equal(response.status, 200);
    assert.equal(response.headers.get('Access-Control-Allow-Origin'), '*');
    const data = await response.json();
    assert.equal(data.version, 1);
    assert.equal(data.cached, false);
    assert.equal(Object.keys(data.features).length, 6);
    assert.ok(data.checkedAt);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
