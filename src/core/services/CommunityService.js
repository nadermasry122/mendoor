import { BaseService } from './BaseService.js';
import { bestSearchTerm } from '../../lib/search.js';

/*
 * CommunityService — kuratierte Subreddits als Link-outs (ADR D2).
 * Bewusst ohne API: braucht weder Schlüssel noch Worker und ist deshalb
 * ein lokaler Dienst, der nicht ausfallen kann.
 */
export class CommunityService extends BaseService {
  constructor(deps = {}) {
    super({ id: 'community', label: 'Community', kind: 'local', ...deps });
  }

  subredditUrl(subreddit, device) {
    const term = bestSearchTerm(device);
    return (
      `https://www.reddit.com/r/${encodeURIComponent(subreddit)}/search/` +
      `?q=${encodeURIComponent(term)}&restrict_sr=1`
    );
  }
}
