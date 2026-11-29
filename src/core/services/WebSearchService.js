import { RemoteService } from './BaseService.js';
import { bestSearchTerm } from '../../lib/search.js';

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

  search(device) {
    const term = bestSearchTerm(device);
    return this.run('Websuche', async () => {
      const data = await this.http.getJson(`${WEBSEARCH_ENDPOINT}?q=${encodeURIComponent(term)}`);
      return data && Array.isArray(data.items) ? data.items : [];
    });
  }

  googleFallbackUrl(device) {
    const term = bestSearchTerm(device);
    return `https://www.google.com/search?q=${encodeURIComponent(`${term} Reparatur Bedienungsanleitung`)}`;
  }
}
