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

    /* Auch laufende Anfragen cachen: Klassifikation und Detailseite
       fragen dasselbe Gerät parallel an und sollen nur einen Request
       auslösen. Fehlschläge werden nicht dauerhaft gecacht. */
    if (this.#cache.has(key)) return this.#cache.get(key);

    const request = this.run('Gerätedaten', async () => {
      const data = await this.http.getJson(`${SPECS_ENDPOINT}?q=${encodeURIComponent(key)}`);
      return data;
    });
    this.#cache.set(key, request);
    request.catch(() => {
      if (this.#cache.get(key) === request) this.#cache.delete(key);
    });
    return request;
  }
}
