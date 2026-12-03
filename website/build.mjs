/*
 * mendooR – statischer Website-Build.
 *
 * Erzeugt aus wenigen HTML-Fragmenten vollständige, vorgerenderte Seiten.
 * Kein Framework, keine Laufzeit-Abhängigkeiten, kein JavaScript im Client.
 *
 * Aufruf: node website/build.mjs
 */
import { createHash } from 'node:crypto';
import { cp, mkdir, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { placeholderFields, site } from './site.config.mjs';
import { faq } from './src/faq.mjs';
import { icon } from './src/icons.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dist = path.join(__dirname, 'dist');
const src = path.join(__dirname, 'src');

const base = site.baseUrl.replace(/\/+$/, '');
const appUrl = site.appUrl;
const year = String(new Date().getFullYear());

const pages = [
  {
    path: '',
    file: 'home.html',
    nav: 'start',
    title: 'mendooR – Gerät scannen, reparieren, weiternutzen',
    description:
      'mendooR erkennt Elektrogeräte am Typenschild und bündelt Reparaturguides, Handbücher, Websuche und Reuse-Ideen. Browserbasiert, ohne Konto.',
    ogType: 'website',
    priority: '1.0',
    changefreq: 'monthly',
    bodyClass: 'page-home',
    jsonLd: 'home'
  },
  {
    path: 'produkt/',
    file: 'produkt.html',
    nav: 'produkt',
    title: 'Produkt – alle Funktionen von mendooR',
    description:
      'Typenschild-Scan, OCR-Bestätigung, iFixit-Guides, Internet Archive, trust-gestützte Websuche, KI-Assistent mit Quellen und Reuse-Ideen im Überblick.',
    ogType: 'website',
    priority: '0.9',
    changefreq: 'monthly',
    bodyClass: 'page-product',
    jsonLd: 'page'
  },
  {
    path: 'so-funktioniert-es/',
    file: 'so-funktioniert-es.html',
    nav: 'ablauf',
    title: "So funktioniert's – vom Scan zur Reparatur",
    description:
      'Der mendooR-Ablauf in vier Schritten: Typenschild scannen, Modell bestätigen, Quellen bündeln, reparieren oder weiterverwenden. Inklusive Grenzen.',
    ogType: 'website',
    priority: '0.9',
    changefreq: 'monthly',
    bodyClass: 'page-how',
    jsonLd: 'page'
  },
  {
    path: 'sicherheit/',
    file: 'sicherheit.html',
    nav: 'sicherheit',
    title: 'Sicherheit & Datenschutz – mendooR',
    description:
      'Keine API-Schlüssel im Client, Datenminimierung vor dem KI-Aufruf, strikte Content-Security-Policy und verantwortungsvolle Offenlegung bei mendooR.',
    ogType: 'website',
    priority: '0.8',
    changefreq: 'monthly',
    bodyClass: 'page-security',
    jsonLd: 'page'
  },
  {
    path: 'quellen/',
    file: 'quellen.html',
    nav: 'quellen',
    title: 'Quellen & Transparenz – mendooR',
    description:
      'Welche Quellen mendooR nutzt: iFixit, Internet Archive, offene Websuche, Google Cloud Vision und Cloudflare Workers AI – mit Chancen und Grenzen.',
    ogType: 'website',
    priority: '0.7',
    changefreq: 'monthly',
    bodyClass: 'page-sources',
    jsonLd: 'page'
  },
  {
    path: 'faq/',
    file: 'faq.html',
    nav: 'faq',
    title: 'FAQ – häufige Fragen zu mendooR',
    description:
      'Antworten zu Konto, Kamera, Datenverarbeitung, KI-Grenzen, unterstützten Geräten, Kosten und Sicherheit bei mendooR.',
    ogType: 'website',
    priority: '0.7',
    changefreq: 'monthly',
    bodyClass: 'page-faq',
    jsonLd: 'faq'
  },
  {
    path: 'impressum/',
    file: 'impressum.html',
    nav: null,
    title: 'Impressum – mendooR | Rechtliche Angaben',
    description:
      'Impressum und Anbieterkennzeichnung der mendooR-Website gemäß § 5 DDG und § 18 Abs. 2 MStV.',
    ogType: 'website',
    priority: '0.2',
    changefreq: 'yearly',
    bodyClass: 'page-legal',
    jsonLd: 'page'
  },
  {
    path: 'datenschutz/',
    file: 'datenschutz.html',
    nav: null,
    title: 'Datenschutz – mendooR',
    description:
      'Datenschutz bei mendooR in Kurzform: kein Konto, Kamera nur mit Erlaubnis, KI nur auf Anfrage und keine Werbe-Cookies.',
    ogType: 'website',
    priority: '0.2',
    changefreq: 'yearly',
    bodyClass: 'page-legal',
    jsonLd: 'page'
  },
  {
    path: 'datenschutz/rechtlich/',
    file: 'datenschutz-rechtlich.html',
    nav: null,
    title: 'Datenschutz – rechtliche Details | mendooR',
    description:
      'Vollständige Datenschutzhinweise für mendooR: Verantwortlicher, Rechtsgrundlagen, Empfänger, Speicherdauer und deine Rechte.',
    ogType: 'website',
    priority: '0.1',
    changefreq: 'yearly',
    bodyClass: 'page-legal',
    jsonLd: 'page'
  },
  {
    path: '404.html',
    file: '404.html',
    nav: null,
    title: 'Seite nicht gefunden – mendooR',
    description: 'Die aufgerufene Seite existiert nicht. Zurück zur Startseite oder direkt in die mendooR-App.',
    ogType: 'website',
    noindex: true,
    priority: null,
    changefreq: null,
    bodyClass: 'page-error',
    jsonLd: 'none'
  }
];

const navItems = [
  { key: 'produkt', label: 'Produkt', href: '/produkt/' },
  { key: 'ablauf', label: "So funktioniert's", href: '/so-funktioniert-es/' },
  { key: 'sicherheit', label: 'Sicherheit', href: '/sicherheit/' },
  { key: 'quellen', label: 'Quellen', href: '/quellen/' },
  { key: 'faq', label: 'FAQ', href: '/faq/' }
];

const footerColumns = [
  {
    title: 'Produkt',
    links: [
      { label: 'Funktionen', href: '/produkt/' },
      { label: "So funktioniert's", href: '/so-funktioniert-es/' },
      { label: 'FAQ', href: '/faq/' },
      { label: 'App öffnen', href: appUrl, external: true }
    ]
  },
  {
    title: 'Transparenz',
    links: [
      { label: 'Sicherheit', href: '/sicherheit/' },
      { label: 'Quellen', href: '/quellen/' },
      { label: 'FAQ', href: '/faq/' }
    ]
  },
  {
    title: 'Rechtliches',
    links: [
      { label: 'Impressum', href: '/impressum/' },
      { label: 'Datenschutz', href: '/datenschutz/' },
      { label: 'Rechtliche Details', href: '/datenschutz/rechtlich/' },
      { label: 'Kontakt', href: `mailto:${site.email}` }
    ]
  }
];

/* ── HTML-Helfer ── */
const escapeHtml = (value) =>
  String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');

const stripHtml = (value) =>
  String(value)
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const applySharedTokens = (html) =>
  html
    .replaceAll('{{APP_URL}}', appUrl)
    .replaceAll('{{EMAIL}}', site.email)
    .replaceAll('{{OPERATOR_NAME}}', site.operator.name)
    .replaceAll('{{OPERATOR_STREET}}', site.operator.street)
    .replaceAll('{{OPERATOR_CITY}}', site.operator.city)
    .replaceAll('{{OPERATOR_COUNTRY}}', site.operator.country)
    .replaceAll('{{LAST_REVIEWED}}', site.lastReviewed)
    .replaceAll('{{YEAR}}', year);

const applyIcons = (html) =>
  html.replace(/\{\{icon:([A-Za-z0-9-]+)\}\}/g, (_match, name) => icon(name));

const renderFaqItems = () =>
  faq
    .map(
      (item) => `<details class="faq-item">
  <summary><span>${item.q}</span>${icon('chevronRight')}</summary>
  <div class="faq-answer">${item.a}</div>
</details>`
    )
    .join('\n');

const renderHeader = (current) => {
  const desktop = navItems
    .map(
      (item) =>
        `<a class="nav-link" href="${item.href}"${item.key === current ? ' aria-current="page"' : ''}>${item.label}</a>`
    )
    .join('\n        ');

  const mobile = navItems
    .map(
      (item) =>
        `<a href="${item.href}"${item.key === current ? ' aria-current="page"' : ''}>${item.label}</a>`
    )
    .join('\n          ');

  return `<header class="site-header">
  <div class="container header-inner">
    <a class="brand" href="/" aria-label="mendooR – Startseite">
      <span class="brand__mark">${icon('recycle')}</span>
      <span class="brand__word">mendoo<span class="brand__word-r">R</span></span>
    </a>
    <nav class="nav-desktop" aria-label="Hauptnavigation">
        ${desktop}
    </nav>
    <a class="btn btn--primary btn--sm header-cta" href="${appUrl}" target="_blank" rel="noopener noreferrer">App starten ${icon('arrowUpRight')}</a>
    <details class="nav-mobile">
      <summary class="nav-mobile__summary">${icon('menu')}<span>Menü</span></summary>
      <nav class="nav-mobile__panel" aria-label="Mobile Hauptnavigation">
          ${mobile}
          <a href="${appUrl}" target="_blank" rel="noopener noreferrer">App starten</a>
      </nav>
    </details>
  </div>
</header>`;
};

const renderFooter = () => {
  const columns = footerColumns
    .map(
      (column) => `<div>
        <h2 class="footer__title">${column.title}</h2>
        <ul class="footer__list">
          ${column.links
            .map((link) =>
              link.external
                ? `<li><a href="${link.href}" target="_blank" rel="noopener noreferrer">${link.label} ${icon('arrowUpRight')}</a></li>`
                : `<li><a href="${link.href}">${link.label}</a></li>`
            )
            .join('\n          ')}
        </ul>
      </div>`
    )
    .join('\n      ');

  return `<footer class="site-footer">
    <div class="container footer-grid">
      <div class="footer__brand">
        <a class="brand" href="/" aria-label="mendooR – Startseite">
          <span class="brand__mark">${icon('recycle')}</span>
          <span class="brand__word">mendoo<span class="brand__word-r">R</span></span>
        </a>
        <p>Aus alt mach neu. mendooR bündelt Reparaturwissen, Handbücher und Reuse-Ideen für Elektrogeräte – browserbasiert und ohne Konto.</p>
      </div>
      ${columns}
    </div>
    <div class="container footer-bottom">
      <p>© ${year} mendooR · MVP im Rahmen einer Bachelorarbeit</p>
      <p class="footer-note">mendooR ist kein offizielles Produkt von iFixit, Internet Archive, Google, Cloudflare oder Tavily. Externe Quellen haben eigene Bedingungen.</p>
    </div>
  </footer>`;
};

/* ── Strukturierte Daten ── */
function organizationLd() {
  return {
    '@type': 'Organization',
    '@id': `${base}/#organization`,
    name: 'mendooR',
    url: `${base}/`,
    logo: {
      '@type': 'ImageObject',
      url: `${base}/assets/logo.svg`
    },
    email: site.email,
    description: site.description
  };
}

function websiteLd() {
  return {
    '@type': 'WebSite',
    '@id': `${base}/#website`,
    url: `${base}/`,
    name: 'mendooR',
    inLanguage: 'de',
    publisher: { '@id': `${base}/#organization` }
  };
}

function appLd() {
  return {
    '@type': 'SoftwareApplication',
    '@id': `${base}/#app`,
    name: 'mendooR',
    applicationCategory: 'UtilitiesApplication',
    applicationSubCategory: 'Reparatur- und Wiederverwendungsunterstützung',
    operatingSystem: 'Web browser',
    url: appUrl,
    description: site.description,
    inLanguage: 'de',
    isAccessibleForFree: true,
    offers: {
      '@type': 'Offer',
      price: '0',
      priceCurrency: 'EUR'
    },
    publisher: { '@id': `${base}/#organization` }
  };
}

function breadcrumbLd(page) {
  const items = [
    { name: 'Start', item: `${base}/` },
    { name: page.title.split(' – ')[0], item: `${base}/${page.path}` }
  ];
  return {
    '@type': 'BreadcrumbList',
    '@id': `${base}/${page.path}#breadcrumb`,
    itemListElement: items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      item: item.item
    }))
  };
}

function jsonLdFor(page, canonical) {
  if (page.jsonLd === 'none') return null;

  const pageLd = {
    '@type': 'WebPage',
    '@id': canonical,
    url: canonical,
    name: page.title,
    description: page.description,
    inLanguage: 'de',
    isPartOf: { '@id': `${base}/#website` },
    about: { '@id': `${base}/#app` },
    dateModified: site.lastReviewed
  };

  if (page.path === '') {
    return {
      '@context': 'https://schema.org',
      '@graph': [
        organizationLd(),
        websiteLd(),
        appLd(),
        {
          ...pageLd,
          '@type': 'WebPage',
          '@id': `${base}/#webpage`,
          breadcrumb: {
            '@type': 'BreadcrumbList',
            itemListElement: [
              {
                '@type': 'ListItem',
                position: 1,
                name: 'Start',
                item: `${base}/`
              }
            ]
          }
        }
      ]
    };
  }

  const graph = [organizationLd(), websiteLd(), appLd(), pageLd, breadcrumbLd(page)];

  if (page.jsonLd === 'faq') {
    graph.push({
      '@type': 'FAQPage',
      '@id': `${canonical}#faq`,
      mainEntity: faq.map((item) => ({
        '@type': 'Question',
        name: item.q,
        acceptedAnswer: {
          '@type': 'Answer',
          text: stripHtml(applySharedTokens(item.a))
        }
      }))
    });
  }

  return {
    '@context': 'https://schema.org',
    '@graph': graph
  };
}

/* ── Assets ── */
const logoSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" role="img" aria-label="mendooR">
  <rect width="512" height="512" rx="128" fill="#14A05F"/>
  <path d="M164 332c-28-28-44-65-44-106 0-42 17-80 47-108l30 30c-22 20-36 48-36 78 0 30 12 57 33 77l-30 29Z" fill="#F4F6F1"/>
  <path d="M348 180c28 28 44 65 44 106 0 42-17 80-47 108l-30-30c22-20 36-48 36-78 0-30-12-57-33-77l30-29Z" fill="#F4F6F1"/>
  <path d="M256 162c52 0 94 42 94 94 0 34-18 64-45 80l-22-37c14-8 23-23 23-43 0-28-22-50-50-50s-50 22-50 50c0 20 9 35 23 43l-22 37c-27-16-45-46-45-80 0-52 42-94 94-94Z" fill="#F59E0B"/>
  <path d="M226 200h60v30h-30v82h-30v-82h-30v-30h30Z" fill="#14231B"/>
</svg>
`;

const faviconSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect width="64" height="64" rx="16" fill="#14A05F"/>
  <path d="M20 41c-3-4-5-8-5-13 0-5 2-10 6-13l4 4c-3 3-4 6-4 10 0 4 1 7 4 10l-5 2Zm24-19c3 4 5 8 5 13 0 5-2 10-6 13l-4-4c3-3 4-6 4-10 0-4-1-7-4-10l5-2Z" fill="#F4F6F1"/>
  <circle cx="32" cy="29" r="9" fill="#F59E0B"/>
  <path d="M28 34h8v3h-3v8h-2v-8h-3v-3Z" fill="#14231B"/>
</svg>
`;

async function ensureAssets() {
  await mkdir(path.join(dist, 'assets'), { recursive: true });

  // Bevorzugt die App-Tokens; fällt auf die lokale Kopie zurück, wenn
  // der Branch keinen vollständigen React-Client enthält.
  const appTokens = path.join(__dirname, '..', 'src', 'styles', 'tokens.css');
  const localTokens = path.join(src, 'styles', 'tokens.css');
  let tokenPath = localTokens;
  try {
    await stat(appTokens);
    tokenPath = appTokens;
  } catch {
    tokenPath = localTokens;
  }
  const tokens = await readFile(tokenPath, 'utf8');
  const siteCss = await readFile(path.join(src, 'styles', 'site.css'), 'utf8');
  const css = `/* mendooR Marketingseite – Design-Tokens aus ${path.relative(__dirname, tokenPath)} */\n${tokens}\n\n${siteCss}`;
  const hash = createHash('sha256').update(css).digest('hex').slice(0, 10);
  const cssFile = `site-${hash}.css`;
  await writeFile(path.join(dist, 'assets', cssFile), css, 'utf8');

  await cp(path.join(src, 'assets'), path.join(dist, 'assets'), { recursive: true });

  await writeFile(path.join(dist, 'assets', 'logo.svg'), logoSvg, 'utf8');
  await writeFile(path.join(dist, 'assets', 'favicon.svg'), faviconSvg, 'utf8');

  await writeFile(
    path.join(dist, 'site.webmanifest'),
    JSON.stringify(
      {
        name: 'mendooR',
        short_name: 'mendooR',
        description: site.description,
        lang: 'de',
        start_url: '/',
        scope: '/',
        display: 'browser',
        background_color: site.backgroundColor,
        theme_color: site.themeColor,
        icons: [
          {
            src: '/assets/logo.svg',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'any'
          }
        ]
      },
      null,
      2
    ) + '\n',
    'utf8'
  );

  return `/assets/${cssFile}`;
}

/* ── CSP ── */
function buildCsp(hashes) {
  const scriptHashes = hashes.map((hash) => `'sha256-${hash}'`).join(' ');
  return [
    "default-src 'none'",
    "base-uri 'none'",
    "form-action 'none'",
    "frame-ancestors 'none'",
    "object-src 'none'",
    "script-src 'self'" + (scriptHashes ? ` ${scriptHashes}` : ''),
    "style-src 'self'",
    "img-src 'self'",
    "font-src 'self'",
    "connect-src 'none'",
    "media-src 'none'",
    "worker-src 'none'",
    "manifest-src 'self'",
    'upgrade-insecure-requests'
  ].join('; ');
}

/* ── Build ── */
async function build() {
  await rm(dist, { recursive: true, force: true });
  await mkdir(dist, { recursive: true });

  const cssHref = await ensureAssets();
  const layout = await readFile(path.join(src, 'layout.html'), 'utf8');
  const inlineHashes = [];
  const outputFiles = [];

  for (const page of pages) {
    const rawBody = await readFile(path.join(src, 'pages', page.file), 'utf8');
    let body = applyIcons(applySharedTokens(rawBody));
    body = body.replace('{{FAQ_ITEMS}}', renderFaqItems());
    body = applySharedTokens(applyIcons(body));

    const canonical = page.path === '404.html' ? `${base}/404.html` : `${base}/${page.path}`;
    const robots = page.noindex ? 'noindex, follow' : 'index, follow, max-image-preview:large';
    const jsonLdObject = jsonLdFor(page, canonical);
    let jsonLd = '';
    if (jsonLdObject) {
      const serialized = JSON.stringify(jsonLdObject).replaceAll('</', '<\\/');
      const hash = createHash('sha256').update(serialized).digest('base64');
      inlineHashes.push(hash);
      jsonLd = `<script type="application/ld+json">${serialized}</script>`;
    }

    const html = layout
      .replaceAll('{{TITLE}}', escapeHtml(page.title))
      .replaceAll('{{DESCRIPTION}}', escapeHtml(page.description))
      .replaceAll('{{ROBOTS}}', robots)
      .replaceAll('{{CANONICAL}}', canonical)
      .replaceAll('{{OG_TYPE}}', page.ogType)
      .replaceAll('{{OG_IMAGE}}', `${base}/assets/hero.jpg`)
      .replaceAll('{{OG_IMAGE_ALT}}', 'Werkzeuge und Elektronikkomponenten auf einer Werkbank')
      .replaceAll('{{OG_IMAGE_WIDTH}}', '1200')
      .replaceAll('{{OG_IMAGE_HEIGHT}}', '1800')
      .replaceAll('{{THEME_COLOR}}', site.themeColor)
      .replaceAll('{{BODY_CLASS}}', page.bodyClass)
      .replaceAll('{{CSS}}', cssHref)
      .replaceAll('{{JSONLD}}', jsonLd)
      .replaceAll('{{HEADER}}', renderHeader(page.nav))
      .replaceAll('{{FOOTER}}', renderFooter())
      .replace('{{BODY}}', body);

    const outPath =
      page.path.endsWith('.html')
        ? path.join(dist, page.path)
        : path.join(dist, page.path, 'index.html');
    await mkdir(path.dirname(outPath), { recursive: true });
    await writeFile(outPath, html, 'utf8');
    outputFiles.push({ page, outPath, html, canonical });
  }

  const csp = buildCsp(inlineHashes);

  // CSP für den optionalen Worker bereitstellen.
  const generated = `// Automatisch von website/build.mjs erzeugt. Nicht manuell bearbeiten.\nexport const CSP = ${JSON.stringify(csp)};\nexport const SECURITY_HEADERS = ${JSON.stringify(
    {
      'Content-Security-Policy': csp,
      'Strict-Transport-Security': 'max-age=31536000; includeSubDomains; preload',
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'Referrer-Policy': 'strict-origin-when-cross-origin',
      'Permissions-Policy':
        'camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()',
      'Cross-Origin-Opener-Policy': 'same-origin',
      'Cross-Origin-Resource-Policy': 'same-origin',
      'X-Permitted-Cross-Domain-Policies': 'none',
      'X-XSS-Protection': '0',
      'X-DNS-Prefetch-Control': 'off'
    },
    null,
    2
  )};\n`;
  await writeFile(path.join(__dirname, 'csp.generated.mjs'), generated, 'utf8');

  // _headers für Cloudflare Pages / Netlify
  const headers = `/*
  Content-Security-Policy: ${csp}
  Strict-Transport-Security: max-age=31536000; includeSubDomains; preload
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
  Referrer-Policy: strict-origin-when-cross-origin
  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()
  Cross-Origin-Opener-Policy: same-origin
  Cross-Origin-Resource-Policy: same-origin
  X-Permitted-Cross-Domain-Policies: none
  X-XSS-Protection: 0
  X-DNS-Prefetch-Control: off
  Cache-Control: public, max-age=0, must-revalidate

/assets/*
  Cache-Control: public, max-age=31536000, immutable

/.well-known/security.txt
  Content-Type: text/plain; charset=utf-8
  Cache-Control: public, max-age=3600

/robots.txt
  Content-Type: text/plain; charset=utf-8

/sitemap.xml
  Content-Type: application/xml; charset=utf-8
`;
  await writeFile(path.join(dist, '_headers'), headers, 'utf8');

  const redirects = pages
    .filter((page) => !page.path.endsWith('.html'))
    .map((page) => {
      const clean = page.path === '' ? '/' : `/${page.path}`;
      const html = page.path === '' ? '/index.html' : `/${page.path}index.html`;
      return `${html} ${clean} 301`;
    })
    .join('\n');
  await writeFile(path.join(dist, '_redirects'), redirects + '\n', 'utf8');

  const sitemapUrls = pages
    .filter((page) => page.priority)
    .map((page) => {
      const loc = page.path === '' ? `${base}/` : `${base}/${page.path}`;
      return `  <url>
    <loc>${loc}</loc>
    <lastmod>${site.lastReviewed}</lastmod>
    <changefreq>${page.changefreq}</changefreq>
    <priority>${page.priority}</priority>
  </url>`;
    })
    .join('\n');

  const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${sitemapUrls}
</urlset>
`;
  await writeFile(path.join(dist, 'sitemap.xml'), sitemap, 'utf8');

  const robotsTxt = `# mendooR – Marketingseite
User-agent: *
Allow: /
Disallow: /404.html

Sitemap: ${base}/sitemap.xml
`;
  await writeFile(path.join(dist, 'robots.txt'), robotsTxt, 'utf8');

  const expires = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000)
    .toISOString()
    .replace(/\.\d{3}Z$/, 'Z');
  const securityTxt = `Contact: mailto:${site.email}
Expires: ${expires}
Preferred-Languages: de, en
Canonical: ${base}/.well-known/security.txt
Policy: ${base}/sicherheit/
`;
  await mkdir(path.join(dist, '.well-known'), { recursive: true });
  await writeFile(path.join(dist, '.well-known', 'security.txt'), securityTxt, 'utf8');

  await verifyOutput(outputFiles, csp);

  const warnings = placeholderFields();
  if (warnings.length) {
    console.warn('\n⚠️  Vor dem Livegang noch Platzhalter ersetzen:');
    for (const field of warnings) console.warn(`   · ${field}`);
    console.warn('   → website/site.config.mjs\n');
  }

  console.log(`✅ Website gebaut: ${path.relative(process.cwd(), dist)}`);
  console.log(`   Seiten: ${pages.length}`);
  console.log(`   CSS: ${cssHref}`);
  console.log(`   CSP-Hashes: ${inlineHashes.length}`);
}

/* ── Qualitäts- und Sicherheitsprüfung ── */
async function verifyOutput(outputFiles, csp) {
  const errors = [];
  const warnings = [];

  if (csp.includes('unsafe-inline')) errors.push('CSP enthält unsafe-inline.');

  for (const { page, outPath, html } of outputFiles) {
    const label = page.path || 'index';

    const h1Count = (html.match(/<h1[\s>]/g) || []).length;
    if (h1Count !== 1) errors.push(`${label}: ${h1Count} h1-Elemente (erwartet: 1).`);

    if (page.title.length < 20 || page.title.length > 65) {
      warnings.push(`${label}: Titel ist ${page.title.length} Zeichen lang.`);
    }
    if (page.description.length < 70 || page.description.length > 170) {
      warnings.push(`${label}: Description ist ${page.description.length} Zeichen lang.`);
    }
    if (!html.includes('rel="canonical"')) errors.push(`${label}: canonical fehlt.`);
    const leftover = html.match(/\{\{[^}]+\}\}/);
    if (leftover) errors.push(`${label}: unersetzter Platzhalter ${leftover[0]}.`);
    if (/style\s*=/.test(html)) errors.push(`${label}: Inline-Style gefunden (CSP blockiert ihn).`);
    if (/sourceMappingURL|sourceURL/.test(html)) errors.push(`${label}: Source-Map-Referenz gefunden.`);

    const blankTargets = html.match(/target="_blank"[^>]*>/g) || [];
    for (const tag of blankTargets) {
      if (!/rel="[^"]*noopener/.test(tag)) {
        errors.push(`${label}: target="_blank" ohne noopener gefunden: ${tag.slice(0, 80)}`);
      }
    }

    const imgs = html.match(/<img\b[^>]*>/g) || [];
    for (const img of imgs) {
      if (!/\balt="/.test(img)) errors.push(`${label}: <img> ohne alt gefunden.`);
    }

    const hrefs = [...html.matchAll(/href="(\/[^"#?]*)/g)].map((match) => match[1]);
    for (const href of hrefs) {
      if (href.startsWith('/assets/') || href === '/site.webmanifest') continue;
      if (href === '/.well-known/security.txt') continue;

      let target;
      if (href === '/') target = path.join(dist, 'index.html');
      else if (href.endsWith('/')) target = path.join(dist, href, 'index.html');
      else target = path.join(dist, href.replace(/^\//, ''));

      try {
        const info = await stat(target);
        if (!info.isFile()) errors.push(`${label}: internes Ziel ist keine Datei: ${href}`);
      } catch {
        errors.push(`${label}: internes Ziel fehlt: ${href}`);
      }
    }

    if (/http:\/\//.test(html)) {
      warnings.push(`${label}: unverschlüsselte http://-Referenz gefunden.`);
    }
  }

  if (!(await readdir(dist)).includes('sitemap.xml')) errors.push('sitemap.xml fehlt.');
  if (!(await readdir(dist)).includes('robots.txt')) errors.push('robots.txt fehlt.');
  try {
    await stat(path.join(dist, '.well-known', 'security.txt'));
  } catch {
    errors.push('.well-known/security.txt fehlt.');
  }

  for (const warning of warnings) console.warn(`⚠️  ${warning}`);
  if (errors.length) {
    console.error('\n❌ Build-Prüfung fehlgeschlagen:');
    for (const error of errors) console.error(`   · ${error}`);
    throw new Error(`${errors.length} Fehler bei der Ausgabeprüfung.`);
  }
}

build().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
