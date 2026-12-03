/*
 * mendooR – Sicherheits-Worker für die statische Marketingseite.
 *
 * Liefert die Dateien aus ./dist aus und setzt die Sicherheitsheader aus
 * csp.generated.mjs. Keine Secrets, keine Datenbank, kein Login.
 *
 * Deploy:  cd website && npx wrangler deploy
 */
import { SECURITY_HEADERS } from './csp.generated.mjs';

const CLEAN_PATHS = new Set([
  '/produkt',
  '/so-funktioniert-es',
  '/sicherheit',
  '/quellen',
  '/faq',
  '/impressum',
  '/datenschutz'
]);

const BLOCKED = /(^|\/)\.|(^|\/)_|\.(map|env|pem|key|bak|sql|log|ini|conf)$/i;

function cacheControl(pathname) {
  if (pathname.startsWith('/assets/')) return 'public, max-age=31536000, immutable';
  if (pathname === '/sitemap.xml' || pathname === '/robots.txt') return 'public, max-age=3600';
  if (pathname === '/.well-known/security.txt') return 'public, max-age=3600';
  return 'public, max-age=0, must-revalidate';
}

function withSecurityHeaders(headers = {}) {
  const result = new Headers(headers);
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
    result.set(name, value);
  }
  return result;
}

function plain(status, message, extra = {}) {
  return new Response(message, {
    status,
    headers: withSecurityHeaders({
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-store',
      ...extra
    })
  });
}

function redirect(url) {
  return new Response(null, {
    status: 301,
    headers: withSecurityHeaders({
      Location: url.toString(),
      'Cache-Control': 'public, max-age=3600'
    })
  });
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (request.method !== 'GET' && request.method !== 'HEAD') {
      return plain(405, 'Method Not Allowed', { Allow: 'GET, HEAD' });
    }

    // Sicherheitsrelevante Meta-Datei ausdrücklich erlauben.
    const isSecurityTxt = url.pathname === '/.well-known/security.txt';
    if (!isSecurityTxt && BLOCKED.test(url.pathname)) {
      return plain(404, 'Not Found');
    }

    // Kanonische URLs: keine .html-Endungen, keine doppelten Varianten.
    if (url.pathname.endsWith('/index.html')) {
      url.pathname = url.pathname.slice(0, -'index.html'.length) || '/';
      return redirect(url);
    }

    if (url.pathname.endsWith('.html') && url.pathname !== '/404.html') {
      url.pathname = url.pathname.slice(0, -5);
      if (!url.pathname.endsWith('/')) url.pathname += '/';
      return redirect(url);
    }

    if (CLEAN_PATHS.has(url.pathname)) {
      url.pathname += '/';
      return redirect(url);
    }

    const response = await env.ASSETS.fetch(request);
    const headers = withSecurityHeaders(response.headers);

    if (response.status === 404) {
      headers.set('X-Robots-Tag', 'noindex, nofollow');
      headers.set('Cache-Control', 'no-store');
    } else {
      headers.set('Cache-Control', cacheControl(url.pathname));
    }

    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers
    });
  }
};
