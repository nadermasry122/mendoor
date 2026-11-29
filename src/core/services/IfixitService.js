import { RemoteService } from './BaseService.js';
import { buildQueryCascade } from '../../lib/search.js';

const IFIXIT_API = 'https://www.ifixit.com/api/2.0';

/*
 * IfixitService — Reparaturanleitungen.
 *
 * iFixit ist die einzige direkte Fremd-API (öffentlich, CORS-fähig,
 * ADR A3), alles andere läuft über den Worker. Fällt iFixit aus,
 * bleiben Archiv, Websuche, KI und alle lokalen Bereiche nutzbar.
 */
export class IfixitService extends RemoteService {
  constructor(deps) {
    super({ id: 'guides', label: 'iFixit', ...deps });
  }

  /* Kaskade von spezifisch zu breit — liefert, sobald etwas kommt. */
  searchForDevice(device) {
    return this.run('Anleitungssuche', async () => {
      for (const query of buildQueryCascade(device)) {
        const results = await this.#search(query);
        if (results.length > 0) return results;
      }
      return [];
    });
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

  /* Direkter Erreichbarkeitscheck für den FeatureMonitor (ohne Statusfolge). */
  async ping() {
    const started = Date.now();
    await this.http.getJson(`${IFIXIT_API}/search/iphone?doctypes=guide&limit=1`, {
      headers: { Accept: 'application/json' },
      timeoutMs: 6000,
    });
    return { latencyMs: Date.now() - started };
  }

  async #search(query) {
    const url = `${IFIXIT_API}/search/${encodeURIComponent(query)}?doctypes=guide&limit=15`;
    const data = await this.http.getJson(url, { headers: { Accept: 'application/json' } });
    const results = data && Array.isArray(data.results) ? data.results : [];
    return results.filter((result) => result && result.dataType === 'guide');
  }

  async #fetch(path) {
    const url = `${IFIXIT_API}${path}`;
    return this.http.getJson(url, { headers: { Accept: 'application/json' } });
  }
}
