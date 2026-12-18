import { RemoteService } from './BaseService.js';
import { bestSearchTerm } from '../../lib/search.js';

const ARCHIVE_ENDPOINT = '/api/archive';

/*
 * ArchiveService — Bedienungsanleitungen aus dem Internet Archive.
 * Liefert bei Ausfall eine leere Liste? Nein: der Fehler wird gemeldet,
 * die UI bietet den direkten Link auf archive.org als Fallback an.
 */
export class ArchiveService extends RemoteService {
  constructor(deps) {
    super({ id: 'archive', label: 'Internet Archive', ...deps });
  }

  search(device) {
    const term = bestSearchTerm(device);
    return this.run('Archivsuche', async () => {
      const data = await this.http.getJson(`${ARCHIVE_ENDPOINT}?q=${encodeURIComponent(term)}`);
      return data && Array.isArray(data.items) ? data.items : [];
    });
  }

  /* Immer verfügbarer Link-out (kein API-Aufruf). */
  searchUrl(device) {
    return `https://archive.org/search?query=${encodeURIComponent(device)}`;
  }
}
