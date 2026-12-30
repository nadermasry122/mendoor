import { CORS, json } from './http.js';
import { ifixitHeaders } from './secrets.js';

/*
 * Serverseitiger iFixit-Proxy (/api/ifixit/*).
 *
 * Der API-Schlüssel bleibt im Worker (Cloudflare Secret), der Browser
 * spricht nur mit dem eigenen Endpunkt. Der Proxy ist bewusst eng:
 *   GET /api/ifixit/search/<query>
 *   GET /api/ifixit/suggest/<query>
 *   GET /api/ifixit/guides/<id>
 * jeweils mit einer kleinen Allowlist erlaubter Query-Parameter.
 */
const IFIXIT_API = 'https://www.ifixit.com/api/2.0';
const PROXY_PREFIX = '/api/ifixit';

const ROUTES = [
  {
    pattern: /^\/search\/[^/]+$/,
    params: new Set(['filter', 'langid', 'fallbackToDefaultLanguage', 'limit']),
  },
  {
    pattern: /^\/suggest\/[^/]+$/,
    params: new Set([
      'doctypes',
      'langid',
      'fallbackToDefaultLanguage',
      'showAllLanguages',
      'guideDevice',
    ]),
  },
  {
    pattern: /^\/guides\/\d+$/,
    params: new Set(['langid', 'useSourceLang', 'type']),
  },
];

export async function handleIfixit(request, env) {
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return json({ error: 'Method not allowed. Use GET.' }, 405, { Allow: 'GET, HEAD' });
  }

  const url = new URL(request.url);
  const path = url.pathname.slice(PROXY_PREFIX.length);
  const route = ROUTES.find((candidate) => candidate.pattern.test(path));
  if (!route) return json({ error: 'Not found' }, 404);

  const target = new URL(`${IFIXIT_API}${path}`);
  for (const [key, value] of url.searchParams) {
    if (route.params.has(key)) target.searchParams.append(key, value);
  }

  let headers;
  try {
    headers = await ifixitHeaders(env);
  } catch {
    return json({ error: 'iFixit API key unavailable' }, 502);
  }

  let upstream;
  try {
    upstream = await fetch(target.toString(), {
      method: request.method === 'HEAD' ? 'HEAD' : 'GET',
      headers,
    });
  } catch {
    return json({ error: 'iFixit unreachable' }, 502);
  }

  const payload = await upstream.text();
  const responseHeaders = {
    'Content-Type': upstream.headers.get('content-type') || 'application/json',
    ...CORS,
  };
  const cacheControl = upstream.headers.get('cache-control');
  if (cacheControl) responseHeaders['Cache-Control'] = cacheControl;
  const retryAfter = upstream.headers.get('retry-after');
  if (retryAfter) responseHeaders['Retry-After'] = retryAfter;

  return new Response(payload, { status: upstream.status, headers: responseHeaders });
}
