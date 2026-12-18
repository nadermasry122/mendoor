import { RemoteService } from './BaseService.js';

const SPECS_ENDPOINT = '/api/specs';

/*
 * SpecsService — technische Gerätedaten aus Wikidata (über den Worker).
 *
 * Die Detailseite ist ohne diesen Dienst vollständig nutzbar; dann fehlen
 * nur die Wikidata-Zeilen. Der Cache ist doppelt: hier für die Sitzung,
 * im Worker für 24 h.
 */
export class SpecsService extends RemoteService {
  #cache = new Map();

  constructor(deps) {
    super({ id: 'specs', label: 'Wikidata', ...deps });
  }

  async get(device) {
    const key = String(device || '').trim().toLowerCase();
    if (!key) return { query: '', found: false, specs: null, candidates: [] };

    if (this.#cache.has(key)) {
      this.markUp({ operation: 'Cache' });
      return this.#cache.get(key);
    }

    return this.run('Gerätedaten', async () => {
      const data = await this.http.getJson(`${SPECS_ENDPOINT}?q=${encodeURIComponent(key)}`);
      this.#cache.set(key, data);
      return data;
    });
  }
}
