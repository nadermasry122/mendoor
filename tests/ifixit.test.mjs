import test from 'node:test';
import assert from 'node:assert/strict';
import { handleIfixit } from '../functions/ifixit.js';
import { ifixitHeaders, readSecret } from '../functions/secrets.js';
import { HealthChecker } from '../functions/health.js';

const secret = (value) => ({ get: async () => value });

function withFetchStub(handler, fn) {
  const original = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url, init = {}) => {
    calls.push({ url: String(url), init });
    return handler(String(url), init);
  };
  return Promise.resolve(fn(calls)).finally(() => {
    globalThis.fetch = original;
  });
}

test('readSecret: Secrets-Store-Binding und String-Binding', async () => {
  assert.equal(await readSecret(secret(' abc ')), 'abc');
  assert.equal(await readSecret('xyz'), 'xyz');
  assert.equal(await readSecret({ value: 'plain' }), 'plain');
  assert.equal(await readSecret(null), '');
  assert.equal(await readSecret(secret('')), '');
});

test('ifixtHeaders: Authorization nur bei gebundenem Schlüssel', async () => {
  assert.deepEqual(await ifixitHeaders({}), { Accept: 'application/json' });
  assert.deepEqual(await ifixitHeaders({ IFIXIT_API_KEY: secret('key-1') }), {
    Accept: 'application/json',
    Authorization: 'Bearer key-1',
  });
  assert.deepEqual(await ifixitHeaders({ IFIXIT_API_KEY: 'key-2' }), {
    Accept: 'application/json',
    Authorization: 'Bearer key-2',
  });
});

test('iFixit-Proxy: leitet erlaubte Pfade mit Schlüssel weiter', async () => {
  await withFetchStub(
    () =>
      new Response(JSON.stringify({ results: [{ guideid: 1 }] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      }),
    async (calls) => {
      const env = { IFIXIT_API_KEY: secret('my-key') };
      const response = await handleIfixit(
        new Request(
          'https://mendoor.example/api/ifixit/search/Dell%20Latitude%205420?filter=guide&limit=5&evil=1'
        ),
        env
      );

      assert.equal(response.status, 200);
      assert.equal(response.headers.get('Access-Control-Allow-Origin'), '*');
      assert.deepEqual(await response.json(), { results: [{ guideid: 1 }] });
      assert.equal(calls.length, 1);
      assert.equal(
        calls[0].url,
        'https://www.ifixit.com/api/2.0/search/Dell%20Latitude%205420?filter=guide&limit=5'
      );
      assert.equal(calls[0].init.headers.Authorization, 'Bearer my-key');
      assert.equal(calls[0].init.method, 'GET');
    }
  );
});

test('iFixit-Proxy: Suggest-Parameter, Guides und Validierung', async () => {
  await withFetchStub(
    () => new Response('{"results":[]}', { status: 200 }),
    async (calls) => {
      const env = { IFIXIT_API_KEY: 'plain-key' };
      const suggest = await handleIfixit(
        new Request(
          'https://mendoor.example/api/ifixit/suggest/Volvo%20XC70?doctypes=device&langid=de&fallbackToDefaultLanguage=true'
        ),
        env
      );
      assert.equal(suggest.status, 200);
      assert.equal(
        calls[0].url,
        'https://www.ifixit.com/api/2.0/suggest/Volvo%20XC70?doctypes=device&langid=de&fallbackToDefaultLanguage=true'
      );

      const guide = await handleIfixit(
        new Request('https://mendoor.example/api/ifixit/guides/111?langid=de'),
        env
      );
      assert.equal(guide.status, 200);
      assert.equal(calls[1].url, 'https://www.ifixit.com/api/2.0/guides/111?langid=de');

      const badPath = await handleIfixit(
        new Request('https://mendoor.example/api/ifixit/guides/not-a-number'),
        env
      );
      assert.equal(badPath.status, 404);

      const post = await handleIfixit(
        new Request('https://mendoor.example/api/ifixit/search/iphone', { method: 'POST' }),
        env
      );
      assert.equal(post.status, 405);
      assert.equal(calls.length, 2);
    }
  );
});

test('iFixit-Proxy: ohne Schlüssel anonym, Upstream-Fehler und Netzfehler sauber', async () => {
  await withFetchStub(
    () => new Response('{"error":"unauthorized"}', { status: 401 }),
    async (calls) => {
      const response = await handleIfixit(
        new Request('https://mendoor.example/api/ifixit/search/iphone?filter=guide'),
        {}
      );
      assert.equal(response.status, 401);
      assert.equal(calls[0].init.headers.Authorization, undefined);
      assert.equal((await response.json()).error, 'unauthorized');
    }
  );

  await withFetchStub(
    () => {
      throw new Error('offline');
    },
    async () => {
      const response = await handleIfixit(
        new Request('https://mendoor.example/api/ifixit/search/iphone'),
        { IFIXIT_API_KEY: secret('k') }
      );
      assert.equal(response.status, 502);
      assert.equal((await response.json()).error, 'iFixit unreachable');
    }
  );
});

test('HealthChecker: iFixit-Probe sendet den gebundenen Schlüssel mit', async () => {
  const captured = [];
  const fetchImpl = async (url, init) => {
    captured.push({ url: String(url), headers: init.headers });
    return new Response('{}', { status: 200 });
  };
  const checker = new HealthChecker(
    {
      IFIXIT_API_KEY: secret('health-key'),
      TAVILY_API_KEY: secret('t'),
      GOOGLE_VISION_API_KEY: secret('v'),
      AI: { run: async () => ({}) },
    },
    { fetchImpl }
  );
  await checker.run();

  const ifixit = captured.find((call) => call.url.includes('ifixit.com'));
  assert.ok(ifixit);
  assert.equal(ifixit.headers.Authorization, 'Bearer health-key');
  assert.ok(ifixit.url.includes('filter=guide'));
});
