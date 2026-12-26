/* ══════════════════════════════════════════════════════════════
   Gerätedaten (ADR D10, Stufe 2)

   Woher kommen technische Daten ohne eigene Datenbank?

   Wikidata ist eine offene, CC0-lizenzierte Struktur-Datenbank. Für
   Smartphones und Notebooks sind dort typischerweise hinterlegt:
     · Masse           (P2067)
     · Höhe/Breite/Dicke (P2048/P2049/P2610)
     · Veröffentlichung (P577, ersatzweise P6949)
     · Hersteller      (P176)
     · offizielle Seite (P856)

   Nicht hinterlegt sind Akkukapazität und Displaydiagonale. Diese
   kommen deshalb aus einer kleinen kuratierten Tabelle
   (`src/constants/devices.js`) mit Datenblattwerten.

   Der Abruf läuft über den Worker, weil er
     · die Treffer bewertet (Wikidata sucht unscharf: „A2890“ liefert
       sonst einen Staubsauger),
     · die Antwort 24 h cached (Wikidata bittet um Zurückhaltung),
     · nur die Felder weiterreicht, die die App wirklich nutzt.
   ══════════════════════════════════════════════════════════════ */

const WD_API = 'https://www.wikidata.org/w/api.php';
const WD_ENTITY_URL = 'https://www.wikidata.org/wiki/Special:EntityData';
const CACHE_NAME = 'mendoor-specs-v1';
const CACHE_TTL = 86400;
const MIN_RELEVANCE = 0.5;

/* Füllwörter, die für den Geräteabgleich nichts aussagen. */
const STOP_TOKENS = new Set([
  'der', 'die', 'das', 'und', 'fur', 'für', 'mit', 'von', 'the', 'and', 'for', 'with',
  'model', 'modell', 'typ', 'type', 'edition', 'series', 'serie', 'generation', 'gen',
  'smartphone', 'handy', 'mobiltelefon', 'notebook', 'laptop', 'tablet',
]);

/* Einheiten, die in Wikidata als Item-URI an der Zahl hängen. */
const UNIT_TO = {
  Q41803: { dim: 'g', factor: 1 },        // Gramm
  Q11570: { dim: 'g', factor: 1000 },     // Kilogramm
  Q174789: { dim: 'mm', factor: 1 },      // Millimeter
  Q218593: { dim: 'mm', factor: 10 },     // Zentimeter
  Q11573: { dim: 'mm', factor: 1000 },    // Meter
  Q2185931: { dim: 'mm', factor: 25.4 },  // Zoll
};

export function normalizeDevice(value) {
  return String(value || '')
    .replace(/[\u0000-\u001F\u007F]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 90);
}

export function deviceTokens(value) {
  return String(value || '')
    .toLowerCase()
    .split(/[^a-z0-9äöüß]+/)
    .filter((token) => token && !STOP_TOKENS.has(token));
}

/* Varianten, die den Gerätenamen verändern. Steht eine davon nur auf
   einer Seite, ist es ein anderes Modell: „iPhone 14 Pro Max“ darf nicht
   auf „iPhone 14 Pro“ fallen (andere Masse, anderes Display). */
const VARIANT_TOKENS = new Set([
  'max', 'plus', 'ultra', 'mini', 'lite', 'pro', 'se', 'fe', 'air',
  'fold', 'flip', 'note', 'play', 'lite', 'neo',
]);

/*
 * Bewertet einen Suchtreffer gegen den Gerätenamen.
 *
 * Drei Regeln verhindern die typischen Wikidata-Fehltreffer:
 *   1. Zahlen im Namen (5420, 14, 1000XM4) müssen im Titel vorkommen —
 *      „Dell Latitude 5420“ darf nicht auf „Dell Latitude“ fallen.
 *   2. Variantenwörter müssen auf beiden Seiten übereinstimmen.
 *   3. Mindestens die Hälfte der übrigen Wörter muss passen.
 */
export function scoreCandidate(query, candidate) {
  const tokens = deviceTokens(query);
  if (tokens.length === 0 || !candidate) return 0;

  const label = String(candidate.label || '');
  const haystack = `${label} ${candidate.description || ''}`.toLowerCase();
  const numeric = tokens.filter((token) => /\d/.test(token));
  if (numeric.length > 0 && !numeric.every((token) => haystack.includes(token))) return 0;

  const candidateTokens = deviceTokens(label);
  const variants = (list) => [...new Set(list.filter((token) => VARIANT_TOKENS.has(token)))];
  const queryVariants = variants(tokens);
  const candidateVariants = variants(candidateTokens);
  if (
    queryVariants.length !== candidateVariants.length ||
    queryVariants.some((token) => !candidateVariants.includes(token))
  ) {
    return 0;
  }

  const matched = tokens.filter((token) => haystack.includes(token));
  return matched.length / tokens.length;
}

/* Wikidata-Zahl + Einheit → einfache Zahl in der Zieleinheit. */
export function readQuantity(claim, dimension) {
  const value = claim?.mainsnak?.datavalue?.value;
  const amount = Number(value?.amount);
  if (!Number.isFinite(amount)) return null;

  const unitId = String(value?.unit || '').split('/').pop();
  const unit = UNIT_TO[unitId];
  if (!unit || unit.dim !== dimension) return null;
  return amount * unit.factor;
}

function readItemId(claim) {
  const value = claim?.mainsnak?.datavalue?.value;
  return value?.['entity-type'] === 'item' ? value.id : '';
}

function readTime(claim) {
  const value = claim?.mainsnak?.datavalue?.value?.time;
  if (!value) return null;
  const year = Number(String(value).slice(1, 5));
  return Number.isFinite(year) ? year : null;
}

function readString(claim) {
  const value = claim?.mainsnak?.datavalue?.value;
  return typeof value === 'string' ? value : '';
}

/* Entity-JSON → flache Gerätedaten. */
export function extractSpecs(entity) {
  const claims = entity?.claims || {};
  const first = (property) => (Array.isArray(claims[property]) ? claims[property][0] : null);

  const mass = readQuantity(first('P2067'), 'g');
  /* Höhe steht je nach Modell unter P2048 (Höhe) oder P2043 (Länge). */
  const height = readQuantity(first('P2048'), 'mm') ?? readQuantity(first('P2043'), 'mm');
  const width = readQuantity(first('P2049'), 'mm');
  const thickness = readQuantity(first('P2610'), 'mm');

  const releaseYear = readTime(first('P577')) ?? readTime(first('P6949'));
  /* P31 „instance of“ liefert die Geräteart unabhängig von der
     lokalisierten Beschreibung, z. B. „video game console“. */
  const instanceOfIds = (Array.isArray(claims.P31) ? claims.P31 : [])
    .slice(0, 6)
    .map(readItemId)
    .filter(Boolean);

  return {
    qid: entity?.id || '',
    label: entity?.labels?.de?.value || entity?.labels?.en?.value || '',
    description: entity?.descriptions?.de?.value || entity?.descriptions?.en?.value || '',
    massG: mass ? Math.round(mass) : null,
    heightMm: height ? Math.round(height) : null,
    widthMm: width ? Math.round(width) : null,
    thicknessMm: thickness ? Math.round(thickness * 10) / 10 : null,
    releaseYear: releaseYear || null,
    manufacturerId: readItemId(first('P176')),
    instanceOfIds,
    url: readString(first('P856')),
  };
}

async function fetchJson(url) {
  const response = await fetch(url, {
    headers: { Accept: 'application/json', 'User-Agent': 'mendooR/1.0 (student project)' },
  });
  if (!response.ok) throw new Error(`Wikidata ${response.status}`);
  return response.json();
}

async function searchEntities(query) {
  const url =
    `${WD_API}?action=wbsearchentities&format=json&limit=6&type=item` +
    `&language=de&uselang=de&search=${encodeURIComponent(query)}`;
  const data = await fetchJson(url);
  return Array.isArray(data.search) ? data.search : [];
}

async function fetchEntity(qid) {
  const data = await fetchJson(`${WD_ENTITY_URL}/${encodeURIComponent(qid)}.json`);
  return data?.entities?.[qid] || null;
}

async function fetchLabels(ids) {
  const unique = [...new Set(ids.filter(Boolean))].slice(0, 8);
  if (unique.length === 0) return {};
  try {
    /* `mul` als neutrale Sprache mitnehmen: Manche Marken-Items haben
       nur einen mehrsprachigen oder gar keinen de/en-Namen (z. B. der
       Auftragsfertiger Foxconn). Fehlt alles, bleibt das Feld leer und
       die Zeile entfällt in der UI. */
    const url =
      `${WD_API}?action=wbgetentities&format=json&props=labels&redirects=yes` +
      `&languages=de|en|mul&ids=${unique.map(encodeURIComponent).join('|')}`;
    const data = await fetchJson(url);
    const out = {};
    for (const [id, entity] of Object.entries(data?.entities || {})) {
      out[id] =
        entity?.labels?.de?.value ||
        entity?.labels?.en?.value ||
        entity?.labels?.mul?.value ||
        '';
    }
    return out;
  } catch {
    /* Ein fehlendes Label darf den Datensatz nicht verhindern. */
    return {};
  }
}

async function readCache(key) {
  try {
    const cache = await caches.open(CACHE_NAME);
    const hit = await cache.match(key);
    return hit ? hit.json() : null;
  } catch {
    return null;
  }
}

async function writeCache(key, payload) {
  try {
    const cache = await caches.open(CACHE_NAME);
    await cache.put(
      key,
      new Response(JSON.stringify(payload), {
        headers: {
          'Content-Type': 'application/json',
          'Cache-Control': `max-age=${CACHE_TTL}`,
        },
      })
    );
  } catch {
    /* Cache ist optional */
  }
}

/*
 * Gerätename → { found, specs, candidates, source }.
 * `found: false` ist ein reguläres Ergebnis (kein Fehler): Die App zeigt
 * dann die Datenblatt-/Klassenwerte und schweigt über Wikidata.
 */
export async function lookupDeviceSpecs(device) {
  const query = normalizeDevice(device);
  if (!query) return { query: '', found: false, specs: null, candidates: [] };

  const cacheKey = `https://mendoor.cache/specs/${encodeURIComponent(query.toLowerCase())}`;
  const cached = await readCache(cacheKey);
  if (cached) return cached;

  const candidates = await searchEntities(query);
  const scored = candidates
    .map((candidate) => ({
      candidate,
      score: scoreCandidate(query, {
        label: candidate.label || '',
        description: candidate.description || '',
      }),
    }))
    .filter((entry) => entry.score >= MIN_RELEVANCE)
    .sort((a, b) => b.score - a.score);

  let payload = { query, found: false, specs: null, candidates: candidates.slice(0, 3) };

  if (scored.length > 0) {
    const best = scored[0];
    const entity = await fetchEntity(best.candidate.id);
    if (entity) {
      const specs = extractSpecs(entity);
      const { instanceOfIds, ...specsFields } = specs;
      const labels = await fetchLabels([specs.manufacturerId, ...instanceOfIds]);
      payload = {
        query,
        found: true,
        score: Math.round(best.score * 100) / 100,
        specs: {
          ...specsFields,
          label: specs.label || best.candidate.label || '',
          manufacturer: labels[specs.manufacturerId] || '',
          instanceOf: instanceOfIds.map((id) => labels[id]).filter(Boolean),
          wikidataUrl: `https://www.wikidata.org/wiki/${specs.qid}`,
        },
        candidates: candidates.slice(0, 3),
      };
    }
  }

  await writeCache(cacheKey, payload);
  return payload;
}
