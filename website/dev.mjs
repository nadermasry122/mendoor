/*
 * Kleiner statischer Dev-Server für die Marketingseite.
 * Keine Abhängigkeiten, kein Live-Reload. Nach Änderungen neu bauen:
 *
 *   node website/build.mjs && node website/dev.mjs
 */
import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { createServer } from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, 'dist');
const port = Number(process.env.PORT || 4173);
const host = process.env.HOST || '127.0.0.1';

const types = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.webmanifest': 'application/manifest+json',
  '.xml': 'application/xml; charset=utf-8',
  '.txt': 'text/plain; charset=utf-8',
  '.json': 'application/json; charset=utf-8'
};

const headers = {
  'X-Content-Type-Options': 'nosniff',
  'X-Frame-Options': 'DENY',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Resource-Policy': 'same-origin',
  'Cache-Control': 'no-store'
};

async function resolveFile(pathname) {
  let clean;
  try {
    clean = decodeURIComponent(pathname.split('?')[0]);
  } catch {
    return null;
  }
  if (clean.includes('\0')) return null;

  const relative = clean.replace(/^\/+/, '');
  const candidate = path.normalize(path.join(root, relative));
  if (!candidate.startsWith(root)) return null;

  const attempts = [];
  if (clean.endsWith('/') || clean === '/') attempts.push(path.join(candidate, 'index.html'));
  else {
    attempts.push(candidate);
    attempts.push(path.join(candidate, 'index.html'));
    attempts.push(`${candidate}.html`);
  }

  for (const attempt of attempts) {
    try {
      const info = await stat(attempt);
      if (info.isFile()) return attempt;
    } catch {
      // nächster Versuch
    }
  }

  return null;
}

createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host}`);

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { ...headers, Allow: 'GET, HEAD', 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Method Not Allowed');
    return;
  }

  let file = await resolveFile(url.pathname);
  let status = 200;

  if (!file) {
    file = path.join(root, '404.html');
    status = 404;
  }

  const ext = path.extname(file).toLowerCase();
  res.writeHead(status, {
    ...headers,
    'Content-Type': types[ext] || 'application/octet-stream'
  });

  if (req.method === 'HEAD') {
    res.end();
    return;
  }

  createReadStream(file).pipe(res);
}).listen(port, host, () => {
  console.log(`mendooR Website: http://${host}:${port}/`);
});
