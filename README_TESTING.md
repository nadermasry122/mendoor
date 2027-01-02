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

Die E2E-Tests laufen lokal sichtbar in Google Chrome (`channel: 'chrome'`,
`headless: false`), damit jeder Schritt live mitverfolgt werden kann. In CI
(`CI=1`) starten sie weiterhin headless.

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

## URLs

Jeder Screen hat einen sprechenden, hierarchischen Pfad — Links lassen sich
merken, kopieren und teilen:

| Pfad | Screen |
| --- | --- |
| `/` | Start |
| `/scanner` | Scan |
| `/device/iphone-14-pro` | Ergebnis |
| `/device/iphone-14-pro/repairguides` | Anleitungsliste |
| `/device/iphone-14-pro/repairguides/442528/display-tauschen` | Anleitung |
| `/device/iphone-14-pro/disposal` | Entsorgung & Wiederverkauf |
| `/device/iphone-14-pro/details` | Gerätedetails (Daten & Materialien) |
| `/device/iphone-14-pro/materialien` | Gerätedetails, Sprung zur Materialzusammensetzung |
| `/inspiration/dashcam` | Reuse-Idee |
| `/hilfe` | Hilfe & FAQ |

Maßgeblich ist immer die ID; der Text-Slug dahinter ist kosmetisch und wird
beim Laden an den echten Titel angeglichen. Alte Hash-Links (`#/guide/111`)
werden automatisch umgeschrieben. Der Worker liefert für unbekannte Pfade
`index.html` aus (SPA-Fallback), damit Deep-Links und Reloads funktionieren.

## Materialdaten (Zusammensetzung)

Der Menüpunkt **Einzelheiten** führt auf die Detailseite
(`/device/<slug>/details`). Dort stehen technische Daten, Ringdiagramm,
Tabelle und Rohstoffliste der verbauten Materialien. Der Deep-Link
`/device/<slug>/materialien` springt direkt zur Materialzusammensetzung.

Es gibt keine öffentliche API, die die Materialien eines beliebigen Geräts
liefert. Die Seite baut die Bilanz deshalb aus drei Ebenen zusammen:

| Ebene | Datei / Endpunkt | Inhalt |
| --- | --- | --- |
| **Geräteklasse** | `src/constants/materials.js` | Massenanteile je Klasse (Studie/Erhebung) |
| **Gerätedaten** | `src/constants/devices.js` + `/api/specs` | Datenblatt (Display, Akku, SoC) und Wikidata (Masse, Maße, Jahr) |
| **Bauteile** | `src/lib/specs.js` | Akku- und Displaymasse, berechnet aus den Gerätedaten |

Datenqualität der Klassenanteile:

| Qualität | Bedeutung | Quelle |
| --- | --- | --- |
| **Studiendaten** | Zerlegte Geräte der Klasse, peer-reviewed | Bruno, Sotera & Fiore 2022 (J Environ Manage 309:114677) |
| **Branchenerhebung** | Durchschnitt einer Sammelgruppe | EAK/Umweltbundesamt Österreich 2022 (Zenodo, CC BY 4.0) |
| **Übertrag** | Aus der Studienklasse übernommen | z. B. Tablet ← Smartphone |

Alle sichtbaren Werte sind Schätzungen für die **Geräteklasse**, keine
Messung am gescannten Exemplar. Deshalb kennzeichnet die UI sie:

* Anteile tragen „≈“ (Ergebnis-Kennzahlen, Ringdiagramm, Tabelle).
* Ein Gewicht ohne Herstellerangabe/Datenblatt (Wikidata) trägt „ca.“ —
  es ist der Klassendurchschnitt. Bekannte Modelle stehen in
  `WEIGHT_OVERRIDES` (`src/constants/materials.js`) und erscheinen exakt.
* Die Streuung der Studie steht je Gruppe in der Tabelle
  (± 8 % Kunststoffe, ± 11 % Metalle, ± 8 % Leiterplatten,
  ± 10 % sonstige Elektronik).

Die Kennzahl **„Elektronik & Platinen“** fasst Leiterplatten (21 %) und
sonstige Elektronik (17 %) zusammen — das sind die 38 % auf dem
Ergebnis-Screen. Die Tabelle trennt beide Gruppen, dort steht für die
Studienkategorie „Sonstige Elektronik“ (17 %).

### Bauteil-Rechnung

Akku und Display stecken in den Studien nur pauschal in „sonstiger
Elektronik“. Für Modelle mit Datenblatt werden sie einzeln berechnet und
von der Gesamtmasse abgezogen; die Klassenanteile verteilen sich auf die
Restmasse. Jede Zeile trägt ihre Herkunft („berechnet“ oder Klassenwert).

* Displayfläche: `d² · (w·h) / (w² + h²)` aus Diagonale und Auflösung
* Akkumasse: `Wh / 245 Wh/kg` (12,38 Wh → ≈ 51 g)
* Displaymasse: `Fläche · 0,28 g/cm²` (91 cm² → ≈ 26 g)

Die Faktoren sind aus einem veröffentlichten Teardown kalibriert (ICT4S
2016, doi:10.2991/ict4s-16.2016.15: 48 g Akku bei 11,8 Wh, 21 g Display bei
74,5 cm²). Angezeigt werden Toleranzen von ±15 % (Akku) und ±20 %
(Display) — es sind Rechenwerte, keine Messungen am gescannten Gerät.

### Wikidata (`/api/specs`)

Masse, Abmessungen, Erscheinungsjahr und Hersteller kommen live aus
Wikidata (CC0) über `functions/specs.js`. Der Worker cached 24 h, bewertet
die Treffer (Zahlen und Varianten wie *Pro Max* müssen passen) und gibt
nur die benötigten Felder zurück. Der Client prüft zusätzlich
(`specsMatchDevice`), ob der zurückgelieferte Name zum Gerät passt — sonst
wird die Masse eines fremden Modells verworfen. Ohne Datenblatt bleibt es
bei den Klassenwerten; die Seite sagt das sichtbar.

Neue Modelle: Eintrag in `DEVICE_DATASHEETS` (`src/constants/devices.js`)
mit `match`, `weightG`, `screen`, `battery` und Quelle ergänzen.

Edelmetallmengen je Smartphone (Silber, Gold, Palladium, Neodym,
Praseodym) stammen aus der Öko-Institut-Erhebung, zitiert in Szamałek &
Galos 2016 (doi:10.1515/gospo-2016-0037); die Materialziele für das
Recycling aus Cenci et al. 2024 (doi:10.1007/s10163-024-01896-9).

## Architektur: objektorientierter Kern + ausfallsichere Komponenten

Der MVP ist komponentenbasiert und so aufgebaut, dass **ein ausgefallener
Dienst nie die ganze App kippt**. Die Logik liegt in einem
objektorientierten Kern ohne React (`src/core/`), die Komponenten sind die
Darstellungsschicht.

```
src/
├─ core/                      objektorientierter Kern (kein React)
│  ├─ AppContainer.js         Kompositionswurzel (erzeugt + verdrahtet alles)
│  ├─ Observable.js           subscribe/emit/getSnapshot-Basis
│  ├─ FeatureStatus.js        unveränderliches Wertobjekt (unknown/checking/up/down)
│  ├─ FeatureStatusStore.js   zentrale Ampel je Funktionsbereich
│  ├─ FeatureError.js         typisierter Dienstfehler
│  ├─ HttpClient.js           einzige Stelle mit fetch/Timeout/JSON
│  ├─ navigation/             NavigationService (Pfade, History, Gerätename)
│  ├─ device/                 DeviceSession (Gerät, Typenschild, Scan-Historie)
│  ├─ features/               FeatureRegistry + FeatureMonitor (Statusprüfung)
│  ├─ services/               ein Dienst je Funktionalität (Vision, iFixit,
│  │                          Wikidata, Archiv, Web, KI, Community, Health)
│  └─ ToastService.js         kurzlebige Hinweise
├─ context/                   React-Adapter (AppProvider, ServicesContext)
├─ components/                UI-Komponenten (unverändert komponentenbasiert)
└─ functions/                 Worker: /api/* + /api/health (functions/health.js)
```

**Dependency Injection:** `AppContainer` ist die einzige Stelle, an der
konkrete Klassen instanziiert werden. Dienste bekommen `HttpClient` und
`FeatureStatusStore` hineingereicht; Komponenten holen sich ihre Dienste
über `useServices()`. Kein Dienst greift auf Globals zu.

**Ein Dienst = eine Funktionalität.** Jeder Dienst kapselt genau einen
Bereich und meldet seinen Zustand selbst:

```text
Aufruf startet   → checking (amber)
Erfolg           → up       (grün)
Fehler           → down     (rot)
```

Der Zustand ist damit kein separater Ping, sondern fällt bei der echten
Nutzung an. Zusätzlich prüft der `FeatureMonitor` nach jedem Scan/jeder
Eingabe einmalig alle Remote-Quellen über `GET /api/health`.

### Statusampel (Up/Down)

Nach dem Scannen oder Eingeben eines Geräts zeigt jeder Tab der
Ergebnisliste eine Ampel (`FeatureStatusDot`), außerdem die
Statusübersicht „Dienste“ mit „Erneut prüfen“:

| Zustand | Farbe | Bedeutung |
| --- | --- | --- |
| `up` | grün | Dienst antwortet |
| `down` | rot | Dienst nicht erreichbar |
| `checking` | amber | Prüfung läuft |
| `unknown` | grau | noch nicht geprüft / Statusroute fehlt |

Die Farbe ist nie die einzige Information: `aria-label` und `title`
enthalten den Text (z. B. „Repairguides (iFixit): nicht erreichbar –
HTTP 503“).

### `GET /api/health`

Der Worker prüft die Erreichbarkeit serverseitig und cached 60 s
(`?refresh=1` umgeht den Cache). Die Prüfungen sind bewusst billig und
verbrauchen **kein** Kontingent:

| Feature | Prüfung |
| --- | --- |
| `guides` | iFixit-Suche `limit=1` |
| `specs` | Wikidata-Suche `limit=1` |
| `archive` | archive.org `advancedsearch` mit `rows=0` |
| `websearch` | Tavily-Schlüssel gebunden (kein Suchaufruf) |
| `ai` | Workers-AI-Binding vorhanden |
| `vision` | Cloud-Vision-Schlüssel gebunden |

Fällt `/api/health` selbst aus, prüft der Client iFixit separat über den
Worker-Proxy `/api/ifixit/*` (bzw. den direkten API-Fallback). Ist der Worker
nicht erreichbar (Netz/5xx), werden die Worker-Dienste rot; fehlt nur die
Statusroute (4xx, z. B. älterer Deploy), bleiben sie grau — „rot“ ist also
immer eine echte Aussage.

### Reparaturassistent: App-Daten als Quelle

Der Assistent bekam bisher nur Gerätename, Typenschild-Text und die aus
iFixit, Archiv und Websuche geholten Textstellen. Fragen nach Werten, die
die App selbst anzeigt („Wie viel Gold steckt in dem Gerät?“), konnte er
damit nicht beantworten — obwohl die Zahl auf dem Screen steht.

Deshalb schickt der Client die angezeigten Fakten mit jeder Frage
(`src/lib/aiContext.js`):

| Block | Inhalt |
| --- | --- |
| Materialbilanz | Alle Gruppen (auch Leiterplatten) mit Anteil, Streuung (±), Gramm, Beispielen, enthaltenen Rohstoffen, Recycling-Hinweis, Gewicht, Datenbasis, Vorbehalt |
| Rohstoffmengen | Silber, Gold, Palladium, Neodym, Praseodym in mg je Gerät |
| Technische Daten | Zeilen des Screens „Einzelheiten“ samt Herkunft |

Der Worker prüft und begrenzt die Eingabe (`functions/facts.js`) und macht
daraus eine zitierfähige Quelle **„App-Daten“** mit drei Chunks
(`c9001`–`c9003`). Diese Chunks werden bei **jeder** Frage vollständig in
den Kontext übernommen — unabhängig von der Sprache der Frage und ohne
gegen iFixit/Archiv/Web um die sechs Slots zu konkurrieren. Vorher konnten
fremdsprachige oder ungewöhnlich formulierte Fragen die App-Daten
verdrängen; dann fehlten der KI z. B. die Leiterplatten, obwohl sie auf dem
Screen stehen. Im Prompt gilt: Werte daraus nur als Schätzung (≈, ca.)
nennen, nie als Messung am gescannten Exemplar.

Die Antwortsprache wird in dieser Reihenfolge bestimmt:

1. **Sprache der aktuellen Frage**, wenn sie eindeutig erkennbar ist
   (deutsch, englisch, spanisch, französisch, italienisch, portugiesisch,
   niederländisch, polnisch, türkisch, kyrillisch, CJK usw.).
2. **Sprache der letzten eindeutigen Frage im Verlauf** — damit kurze
   Rückfragen wie „Und Silber?“ in der einmal erkannten Sprache bleiben.
3. **Browsersprache** (`navigator.language`, z. B. `de-DE`, `en-US`,
   `pt-BR`) bzw. `Accept-Language` als Fallback für direkte API-Aufrufe.

Damit bekommt ein Nutzer mit englischem Browser, der auf Deutsch tippt,
eine deutsche Antwort — und umgekehrt. `src/lib/language.js` liest die
Browserpräferenz, `AiService.ask()` schickt sie mit. Der Worker akzeptiert
nur gültige BCP-47-Kennungen; die Erkennung ist konservativ und fällt bei
kurzen oder mehrdeutigen Eingaben („Gold?“) auf Verlauf/Browser zurück.
Materialbezeichnungen und Quellentexte werden übersetzt, Zahlen und
Einheiten bleiben unverändert. Die Zitat-Ergänzung `citeAppFacts()` erkennt
dafür auch englische, spanische und französische Einheiten
(`30 milligrams`, `30 miligramos`, `21 pour cent`) sowie Dezimalpunkt und
Dezimalkomma. Sie ergänzt ein Zitat nur, wenn genau dieser Wert im
Faktenblock steht — so bleibt „belegt“ eine echte Aussage.

### Ausfallsicherheit

| Ebene | Schutz |
| --- | --- |
| Screen | `FeatureBoundary` in `App.jsx` fängt Renderfehler; Navigation bleibt nutzbar |
| Panel | `FeatureBoundary` je Disclosure (Archiv, Web, KI, Community) |
| Dienst | `RemoteService.run()` typisiert Fehler und begrenzt sie auf sein Feature |
| Netz | `HttpClient` mit Timeout, Netz-/HTTP-/JSON-Fehler als `FeatureError` |
| Daten | Dienste normalisieren Antworten (z. B. immer ein Array) |
| Fallback | Link-outs ohne API: Google (Web), archive.org, Reddit, lokale Materialien |

### Neuen Funktionsbereich ergänzen

1. Eintrag in `FEATURE_DEFINITIONS` (`src/core/features/FeatureRegistry.js`).
2. Dienst in `src/core/services/` von `RemoteService` (oder `BaseService`
für lokal) ableiten und in `AppContainer` instanziieren.
3. Panel/Screen schreibt den Status über `FeatureStatusDot feature="…"`
und wird in `FeatureBoundary` verpackt.
4. Optional: Prüfung in `functions/health.js` ergänzen.
5. Tests: `tests/core.test.mjs` (Kern) und `e2e/resilience.spec.js` (UI).

## Build

```bash
npm run build
npm run preview
```

## Live testen (Cloudflare)

**Arbeitsregel:** Alle Änderungen gehen zuerst und ausschließlich nach
`mendoor-testing`. Der produktive Worker `mendoor1` bleibt unverändert,
bis ein Stand bewusst freigegeben wird.

Der Branch wird beim Push **nicht automatisch** live gestellt. Deploy auf den
Test-Worker:

```bash
npx wrangler login          # einmalig
npm run deploy              # = deploy:testing
```

Danach ist der Teststand erreichbar unter:

**https://mendoor-testing.kimanhhang122.workers.dev**

Produktion ist bewusst mit einer Sperre versehen — `npm run deploy:prod`
bricht ohne ausdrückliche Bestätigung ab:

```bash
CONFIRM_PROD_DEPLOY=1 npm run deploy:prod
```

### iFixit-API-Schlüssel (Pflicht ab 01.01.2027)

Der Client spricht iFixit über den Worker-Proxy `/api/ifixit/*` an; der
Schlüssel bleibt im Worker (Binding `IFIXIT_API_KEY`, siehe `wrangler.jsonc`
und `wrangler.testing.jsonc`). Secret einmalig im Cloudflare Secrets Store
anlegen (interaktive Eingabe, nicht in Dateien/Commits):

```bash
npx wrangler secrets-store secret create 474f30c9972f4137a00753d09323ea56 \
  --name IFIXIT_API_KEY --scopes workers --remote
```

Lokal funktioniert der Worker ohne Schlüssel weiter (anonyme Aufrufe bis zur
Schlüsselpflicht); danach liefert iFixit ohne gültigen Schlüssel `401`.

### Modellcode-Auflösung

Reine Herstellercodes wie `CUH-ZCT1E` oder `CFI-ZCT1W` werden im
Hintergrund auf einen kanonischen Gerätenamen aufgelöst, damit die
Anleitungssuche und die Live-Vorschläge auch ohne Markennamen passende
Treffer liefern.

| Ebene | Datei | Aufgabe |
| --- | --- | --- |
| Familienregeln | `src/lib/modelResolver.js` | erkennt Modellcodes und löst bekannte Familien auf |
| Dynamik | `src/core/services/IfixitService.js` | fragt iFixit `/suggest` ab und sucht mit dem kanonischen Titel |
| UI | `OcrSheet`, `GuidesScreen` | zeigt „Erkannt als …“ transparent an |

Beispiele:

- `CUH-ZCT1E` → **DualShock 4 (PS4-Controller)**
- `CFI-ZCT1W` → **DualSense (PS5-Controller)**

Die direkte Suche mit dem eingegebenen Code bleibt als Fallback erhalten.
Fehlt ein Treffer bei iFixit komplett, greifen die Familienregeln; für
weitere Familien genügt ein Eintrag in `MODEL_FAMILIES`.

### Stand der Worker

| Worker | Zweck | Stand |
| --- | --- | --- |
| `mendoor-testing` | Teststand, alle neuen Änderungen | folgt `testing-merged` |
| `mendoor1` | Produktion, eingefroren | Deploy vom 26.11. 21:20 (`21a3af4b`) |

Hinweis: Der laufende Prod-Stand ist **nicht** aus einem Commit gebaut
(kein Commit erzeugt denselben Bundle-Hash). Vor einem bewussten
Prod-Deploy sollte deshalb entschieden werden, ob `52c07cf` (letzter
Stand vor dem Deep-Link-Routing, ohne Gerätedetails) neu gebaut wird.
Auf `mendoor1` gilt außerdem noch der bekannte Reload-Effekt: Ein Reload
auf einer Unterseite landet auf `/`, weil der SPA-Fallback dort fehlt.

Wenn dein Cloudflare-Account anders heißt, steht die endgültige URL in der
Ausgabe von `wrangler deploy`. Den Worker lokal mit produktionsnahen
Bindings testen:

```bash
npm run dev:testing
```

## Hinweis

Kamera, OCR und KI-Assistenz benötigen beim lokalen Start zusätzlich
`wrangler dev` bzw. die Cloudflare-Secrets. Die manuelle Geräte-Eingabe
funktioniert auch ohne externe Dienste.
