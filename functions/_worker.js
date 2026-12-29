// mendooR Worker – routes /api/* to serverless functions, everything else to static files.
// Requires Secrets Store bindings named GOOGLE_VISION_API_KEY, TAVILY_API_KEY and IFIXIT_API_KEY (see wrangler.jsonc).
// KI-Assistenz: fragebezogener Reparaturassistent (ADR D9).

import { searchArchiveItems, searchWebItems } from './sources.js';
import { handleAi } from './ai.js';
import { lookupDeviceSpecs } from './specs.js';
import { handleHealth } from './health.js';
import { handleIfixit } from './ifixit.js';
import { CORS, json } from './http.js';

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);

    // ── CORS preflight ──
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: CORS });
    }

    // ── Legacy-MVP-Umschaltung per Query-Parameter ──
    // Beispiele: /?version=legacy · /?legacy=1 · /?utm_content=legacy
    // Leitet – unter Beibehaltung der Parameter – auf die statische
    // Altversion unter /legacy/ um. So lassen sich beide MVPs über eine
    // einzige Live-URL zeigen. Direktaufrufe von /legacy/ bleiben unberührt.
    if (url.pathname === '/' && wantsLegacy(url)) {
      const target = new URL('/legacy/', url);
      target.search = url.search;
      return Response.redirect(target.toString(), 302);
    }

    // ── Health check ──
    if (url.pathname === '/api/ping') {
      return json({
        status: 'ok',
        message: 'mendooR API is live',
        timestamp: new Date().toISOString()
      });
    }

    // ── Cloud Vision proxy ──
    if (url.pathname === '/api/vision') {
      return handleVision(request, env);
    }

    // ── Internet Archive manual/documentation search ──
    if (url.pathname === '/api/archive') {
      return handleArchive(request);
    }

    // ── Tavily web search (trusted-domain articles) ──
    if (url.pathname === '/api/websearch') {
      return handleWebSearch(request, env);
    }

    // ── iFixit-Proxy (API-Schlüssel bleibt serverseitig) ──
    if (url.pathname.startsWith('/api/ifixit/')) {
      return handleIfixit(request, env);
    }

    // ── RAG + Workers AI assistance (ADR D9) ──
    if (url.pathname === '/api/ai') {
      return handleAi(request, env);
    }

    // ── Wikidata-Gerätedaten (ADR D10, Stufe 2) ──
    if (url.pathname === '/api/specs') {
      return handleSpecs(request);
    }

    // ── Statusampel aller Remote-Quellen (FeatureMonitor) ──
    if (url.pathname === '/api/health') {
      return handleHealth(request, env, ctx);
    }

    // ── Everything else → static files ──
    return serveAssetOrApp(request, url, env);
  }
};

/* Auslieferung der statischen Dateien inklusive SPA-Fallback.
 *
 * Client-Routen wie /device/iphone-14-pro/repairguides sind echte Pfade
 * (ADR C11). Existiert dafür keine Datei, liefert der Worker die
 * index.html — sonst würden Deep-Links und Reloads mit 404 enden.
 *
 * Wichtig: Die Asset-Schicht antwortet auf unbekannte Pfade nicht
 * zuverlässig mit 404, sondern teils mit einer Weiterleitung auf "/".
 * Live beobachtet: /scanner → 307 → /, womit jeder Deep-Link und jedes
 * Reload auf der Startseite landete. Deshalb gilt hier: nur ein echtes
 * 2xx ist ein Asset-Treffer, alles andere bekommt die App-Shell.
 *
 * Ausnahme 304: Der Browser fragt zwischengespeicherte Dateien mit
 * If-None-Match/If-Modified-Since erneut an (Assets sind auf
 * `must-revalidate` gesetzt). Ein 304 ist ein Treffer — die Datei liegt
 * bereits im Cache. Wird er als "Miss" behandelt, bekommt der Browser
 * stattdessen HTML für ein Bild (bzw. eine Weiterleitung) und zeigt
 * nur noch den Alt-Text. Genau das passierte beim Zurückkehren auf die
 * Startseite: /hero.jpg → 304 → App-Shell.
 */
async function serveAssetOrApp(request, url, env) {
  const response = await env.ASSETS.fetch(request);
  if (response.ok || response.status === 304) return response;

  if (request.method !== 'GET' && request.method !== 'HEAD') return response;

  /* App-Shell immer als frischen 200-Treffer holen: `/` statt
     `/index.html`, weil die Asset-Schicht /index.html auf / umleitet,
     und ohne die bedingten Header des ursprünglichen Requests — sonst
     beantwortet sie auch die Shell mit 304/307. */
  const headers = new Headers(request.headers);
  headers.delete('If-None-Match');
  headers.delete('If-Modified-Since');

  const shellUrl = new URL('/', url);
  const shellRequest = new Request(shellUrl.toString(), { method: request.method, headers });
  const shell = await env.ASSETS.fetch(shellRequest);

  return shell.ok ? shell : response;
}

/* Legacy-MVP-Umschaltung: erkennt u. a. ?version=legacy, ?legacy=1,
   ?utm_content=legacy oder ?utm_campaign=old (siehe fetch-Routing oben). */
const LEGACY_PARAM_KEYS = [
  'version', 'legacy', 'mvp', 'view',
  'utm_content', 'utm_campaign', 'utm_source', 'utm_term'
];
function wantsLegacy(url) {
  for (const key of LEGACY_PARAM_KEYS) {
    const value = url.searchParams.get(key);
    if (value && /^(legacy|old|alt|v1|1)$/i.test(value.trim())) return true;
  }
  return false;
}

/*
  NOTE — Reddit API integration removed 2026-07.
  Reddit's Responsible Builder Policy closed self-service API
  registration; server-side requests without an approved OAuth
  token are rejected with HTTP 403, including from this Worker
  (Cloudflare's datacenter IP ranges are filtered regardless of
  request correctness). See documentation in app.js for the
  link-out replacement (renderCommunityCards / openSubreddit).
  Wayback Machine is not a workaround: Reddit separately blocked
  archive.org from indexing post detail pages and comments.
  Source: support.reddithelp.com/hc/en-us/articles/42728983564564
*/

/* ══════════════════════════════════════════════
   /api/vision – proxies a Base64 image to Google
   Cloud Vision and returns a cleaned result set.
   Body:  { "image": "<base64-without-prefix>" }
   ══════════════════════════════════════════════ */
async function handleVision(request, env) {
  if (request.method !== 'POST') {
    return json({ error: 'Method not allowed. Use POST.' }, 405);
  }

  // Debug flag: ?debug=1 returns the raw Vision response for inspection
  const url = new URL(request.url);
  const debug = url.searchParams.get('debug') === '1';

  // Parse body
  let body;
  try {
    body = await request.json();
  } catch {
    return json({ error: 'Invalid JSON body' }, 400);
  }

  const image = body && body.image;
  if (!image || typeof image !== 'string') {
    return json({ error: 'Missing "image" field (Base64 string expected)' }, 400);
  }

  // Read the secret from the Secrets Store binding
  let apiKey;
  try {
    apiKey = await env.GOOGLE_VISION_API_KEY.get();
  } catch (err) {
    return json({ error: 'API key not configured', detail: err.message }, 500);
  }
  if (!apiKey) {
    return json({ error: 'API key empty' }, 500);
  }

  // Build Google Cloud Vision request
  const visionUrl = `https://vision.googleapis.com/v1/images:annotate?key=${apiKey}`;
  const visionBody = {
    requests: [{
      image: { content: image },
      features: [
        { type: 'DOCUMENT_TEXT_DETECTION', maxResults: 1 }
      ]
      // No languageHints — Google's own documentation is explicit that an
      // empty value gives the BEST results, since it enables full automatic
      // language detection. DOCUMENT_TEXT_DETECTION (used here) auto-detects
      // the complete set of supported languages on its own; a hardcoded
      // hint list would only narrow that down and risk actively hurting
      // detection for any device outside the listed languages — the
      // opposite of what a worldwide-usable scanner needs.
      // Source: docs.cloud.google.com/vision/docs/ocr
    }]
  };

  let visionResp;
  try {
    visionResp = await fetch(visionUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(visionBody)
    });
  } catch (err) {
    return json({ error: 'Vision API unreachable', detail: err.message }, 502);
  }

  if (!visionResp.ok) {
    const errText = await visionResp.text().catch(() => '');
    return json({ error: `Vision API error ${visionResp.status}`, detail: errText.slice(0, 500) }, visionResp.status);
  }

  const data = await visionResp.json().catch(() => null);
  if (!data || !Array.isArray(data.responses) || !data.responses[0]) {
    return json({ error: 'Empty Vision response', raw: data }, 502);
  }

  const r = data.responses[0];
  if (r.error) {
    return json({ error: 'Vision returned error', detail: r.error.message || 'unknown', raw: r }, 502);
  }

  // ── Debug mode: return the complete raw response ──
  if (debug) {
    return json({
      debug: true,
      imageBytes: image.length,
      hasFullTextAnnotation: !!r.fullTextAnnotation,
      hasTextAnnotations: Array.isArray(r.textAnnotations) && r.textAnnotations.length > 0,
      fullText: r.fullTextAnnotation?.text || null,
      textAnnotations: (r.textAnnotations || []).slice(0, 20).map(t => ({
        description: t.description,
        locale: t.locale
      })),
      rawResponse: r
    });
  }

  // ── Normal mode: bereinigte Antwort für die App ──
  const fullText = (r.fullTextAnnotation && r.fullTextAnnotation.text) || '';
  const words = [];

  const pages = (r.fullTextAnnotation && r.fullTextAnnotation.pages) || [];
  for (const page of pages) {
    for (const block of (page.blocks || [])) {
      for (const paragraph of (block.paragraphs || [])) {
        for (const word of (paragraph.words || [])) {
          const text = (word.symbols || []).map(s => s.text || '').join('');
          if (!text) continue;
          words.push({
            text,
            confidence: Math.round(((word.confidence ?? 0)) * 100)
          });
        }
      }
    }
  }

  return json({
    text: fullText.trim(),
    words,
    provider: 'google-cloud-vision'
  });
}

/* Helper: JSON-Antwort liegt in http.js (mit CORS-Headern). */

/* ══════════════════════════════════════════════
   /api/specs – technische Gerätedaten aus Wikidata

   Warum Wikidata: offene, CC0-lizenzierte Strukturdaten mit Masse,
   Abmessungen, Erscheinungsjahr und Hersteller. Kein Schlüssel, keine
   Registrierung, keine Nutzungsgrenze für diesen Umfang. Der Worker
   cached 24 h, damit wiederholte Scans desselben Geräts Wikidata nicht
   belasten (die API bittet ausdrücklich um Zurückhaltung).

   Query: /api/specs?q=iPhone+14+Pro
   Antwort: { query, found, specs, candidates }
   ══════════════════════════════════════════════ */
async function handleSpecs(request) {
  const url = new URL(request.url);
  const q = (url.searchParams.get('q') || '').trim();

  if (!q) {
    return json({ error: 'Missing query parameter "q"' }, 400);
  }

  try {
    const result = await lookupDeviceSpecs(q);
    return json(result);
  } catch (err) {
    return json({ error: err.message || 'Wikidata error', query: q, found: false }, 502);
  }
}

/* ══════════════════════════════════════════════
   /api/archive – searches the Internet Archive's
   "texts" collection for scanned manuals and product
   documentation matching a device name.

   Unlike Reddit, archive.org runs a genuinely open,
   documented, no-auth search API intended for exactly
   this kind of use. It has no CORS headers though, so
   the browser can't call it directly — that's the only
   reason this goes through the Worker, not a usage
   restriction on Archive.org's side.

   Docs: https://archive.org/help/aboutsearch.htm
   Query:  /api/archive?q=iPhone+14+Pro
   ══════════════════════════════════════════════ */
async function handleArchive(request) {
  const url = new URL(request.url);
  const q = (url.searchParams.get('q') || '').trim();

  if (!q) {
    return json({ error: 'Missing query parameter "q"' }, 400);
  }

  try {
    const items = await searchArchiveItems(q);
    return json({ query: q, count: items.length, items });
  } catch (err) {
    return json(
      { error: err.message || 'Archive.org error', detail: err.detail },
      err.status || 502
    );
  }
}

/* ══════════════════════════════════════════════
   /api/websearch – proxies a query to Tavily,
   restricted server-side to a curated list of
   trusted German tech/repair domains.

   Why Tavily: Google's Custom Search JSON API is
   closed to new customers (retires 2027-01-01); its
   suggested successor, Vertex AI Search, bills from
   the first query with no free tier at all. A public
   SearXNG instance was tested and returned 403 — most
   public instances disable their JSON API specifically
   to block automated callers, the same wall Reddit's
   API hit. Tavily's free plan (1,000 searches/month,
   renews monthly, no card required at signup) was the
   only option found that can't silently start billing
   the account — see docs.tavily.com/documentation/api-reference/endpoint/search.

   Query:  /api/websearch?q=iPhone+14+Pro
   ══════════════════════════════════════════════ */
async function handleWebSearch(request, env) {
  const url = new URL(request.url);
  const q = (url.searchParams.get('q') || '').trim();

  if (!q) {
    return json({ error: 'Missing query parameter "q"' }, 400);
  }

  try {
    const items = await searchWebItems(q, env);
    return json({ query: q, count: items.length, items });
  } catch (err) {
    return json(
      { error: err.message || 'Tavily error', detail: err.detail },
      err.status || 502
    );
  }
}
