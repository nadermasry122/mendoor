import { RemoteService } from './BaseService.js';
import { bestSearchTerm } from '../../lib/search.js';
import { resolveModelFamily } from '../../lib/modelResolver.js';

const WEBSEARCH_ENDPOINT = '/api/websearch';

/*
 * WebSearchService — Fachartikel über Tavily (im Worker auf geprüfte
 * Domains eingeschränkt, ADR D8). Als Ausfall-Fallback dient die offene
 * Google-Suche als Link-out — sie braucht weder Schlüssel noch Worker.
 */
export class WebSearchService extends RemoteService {
  constructor(deps) {
    super({ id: 'websearch', label: 'Web-Suche', ...deps });
  }

  #searchTerm(device) {
    const term = bestSearchTerm(device);
    const family = resolveModelFamily(term) || resolveModelFamily(device);
    return family ? family.canonical : term;
  }

  search(device) {
    const term = this.#searchTerm(device);
    return this.run('Websuche', async () => {
      const data = await this.http.getJson(`${WEBSEARCH_ENDPOINT}?q=${encodeURIComponent(term)}`);
      return data && Array.isArray(data.items) ? data.items : [];
    });
  }

  googleFallbackUrl(device) {
    const term = this.#searchTerm(device);
    return `https://www.google.com/search?q=${encodeURIComponent(`${term} Reparatur Bedienungsanleitung`)}`;
  }
}
