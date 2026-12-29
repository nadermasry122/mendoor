import { json } from './http.js';
import { ifixitHeaders, readSecret } from './secrets.js';

/* ══════════════════════════════════════════════════════════════
   /api/health — Ampel aller Remote-Quellen des MVP
   ──────────────────────────────────────────────────────────────
   Die Prüfungen sind bewusst billig und verbrauchen kein Kontingent:

     guides    GET  iFixit-Suche (limit=1)
     specs     GET  Wikidata-Suche (limit=1)
     archive   GET  archive.org advancedsearch (rows=0)
     websearch     Tavily-Schlüssel gebunden
     ai            Workers-AI-Binding vorhanden
     vision        Cloud-Vision-Schlüssel gebunden

   Tavily und Workers AI haben keinen kostenlosen Ping; ein echter
   Such-/KI-Aufruf würde bei jedem Scan Kontingent verbrauchen. Deshalb
   prüfen diese beiden ihre Konfiguration — die tatsächliche Erreich-
   barkeit zeigt sich bei der ersten echten Nutzung (und die Ampel
   korrigiert sich dann automatisch).

   Das Ergebnis wird 60 s in der Cache API gehalten, damit wiederholte
   Scans nicht jedes Mal alle Quellen anfragen. `?refresh=1` umgeht
   den Cache (Button „Erneut prüfen“).
   ══════════════════════════════════════════════════════════════ */

const CACHE_KEY = 'https://mendoor.internal/api/health/v1';
const CACHE_TTL_SECONDS = 60;
const PROBE_TIMEOUT_MS = 2500;

/* Einzelne Prüfung: ID + auszuführende Funktion. */
class HealthProbe {
  constructor(id, check) {
    this.id = id;
    this.check = check;
  }
}

export class HealthChecker {
  #env;
  #fetchImpl;
  #now;

  constructor(env, { fetchImpl = (input, init) => fetch(input, init), now = () => Date.now() } = {}) {
    this.#env = env || {};
    this.#fetchImpl = fetchImpl;
    this.#now = now;
  }

  get probes() {
    return [
      new HealthProbe('guides', async () =>
        this.#getJson(
          'https://www.ifixit.com/api/2.0/search/iphone?filter=guide&limit=1',
          await ifixitHeaders(this.#env)
        )
      ),
      new HealthProbe('specs', () =>
        this.#getJson(
          'https://www.wikidata.org/w/api.php?action=wbsearchentities&format=json&limit=1' +
            '&type=item&language=de&uselang=de&search=iphone'
        )
      ),
      new HealthProbe('archive', () =>
        this.#getJson(
          'https://archive.org/advancedsearch.php?q=manual&fl%5B%5D=identifier&rows=0&output=json'
        )
      ),
      new HealthProbe('websearch', () => this.#requireSecret('TAVILY_API_KEY', 'Tavily')),
      new HealthProbe('vision', () => this.#requireSecret('GOOGLE_VISION_API_KEY', 'Cloud Vision')),
      new HealthProbe('ai', () => this.#requireAiBinding()),
    ];
  }

  async run() {
    const started = this.#now();
    const entries = await Promise.all(
      this.probes.map(async (probe) => [probe.id, await this.#runProbe(probe)])
    );

    return {
      version: 1,
      checkedAt: new Date(this.#now()).toISOString(),
      durationMs: this.#now() - started,
      features: Object.fromEntries(entries),
    };
  }

  async #runProbe(probe) {
    const started = this.#now();
    try {
      await probe.check();
      return { status: 'up', reason: null, latencyMs: this.#now() - started };
    } catch (error) {
      return { status: 'down', reason: this.#reason(error), latencyMs: this.#now() - started };
    }
  }

  async #getJson(url, extraHeaders = {}) {
    const response = await this.#fetchImpl(url, {
      method: 'GET',
      headers: {
        Accept: 'application/json',
        /* Wikimedia verlangt einen aussagekräftigen User-Agent (sonst 403). */
        'User-Agent': 'mendooR/1.0 (student project)',
        ...extraHeaders,
      },
      signal: AbortSignal.timeout(PROBE_TIMEOUT_MS),
    });
    if (!response || !response.ok) {
      throw new Error(`HTTP ${response ? response.status : '?'}`);
    }
    return response;
  }

  async #requireSecret(binding, label) {
    const store = this.#env[binding];
    if (!store) throw new Error(`${label} nicht gebunden`);
    const secret = await readSecret(store);
    if (!secret) throw new Error(`${label} nicht konfiguriert`);
    return secret;
  }

  async #requireAiBinding() {
    if (!this.#env.AI || typeof this.#env.AI.run !== 'function') {
      throw new Error('Workers AI nicht gebunden');
    }
    return true;
  }

  #reason(error) {
    if (!error) return 'unbekannter Fehler';
    if (error.name === 'TimeoutError' || error.name === 'AbortError') return 'Zeitüberschreitung';
    return String(error.message || 'nicht erreichbar').slice(0, 80);
  }
}

function cacheStore() {
  try {
    return typeof caches !== 'undefined' && caches.default ? caches.default : null;
  } catch {
    return null;
  }
}

export async function handleHealth(request, env, ctx) {
  const url = new URL(request.url);
  const force = url.searchParams.get('refresh') === '1';
  const cache = cacheStore();

  if (cache && !force) {
    const hit = await cache.match(CACHE_KEY);
    if (hit) return hit;
  }

  const report = await new HealthChecker(env).run();
  const response = json({ ...report, cached: false }, 200, {
    'Cache-Control': `public, max-age=${CACHE_TTL_SECONDS}`,
  });

  if (cache) ctx?.waitUntil?.(cache.put(CACHE_KEY, response.clone()));
  return response;
}
