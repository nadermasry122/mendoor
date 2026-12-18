# mendooR – Marketingseite

Statische, vorgerenderte Marketingseite für den mendooR-MVP. Sie ist bewusst
vom React-Client der App getrennt: eigene Seiten, eigene URLs, kein SPA-Routing
und kein JavaScript im Browser.

## Schnellstart

```bash
# im Repository-Root
npm run site:build     # baut website/dist/
npm run site:dev       # baut und startet http://127.0.0.1:4173/
npm run site:deploy    # baut und deployt den Cloudflare Worker
```

## Struktur

```
website/
  build.mjs              Statischer Generator (Node, keine Abhängigkeiten)
  dev.mjs                Lokaler Static-Server
  worker.js              Cloudflare-Worker mit Security-Headern
  wrangler.site.jsonc    Deploy-Konfiguration für den Worker
  site.config.mjs        Domain, App-URL, Kontakt- und Betreiberdaten
  src/
    layout.html          Gemeinsames HTML-Gerüst
    pages/               Inhalte der einzelnen Seiten
    styles/site.css      Website-Komponenten
    faq.mjs              FAQ-Daten (HTML + JSON-LD aus einer Quelle)
    icons.mjs            Inline-SVG-Icons
    assets/              Hero-Bild, generierte Logos
```

Die Datei `src/styles/tokens.css` der App wird beim Build eingelesen und mit
`site.css` zu einer CSS-Datei zusammengeführt. Die Website nutzt damit exakt
dasselbe Farbsystem wie die App.

## Seiten

| URL | Inhalt |
| --- | --- |
| `/` | Startseite, Problem, Ablauf, Funktionen, Sicherheit, FAQ-Teaser |
| `/produkt/` | Funktionen im Detail, MVP-Stand, Grenzen |
| `/so-funktioniert-es/` | Ablauf, Hintergrund, Vergleich, Grenzen |
| `/sicherheit/` | Grundsätze, Datenschutz-Kurzfassung, Offenlegung |
| `/quellen/` | Datenquellen, Transparenz, Lizenzen |
| `/faq/` | FAQ mit `FAQPage`-JSON-LD |
| `/impressum/` | Impressum (Platzhalter ausfüllen) |
| `/datenschutz/` | Datenschutz-Übersicht (Platzhalter ausfüllen) |
| `/datenschutz/rechtlich/` | Vollständige rechtliche Datenschutzhinweise |
| `/404.html` | Fehlerseite, `noindex` |

## SEO

- Eine `<h1>` pro Seite, saubere `h2`/`h3`-Hierarchie.
- Eindeutige `<title>`- und `description`-Tags pro Seite.
- Absolute canonical-URLs aus `site.config.mjs`.
- Open-Graph- und Twitter-Card-Metadaten.
- `sitemap.xml`, `robots.txt` und `BreadcrumbList`-JSON-LD.
- `Organization`, `WebSite`, `SoftwareApplication` und `FAQPage` als JSON-LD.
- Sprechende, stabile URLs mit Trailing Slash.
- Keine clientseitige Navigation, kein JavaScript, das Inhalte erst nachlädt.

## Sicherheit

- Keine Secrets, keine API-Schlüssel, keine Datenbank, kein Login.
- Keine Cookies, kein Analytics, keine externen Skripte oder Fonts.
- Strikt: `default-src 'none'`; nur eigene Styles/Bilder und per SHA-256-Hash
  freigegebenes JSON-LD.
- `frame-ancestors 'none'`, `X-Frame-Options: DENY`, `nosniff`,
  `Referrer-Policy`, HSTS und `Permissions-Policy`.
- Externe Links mit `noopener noreferrer`.
- `worker.js` blockiert Dotfiles, `_headers`, `_redirects`, Source Maps und
  typische Secret-/Backup-Endungen.
- `/.well-known/security.txt` für verantwortungsvolle Offenlegung.

Die CSP-Hashes werden beim Build aus den tatsächlich erzeugten JSON-LD-Blöcken
berechnet und in `csp.generated.mjs` sowie `dist/_headers` geschrieben. Nach
jeder Inhaltsänderung daher **neu bauen**, bevor deployed wird.

## Vor dem Livegang

1. `website/site.config.mjs` öffnen und ersetzen:
   - `baseUrl` – endgültige Domain der Website
   - `appUrl` – endgültige URL der mendooR-App
   - `email` – echte Kontaktadresse
   - `operator.*` – vollständige Impressumsangaben
2. Impressum und Datenschutz rechtlich prüfen lassen.
3. Optional: `website/src/assets/hero.jpg` durch ein Querformat-OG-Bild (1200×630) ersetzen und die `og:image`-Dimensionen im Generator anpassen. Aktuell wird das Hochformat-Hero (1200×1800) verwendet.
4. `npm run site:build` ausführen und die Warnungen zu Platzhaltern beachten.
5. Deployment-Ziel wählen:
   - **Cloudflare Worker** (empfohlen, Security-Header garantiert):
     `npm run site:deploy`
     (entspricht `node website/build.mjs && cd website && wrangler deploy --config wrangler.site.jsonc`)
   - **Cloudflare Pages / Netlify**: `website/dist/` veröffentlichen; die
     generierte `_headers`-Datei wird dort ausgewertet.
6. Nach dem Deployment prüfen:
   - `https://<domain>/robots.txt`
   - `https://<domain>/sitemap.xml`
   - `https://<domain>/.well-known/security.txt`
   - Security-Header über <https://securityheaders.com>
   - Rich-Results-Test für JSON-LD

## Warum kein „Login-Schutz“?

Eine öffentliche Marketingseite soll von Suchmaschinen und Interessenten
gefunden werden. „Niemand kommt rein“ ist deshalb kein sinnvolles Ziel. Der
Schutz besteht darin, keine Geheimnisse auszuliefern, die Angriffsfläche klein
zu halten und die App-Secrets ausschließlich serverseitig zu verwalten.
Zugangsbeschränkungen wären nur für interne Bereiche sinnvoll – die es hier
bewusst nicht gibt.

## Private Vorschau

Wenn die Seite vor dem Livegang nicht öffentlich erreichbar sein soll, kann
Cloudflare Access (Zero Trust) vor den Worker gelegt werden. Das ist eine
Plattform-Konfiguration, kein Bestandteil dieses Codes. Nach dem Livegang muss
der Zugriff entfernt werden, sonst können Suchmaschinen die Seite nicht
indexieren.
