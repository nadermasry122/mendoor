import { RemoteService } from './BaseService.js';
import { ErrorCode } from '../FeatureError.js';
import { buildQueryCascade, classifyGuideMatches, normalizeSearchTerm } from '../../lib/search.js';
import {
  canonicalFromSuggestion,
  looksLikeModelCode,
  resolveModelFamily,
} from '../../lib/modelResolver.js';

const IFIXIT_API = 'https://www.ifixit.com/api/2.0';
const IFIXIT_PROXY = '/api/ifixit';

/*
 * IfixitService — Reparaturanleitungen.
 *
 * Der Normalfall läuft über den Worker-Proxy (/api/ifixit/*), damit der
 * iFixit-API-Schlüssel niemals im Browser landet. Fehlt der Proxy (z. B.
 * lokaler Vite-Dev oder älterer Worker), fällt der Dienst sauber auf die
 * direkte öffentliche API zurück – solange iFixit anonyme Aufrufe erlaubt.
 * Fällt iFixit aus, bleiben Archiv, Websuche, KI und lokale Bereiche nutzbar.
 */
function shouldFallbackToDirect(error) {
  if (!error) return false;
  if (error.code === ErrorCode.INVALID_RESPONSE) return true;
  return [404, 405, 501].includes(error.httpStatus);
}
export class IfixitService extends RemoteService {
  #resolveCache = new Map();

  constructor(deps) {
    super({ id: 'guides', label: 'iFixit', ...deps });
  }

  /*
   * Kaskade von spezifisch zu breit — liefert, sobald etwas kommt.
   * Die Kaskade selbst bleibt unverändert; ergänzt wird nur die
   * Auswertung, ob die gefundenen Treffer exakt zur Eingabe passen.
   * Modellcodes werden zusätzlich dynamisch (iFixit `/suggest`) bzw.
   * über kleine Familienregeln auf einen kanonischen Gerätenamen
   * aufgelöst, wenn die direkte Suche nicht exakt genug ist.
   */
  searchForDevice(device) {
    return this.run('Anleitungssuche', async () => {
      const direct = await this.#searchCascade(device);
      if (direct.match === 'exact') return direct;

      const resolved = await this.resolveDeviceName(device);
      if (resolved && normalizeSearchTerm(resolved.canonical) !== normalizeSearchTerm(device)) {
        const canonicalSearch = await this.#searchCascade(resolved.canonical);
        if (canonicalSearch.results.length > 0) {
          return {
            ...canonicalSearch,
            match: classifyGuideMatches(resolved.canonical, canonicalSearch.results),
            originalDevice: device,
            canonical: resolved.canonical,
            resolvedLabel: resolved.label || resolved.canonical,
            resolvedBy: resolved.source,
          };
        }
      }

      return direct;
    });
  }

  async #searchCascade(device) {
    const cascade = buildQueryCascade(device);
    const queries = [];
    for (const query of cascade) {
      queries.push(query);
      const results = await this.#search(query);
      if (results.length > 0) {
        return {
          match: classifyGuideMatches(device, results),
          query,
          queries,
          results,
        };
      }
    }
    return { match: 'none', query: null, queries, results: [] };
  }

  /* Guide-Detail: erst deutsche Fassung, sonst Ausgangssprache. */
  getGuide(guideId) {
    return this.run('Anleitungsdetail', async () => {
      let guide = null;
      try {
        guide = await this.#fetch(`/guides/${guideId}?langid=de`);
      } catch {
        /* Fallback auf die Ausgangssprache (unten) */
      }
      if (guide) return guide;
      return this.#fetch(`/guides/${guideId}?useSourceLang=1`);
    });
  }

  /*
   * Live-Vorschläge für die Modell-Eingabe (offizieller /suggest-Endpunkt).
   * Bewusst ohne `run()`: Tippen soll die Feature-Ampel nicht flackern
   * lassen; Fehler werden von der UI als nicht-blockierender Fallback
   * behandelt. Die Gerätebezeichnungen kommen dynamisch aus iFixit.
   */
  async suggestModels(query, { signal } = {}) {
    const clean = typeof query === 'string' ? query.trim().replace(/\s+/g, ' ') : '';
    if (clean.length < 2) return [];

    const results = await this.#fetchSuggestRaw(clean, { timeoutMs: 6000, signal });

    const names = [];
    const seen = new Set();
    for (const result of results) {
      if (!result || (result.dataType !== 'wiki' && result.dataType !== 'device')) continue;
      const name = String(result.display_title || result.title || '').replace(/\s+/g, ' ').trim();
      const key = normalizeSearchTerm(name);
      if (!key || seen.has(key)) continue;
      seen.add(key);
      names.push(name);
      if (names.length >= 6) break;
    }

    if (names.length === 0) {
      const family = resolveModelFamily(clean);
      if (family) return [family.canonical];
    }

    return names;
  }

  /*
   * Löst einen Modellcode in einen kanonischen Gerätenamen auf.
   * Reihenfolge: dynamisch über iFixit `/suggest`, danach kleine
   * Familienregeln für Codes, die iFixit nicht indexiert.
   * Fehler der optionalen Auflösung dürfen die Suche nicht abbrechen.
   */
  async resolveDeviceName(device, { signal } = {}) {
    const clean = typeof device === 'string' ? device.trim().replace(/\s+/g, ' ') : '';
    if (!looksLikeModelCode(clean)) return null;

    const cacheKey = normalizeSearchTerm(clean);
    if (this.#resolveCache.has(cacheKey)) return this.#resolveCache.get(cacheKey);

    let resolved = null;
    try {
      const results = await this.#fetchSuggestRaw(clean, { timeoutMs: 6000, signal });
      for (const result of results) {
        if (!result || (result.dataType !== 'wiki' && result.dataType !== 'device')) continue;
        const canonical = canonicalFromSuggestion(result);
        if (!canonical || normalizeSearchTerm(canonical) === cacheKey) continue;
        const family = resolveModelFamily(clean);
        resolved = {
          canonical,
          label: family ? family.label : canonical,
          source: 'ifixit',
          candidate: String(result.display_title || result.title || '').replace(/\s+/g, ' ').trim(),
        };
        break;
      }
    } catch (error) {
      if (signal?.aborted) throw error;
      /* Fallback auf Familienregeln unten */
    }

    if (!resolved) resolved = resolveModelFamily(clean);
    if (resolved) this.#resolveCache.set(cacheKey, resolved);
    return resolved;
  }

  async #fetchSuggestRaw(clean, { timeoutMs = 6000, signal } = {}) {
    const path =
      `/suggest/${encodeURIComponent(clean)}` +
      '?doctypes=device&langid=de&fallbackToDefaultLanguage=true';
    const data = await this.#getJson(path, { timeoutMs, signal });
    return data && Array.isArray(data.results) ? data.results : [];
  }

  /* Direkter Erreichbarkeitscheck für den FeatureMonitor (ohne Statusfolge). */
  async ping() {
    const started = Date.now();
    await this.#getJson('/search/iphone?filter=guide&limit=1', { timeoutMs: 6000 });
    return { latencyMs: Date.now() - started };
  }

  async #search(query) {
    const data = await this.#getJson(
      `/search/${encodeURIComponent(query)}?filter=guide&limit=15`
    );
    const results = data && Array.isArray(data.results) ? data.results : [];
    return results.filter((result) => result && result.dataType === 'guide');
  }

  async #fetch(path) {
    return this.#getJson(path);
  }

  /* Proxy zuerst; nur bei fehlendem/veraltetem Proxy direkt zu iFixit. */
  async #getJson(path, { timeoutMs, signal } = {}) {
    const options = {
      headers: { Accept: 'application/json' },
      ...(Number.isFinite(timeoutMs) ? { timeoutMs } : {}),
      ...(signal ? { signal } : {}),
    };
    try {
      return await this.http.getJson(`${IFIXIT_PROXY}${path}`, options);
    } catch (error) {
      if (signal?.aborted || !shouldFallbackToDirect(error)) throw error;
      return this.http.getJson(`${IFIXIT_API}${path}`, options);
    }
  }
}
