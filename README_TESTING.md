# mendooR – Testbereich

Dieser Branch ist ein zusammengeführter Teststand aus `main` und `testingv2`.
Er enthält die vollständige React-App aus `main` plus das progressive
Desktop-Layout aus `testingv2` (Sidebar, Zwei-Spalten-Layouts, Detail-Rails,
gerahmter Scanner).

Die ausführliche Projektdokumentation und die Marketingseite sind hier bewusst
nicht enthalten. Dieser Branch dient ausschließlich dem Testen der App.

## Starten

```bash
npm install
npm run dev
```

Danach öffnen: <http://localhost:5173/>

## Testen

```bash
npm run test:unit
npm run test:worker
npm run test:e2e
```

Nur die neuen responsiven Layout-Tests:

```bash
npx playwright test e2e/responsive.spec.js
```

## Responsive prüfen

Im Browser-DevTools Responsive Mode diese Breiten testen:

- `390 px` – Mobile, Bottom-Nav
- `768–900 px` – Tablet, Zwei-Spalten
- `1200 px` – Desktop, Sidebar
- `1440 px` – Wide, breitere Shell

## Build

```bash
npm run build
npm run preview
```

## Live testen (Cloudflare)

Der Branch wird beim Push **nicht automatisch** live gestellt. Dafür muss der
Test-Worker einmalig deployt werden:

```bash
npx wrangler login
npm run deploy:testing
```

Danach ist der Teststand erreichbar unter:

**https://mendoor-testing.kimanhhang122.workers.dev**

Der Test-Worker ist bewusst getrennt vom produktiven Worker `mendoor1`, damit
das Testen den Live-Stand nicht überschreibt. Wenn dein Cloudflare-Account
anders heißt, steht die endgültige URL in der Ausgabe von `wrangler deploy`.

Alternativ kannst du den Worker lokal mit den produktionsnahen Bindings testen:

```bash
npm run dev:testing
```

## Hinweis

Kamera, OCR und KI-Assistenz benötigen beim lokalen Start zusätzlich
`wrangler dev` bzw. die Cloudflare-Secrets. Die manuelle Geräte-Eingabe
funktioniert auch ohne externe Dienste.
