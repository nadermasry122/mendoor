import test from 'node:test';
import assert from 'node:assert/strict';
import { chunkText, buildBundle } from '../functions/bundle.js';
import {
  questionTokens, selectChunks, parseStructuredAnswer, resolveAnswer,
  sanitizeAnswerText, detectDeviceVariant, normalizeHistory, normalizeQuestion,
} from '../functions/rag.js';
import { redactIdentifiers } from '../functions/redact.js';

test('Chunking, Tokenisierung, Redaktion, Validierung, Geraeteabgleich', () => {
// chunkText
const chunks = chunkText('Satz eins. Satz zwei! ' + 'Fülltext '.repeat(300) + ' Ende.');
assert.ok(chunks.length >= 2);
assert.ok(chunks.every((c) => c.length <= 1120));
assert.deepEqual(chunkText(''), []);
assert.deepEqual(chunkText('zu kurz'), []);

// tokens
assert.deepEqual(questionTokens('Wie reinige ich die oxidierte Platine?'), ['reinige', 'oxidierte', 'platine']);

// redaction
const red = redactIdentifiers('Dell Latitude 5420 S/N: ABC12345678 MAC 00:1A:2B:3C:4D:5E IMEI 356789012345678 19V 3.34A');
assert.ok(!/ABC12345678/.test(red), red);
assert.ok(!/00:1A:2B:3C:4D:5E/.test(red), red);
assert.ok(!/356789012345678/.test(red), red);
assert.ok(/19V 3\.34A/.test(red), red);
assert.ok(/Latitude 5420/.test(red), red);

// history
assert.deepEqual(normalizeHistory('x'), []);
assert.equal(normalizeHistory([{role:'user',content:'a'},{role:'system',content:'b'}]).length, 1);
assert.ok(normalizeQuestion('x'.repeat(1000)).length === 600);

// sanitize
const allowed = new Set(['https://www.ifixit.com/Guide/1']);
assert.equal(sanitizeAnswerText('siehe https://evil.example/x', allowed), 'siehe');
assert.equal(sanitizeAnswerText('[Guide](https://evil.example/x)', allowed), 'Guide');
assert.equal(sanitizeAnswerText('[Guide](https://www.ifixit.com/Guide/1)', allowed), '[Guide](https://www.ifixit.com/Guide/1)');

// parse
assert.equal(parseStructuredAnswer('{"status":"answered"}').status, 'answered');
assert.equal(parseStructuredAnswer('```json\n{"a":1}\n```').a, 1);
assert.equal(parseStructuredAnswer('kein json'), null);

// bundle fixture
const bundle = {
  version: 1,
  device: 'Dell Latitude 5420',
  sources: [
    { id: 's1', type: 'ifixit', title: 'Latitude 5420 Battery Replacement', url: 'https://www.ifixit.com/Guide/1', kind: '' },
    { id: 's2', type: 'web', title: 'Dell Latitude 5420 Service Manual', url: 'https://dell.example/manual', kind: 'manual' },
    { id: 's3', type: 'web', title: 'Mainboard reinigen', url: 'https://repair.example/a', kind: 'repair' },
  ],
  chunks: [
    { id: 'c1', sourceId: 's1', heading: 'Schritt 1: Öffnen', text: 'Drehe die Schrauben an der Unterseite heraus und öffne das Gehäuse.' },
    { id: 'c2', sourceId: 's1', heading: 'Schritt 2: Akku', text: 'Ziehe den Akkustecker ab und entferne den Akku.' },
    { id: 'c3', sourceId: 's2', heading: 'Handbuchauszug 1', text: 'Die Platine sitzt unter der Tastatur.' },
    { id: 'c4', sourceId: 's3', heading: 'Oxidation', text: 'Oxidierte Kontakte mit Isopropanol reinigen.' },
  ],
  images: [{ id: 'i1', sourceId: 's1', stepIndex: 0, url: 'https://ifixit.example/1.jpg', alt: 'Schritt 1', license: 'CC BY-NC-SA 3.0' }],
  steps: [{ id: 't1', sourceId: 's1', index: 0, title: 'Öffnen', text: 'x', imageId: 'i1' }],
};

// selectChunks: question about oxidation should pick c4 first
const picked = selectChunks(bundle, 'Die Teile sind oxidiert, wie reinige ich sie?');
assert.equal(picked[0].id, 'c4', picked.map((c) => c.id).join(','));
assert.ok(picked.length <= 6);
// empty question -> overview, max 1 per source
const overview = selectChunks(bundle, '');
assert.ok(overview.length >= 2 && overview.length <= 3, String(overview.length));

// resolveAnswer with valid JSON
const raw = JSON.stringify({
  status: 'answered',
  answer: 'Die Kontakte sind oxidiert [c4].',
  steps: [{ title: 'Reinigen', text: 'Isopropanol nutzen [c4].', sources: ['c4'], stepRef: 'c4' }],
  followUp: null,
});
const out = resolveAnswer(raw, { bundle, chunks: picked });
assert.equal(out.status, 'answered');
assert.equal(out.sources.length, 1);
assert.equal(out.sources[0].number, 1);
assert.equal(out.sources[0].id, 's3');
assert.equal(out.steps[0].sources[0], 1);
assert.ok(!/\[c4\]/.test(out.answer), out.answer);
assert.ok(/\[1\]/.test(out.answer));

// image resolution via stepRef
const raw2 = JSON.stringify({
  status: 'answered', answer: 'a',
  steps: [{ title: 'Öffnen', text: 'b', sources: ['c1'], stepRef: 'c1' }],
});
const out2 = resolveAnswer(raw2, { bundle, chunks: bundle.chunks });
assert.equal(out2.steps[0].image.id, 'i1');

// invented image ref must be dropped
const raw3 = JSON.stringify({ status: 'answered', answer: 'a', steps: [{ title: 'x', text: 'y', sources: ['c4'], stepRef: 'c1' }] });
assert.equal(resolveAnswer(raw3, { bundle, chunks: picked }).steps[0].image, null);

// parse fallback
const fb = resolveAnswer('Nur Prosa ohne JSON https://evil.example', { bundle, chunks: picked });
assert.equal(fb.parseFallback, true);
assert.equal(fb.status, 'answered');
assert.ok(!/evil/.test(fb.answer));

// device variant
const b2 = {
  sources: [
    { type: 'ifixit', title: 'Lenovo ThinkPad T14 Gen 3 Battery Replacement' },
    { type: 'ifixit', title: 'Lenovo ThinkPad T14 Gen 3 Fan Replacement' },
    { type: 'ifixit', title: 'Lenovo ThinkPad T14 Gen 3 Display Replacement' },
  ],
};
const hint = detectDeviceVariant('ThinkPad T14', b2);
assert.ok(hint, 'hint expected');
assert.equal(hint.suggestedDevice, 'Lenovo ThinkPad T14 Gen 3');
assert.equal(detectDeviceVariant('ThinkPad T14 Gen 3', b2), null);
assert.equal(detectDeviceVariant('ThinkPad T14', { sources: [] }), null);

});

test('Entsorgungs- und Wiederverkaufs-URLs', async () => {
  const { buildRecyclingMapUrl, resaleSearchUrls } = await import('../src/lib/disposal.js');

  assert.match(buildRecyclingMapUrl('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)'), /^https:\/\/maps\.apple\.com\/\?q=Recyclinghof$/);
  assert.match(buildRecyclingMapUrl('Mozilla/5.0 (Linux; Android 14)'), /^geo:0,0\?q=Recyclinghof$/);
  assert.match(buildRecyclingMapUrl('Mozilla/5.0 (Windows NT 10.0)'), /google\.com\/maps\/search/);

  const urls = resaleSearchUrls('Dell Latitude 5420');
  assert.match(urls.kleinanzeigen, /kleinanzeigen\.de\/s-suchanfrage\.html\?keywords=Dell%20Latitude%205420/);
  assert.match(urls.ebay, /ebay\.de\/sch\/i\.html\?_nkw=Dell%20Latitude%205420/);
  assert.match(urls.ebay, /LH_Sold=1/);
});

test('URL-Routing: Slugs, Pfade und Rückweg', async () => {
  const {
    slugify, prettyDeviceName, guideSlugFromTitle,
    pathFor, parsePath, parseLegacyHash,
  } = await import('../src/lib/routing.js');

  // Slugs
  assert.equal(slugify('iPhone 14 Pro'), 'iphone-14-pro');
  assert.equal(slugify('Kühlschrank Bosch Serie 6'), 'kuehlschrank-bosch-serie-6');
  assert.equal(slugify('Straße & Co. (2021)'), 'strasse-co-2021');
  assert.equal(slugify('   '), '');

  // Rückweg: Slug → lesbarer Name
  assert.equal(prettyDeviceName('iphone-14-pro'), 'iPhone 14 Pro');
  assert.equal(prettyDeviceName('dell-latitude-5420'), 'Dell Latitude 5420');
  assert.equal(prettyDeviceName('lenovo-thinkpad-t14-gen-3'), 'Lenovo ThinkPad T14 Gen 3');
  assert.equal(prettyDeviceName('sony-wh-1000xm4'), 'Sony Wh 1000XM4');
  for (const name of ['iPhone 14 Pro', 'Dell Latitude 5420', 'Samsung Galaxy S21']) {
    assert.equal(prettyDeviceName(slugify(name)), name, name);
  }

  // Guide-Slug kürzt das Gerätepräfix ab
  assert.equal(guideSlugFromTitle('Dell Latitude 5420 Akku austauschen', 'Dell Latitude 5420'), 'akku-austauschen');
  assert.equal(guideSlugFromTitle('Akku austauschen', 'iPhone 14 Pro'), 'akku-austauschen');

  // Pfade
  assert.equal(pathFor('home'), '/');
  assert.equal(pathFor('scanner'), '/scanner');
  assert.equal(pathFor('help'), '/hilfe');
  assert.equal(pathFor('result', { deviceSlug: 'iphone-14-pro' }), '/device/iphone-14-pro');
  assert.equal(pathFor('result', { device: 'iPhone 14 Pro' }), '/device/iphone-14-pro');
  assert.equal(pathFor('guides', { deviceSlug: 'iphone-14-pro' }), '/device/iphone-14-pro/repairguides');
  assert.equal(pathFor('disposal', { deviceSlug: 'iphone-14-pro' }), '/device/iphone-14-pro/disposal');
  assert.equal(pathFor('details', { deviceSlug: 'iphone-14-pro' }), '/device/iphone-14-pro/details');
  assert.equal(pathFor('materials', { deviceSlug: 'iphone-14-pro' }), '/device/iphone-14-pro/materialien');
  assert.equal(pathFor('inspirationDetail', { inspirationId: 'dashcam' }), '/inspiration/dashcam');

  const guidePath = pathFor('guideDetail', {
    deviceSlug: 'dell-latitude-5420',
    guideId: 111,
    guideSlug: 'akku-austauschen',
  });
  assert.equal(guidePath, '/device/dell-latitude-5420/repairguides/111/akku-austauschen');
  assert.deepEqual(parsePath(guidePath), {
    screen: 'guideDetail',
    params: { deviceSlug: 'dell-latitude-5420', guideId: '111', guideSlug: 'akku-austauschen' },
  });

  // Rückweg ohne Slug
  assert.deepEqual(parsePath('/device/dell-latitude-5420/repairguides/111'), {
    screen: 'guideDetail',
    params: { deviceSlug: 'dell-latitude-5420', guideId: '111' },
  });

  // Weitere Routen
  assert.deepEqual(parsePath('/'), { screen: 'home', params: {} });
  assert.deepEqual(parsePath('/scanner'), { screen: 'scanner', params: {} });
  assert.deepEqual(parsePath('/hilfe'), { screen: 'help', params: {} });
  assert.deepEqual(parsePath('/device/iphone-14-pro'), {
    screen: 'result', params: { deviceSlug: 'iphone-14-pro' },
  });
  assert.deepEqual(parsePath('/device/iphone-14-pro/repairguides'), {
    screen: 'guides', params: { deviceSlug: 'iphone-14-pro' },
  });
  assert.deepEqual(parsePath('/device/iphone-14-pro/disposal'), {
    screen: 'disposal', params: { deviceSlug: 'iphone-14-pro' },
  });
  assert.deepEqual(parsePath('/device/iphone-14-pro/details'), {
    screen: 'details', params: { deviceSlug: 'iphone-14-pro' },
  });
  assert.deepEqual(parsePath('/device/iphone-14-pro/materialien'), {
    screen: 'materials', params: { deviceSlug: 'iphone-14-pro' },
  });
  assert.deepEqual(parsePath('/inspiration/dashcam'), {
    screen: 'inspirationDetail', params: { inspirationId: 'dashcam' },
  });

  // Unbekannte und kaputte Pfade fallen auf den Start zurück
  assert.deepEqual(parsePath('/gibtesnicht'), { screen: 'home', params: {} });
  assert.deepEqual(parsePath('/device/%E0%A4%A'), { screen: 'home', params: {} });

  // Alte Hash-Links
  assert.deepEqual(parseLegacyHash('#/guide/111'), {
    screen: 'guideDetail', params: { guideId: '111' },
  });
  assert.deepEqual(parseLegacyHash('#/result'), { screen: 'result', params: {} });
  assert.equal(parseLegacyHash(''), null);
  assert.equal(parseLegacyHash('#/unbekannt'), null);
});

test('Materialprofile: Klassenerkennung, Anteile, Mengen', async () => {
  const {
    detectProfileId, detectWeight, resolveMaterialProfile,
    formatMass, formatNumber,
  } = await import('../src/lib/materials.js');

  /* Gerätename → Geräteklasse (erster Treffer gewinnt) */
  assert.equal(detectProfileId('iPhone 14 Pro'), 'smartphone');
  assert.equal(detectProfileId('Samsung Galaxy S21'), 'smartphone');
  assert.equal(detectProfileId('Dell Latitude 5420'), 'laptop');
  assert.equal(detectProfileId('Lenovo ThinkPad T14 Gen 3'), 'laptop');
  assert.equal(detectProfileId('iPad Air'), 'tablet');
  assert.equal(detectProfileId('PlayStation 5'), 'console');
  assert.equal(detectProfileId('Nintendo Switch'), 'console');
  assert.equal(detectProfileId('Xbox Series X'), 'console');
  assert.equal(detectProfileId('Apple Watch Series 9'), 'wearable');
  assert.equal(detectProfileId('Sony Bravia LED-TV'), 'screen');
  assert.equal(detectProfileId('Samsung Fernseher'), 'screen');
  assert.equal(detectProfileId('Bosch Kühlschrank Serie 6'), 'cooling');
  assert.equal(detectProfileId('Thermomix TM6'), 'kitchen');
  assert.equal(detectProfileId('Miele Backofen'), 'cooking');
  assert.equal(detectProfileId('Miele Waschmaschine'), 'large');
  assert.equal(detectProfileId('Philips LED-Lampe'), 'lamp');
  assert.equal(detectProfileId('Sony WH-1000XM4'), 'audio');
  assert.equal(detectProfileId('Canon Kamera EOS R6'), 'camera');
  assert.equal(detectProfileId('HP LaserJet Drucker'), 'printer');
  assert.equal(detectProfileId('Fritzbox 7590'), 'network');
  assert.equal(detectProfileId('DJI Mavic 3'), 'drone');
  assert.equal(detectProfileId('Tesla Model 3'), 'vehicle');
  assert.equal(detectProfileId('Philips Hue Bridge'), 'smarthome');
  assert.equal(detectProfileId('Unbekanntes Ding'), 'generic');
  assert.equal(detectProfileId(''), 'generic');

  /* Anteile addieren sich immer auf genau 100 % */
  for (const device of [
    'iPhone 14 Pro', 'iPad Air', 'Dell Latitude 5420', 'Sony Bravia',
    'Bosch Kühlschrank', 'Miele Waschmaschine', 'Philips Lampe', 'Unbekannt',
  ]) {
    const profile = resolveMaterialProfile(device);
    const sum = profile.parts.reduce((acc, part) => acc + part.share, 0);
    assert.equal(Math.round(sum * 10) / 10, 100, device);
    assert.ok(profile.sources.length > 0, `${device} ohne Quelle`);
    assert.ok(profile.parts.every((part) => part.tone >= 1 && part.tone <= 6));
  }

  /* Gewicht: Herstellerangabe schlägt Klassendurchschnitt */
  assert.deepEqual(detectWeight('iPhone 14 Pro', 200), { grams: 206, exact: true });
  assert.deepEqual(detectWeight('iPhone 99', 200), { grams: 200, exact: false });

  const phone = resolveMaterialProfile('iPhone 14 Pro');
  assert.equal(phone.quality, 'measured');
  assert.equal(phone.weightG, 206);
  assert.equal(phone.metalsShare, 25);
  /* 25 % von 206 g = 51,5 g */
  const metals = phone.parts.find((part) => part.key === 'nonFerrous');
  assert.equal(Math.round(metals.grams * 10) / 10, 51.5);
  /* Streuung der Studie (25 ± 11 %) bleibt am Posten erhalten */
  assert.equal(metals.tolerance, 0.11);
  /* Die Studienkategorie heißt „Sonstige Elektronik“ (17 %); die Kennzahl
     „Elektronik & Platinen“ fasst Leiterplatten (21 %) mit ein. */
  assert.equal(phone.parts.find((part) => part.key === 'electronics').label, 'Sonstige Elektronik');
  assert.equal(phone.electronicsShare, 38);
  /* Ältere Modelle: Herstellerangabe schlägt den Klassendurchschnitt */
  assert.equal(resolveMaterialProfile('Samsung Galaxy S7').weightG, 152);
  assert.equal(resolveMaterialProfile('Samsung Galaxy S7').weightIsExact, true);
  /* Ohne Treffer bleibt der Klassendurchschnitt – und wird als solcher
     gekennzeichnet (weightIsExact false → UI zeigt „ca.“). */
  assert.equal(resolveMaterialProfile('Nokia 3310').weightIsExact, false);
  assert.ok(phone.contains.includes('Gold'));
  assert.equal(phone.elements.find((e) => e.symbol === 'Au').mg, 30);

  /* Tablet überträgt die Smartphone-Anteile, behält eigenes Gewicht */
  const tablet = resolveMaterialProfile('iPad Air');
  assert.equal(tablet.quality, 'derived');
  assert.equal(tablet.derivedFrom, 'Smartphone');
  assert.equal(tablet.weightG, 480);

  /* Unbekanntes Gerät: kein Studiendatum, aber vollständige Angaben */
  const generic = resolveMaterialProfile('Irgendein Gerät 3000');
  assert.equal(generic.quality, 'survey');
  assert.equal(generic.elements.length, 0);

  /* Formatierung */
  assert.equal(formatMass(0.03), '30 mg');
  assert.equal(formatMass(51.5), '52 g');
  assert.equal(formatMass(2.06), '2,1 g');
  assert.equal(formatMass(60000), '60,0 kg');
  assert.equal(formatNumber(37.5, 1), '37,5');
});

test('Gerätedaten: Datenblatt, Wikidata-Abgleich, Bauteilmassen', async () => {
  const {
    buildDeviceSpecs, screenAreaCm2, batteryMassG, displayMassG, batteryWattHours,
  } = await import('../src/lib/specs.js');
  const { resolveMaterialProfile } = await import('../src/lib/materials.js');
  const { scoreCandidate, extractSpecs, readQuantity } = await import('../functions/specs.js');

  /* Fläche: 6,1″ 19,5:9 ≈ 91 cm² */
  const area = screenAreaCm2(6.1, [2556, 1179]);
  assert.ok(area > 89 && area < 93, String(area));
  /* Diagonale allein reicht nicht: 19,5:9 hat bei gleicher Diagonale
     weniger Fläche als 16:9 */
  assert.ok(area < screenAreaCm2(6.1, [1920, 1080]));

  /* Kalibrierung: 12,38 Wh → ca. 50 g, 91 cm² → ca. 26 g */
  assert.equal(batteryWattHours({ mah: 3200 }), 12.32);
  assert.equal(batteryWattHours({ wh: 12.38 }), 12.38);
  assert.equal(Math.round(batteryMassG(12.38)), 51);
  assert.equal(Math.round(displayMassG(area)), 26);

  /* Datenblatt ohne Netz: alles außer Wikidata-Zeilen */
  const phone = buildDeviceSpecs('iPhone 14 Pro', null, 200);
  assert.equal(phone.weightG, 206);
  assert.equal(phone.weightBasis, 'datasheet');
  assert.equal(phone.batteryWh, 12.38);
  assert.equal(Math.round(phone.components.battery.grams), 51);
  assert.equal(Math.round(phone.components.display.grams), 26);
  assert.ok(phone.rows.some((row) => row.key === 'display' && row.source === 'datasheet'));
  assert.equal(phone.hasDeviceData, true);

  /* Wikidata ergänzt, überschreibt aber keine Datenblattwerte */
  const remote = {
    found: true,
    specs: {
      qid: 'Q113800722', label: 'iPhone 14 Pro', description: 'smartphone',
      massG: 206, heightMm: 148, widthMm: 72, thicknessMm: 7.9,
      releaseYear: 2022, manufacturer: 'Apple',
      wikidataUrl: 'https://www.wikidata.org/wiki/Q113800722',
    },
  };
  const merged = buildDeviceSpecs('iPhone 14 Pro', remote, 200);
  assert.equal(merged.weightBasis, 'datasheet');
  assert.ok(merged.rows.some((row) => row.key === 'dimensions' && row.source === 'wikidata'));
  assert.ok(merged.sources.some((source) => source.key === 'wikidata'));
  assert.equal(merged.rows.find((row) => row.key === 'release').source, 'datasheet');

  /* Gerät ohne Datenblatt: Masse aus Wikidata, keine Bauteile */
  const laptopRemote = {
    found: true,
    specs: {
      qid: 'Q106659576', label: 'Dell Latitude 5420', description: 'business laptop',
      massG: 1520, heightMm: 323, widthMm: 220, thicknessMm: 20,
      releaseYear: 2021, manufacturer: 'Dell',
      wikidataUrl: 'https://www.wikidata.org/wiki/Q106659576',
    },
  };
  const laptop = buildDeviceSpecs('Dell Latitude 5420', laptopRemote, 1500);
  assert.equal(laptop.weightBasis, 'wikidata');
  assert.equal(laptop.weightG, 1520);
  assert.equal(laptop.components.battery, null);
  assert.equal(laptop.components.display, null);

  /* Ohne alles: Klassenstandard */
  const bare = buildDeviceSpecs('Unbekanntes Gerät', null, 1200);
  assert.equal(bare.weightBasis, 'class');
  assert.equal(bare.hasDeviceData, false);

  /* Bilanz mit Bauteilen: Summe 100 %, Akku und Display vorne */
  const profile = resolveMaterialProfile('iPhone 14 Pro', merged);
  assert.equal(profile.componentsUsed, true);
  assert.equal(profile.weightG, 206);
  assert.deepEqual(profile.parts.slice(0, 2).map((part) => part.key), ['battery', 'display']);
  assert.equal(profile.parts[0].basis, 'device');
  assert.equal(Math.round(profile.parts.reduce((acc, part) => acc + part.share, 0)), 100);
  /* Restanteile bleiben in ihrer relativen Reihenfolge */
  const rest = profile.parts.slice(2);
  assert.deepEqual(rest.map((part) => part.key), ['plastic', 'nonFerrous', 'pcb', 'electronics']);
  assert.ok(rest.every((part) => part.basis === 'class'));
  /* Metadaten der Klassenanteile bleiben auch nach der Bauteil-Rechnung */
  const pcbPart = rest.find((part) => part.key === 'pcb');
  assert.ok(pcbPart.contains.includes('Gold'));
  assert.equal(pcbPart.recyclable, 'sehr gut');
  assert.ok(profile.contains.includes('Gold'));
  /* 1,5 g Gold bleiben unabhängig von der Bilanz */
  assert.equal(profile.elements.find((element) => element.symbol === 'Au').mg, 30);

  /* Wikidata-Abgleich: Zahlen müssen passen, sonst kein Treffer */
  assert.equal(scoreCandidate('Dell Latitude 5420', { label: 'Dell Latitude' }), 0);
  assert.equal(scoreCandidate('Dell Latitude 5420', { label: 'Dell Latitude 5420' }), 1);
  assert.equal(scoreCandidate('iPhone 14 Pro', { label: 'IPhone 14 Pro' }), 1);
  assert.equal(scoreCandidate('iPhone 14 Pro Max', { label: 'IPhone 14 Pro' }), 0);

  /* Einheiten: Gramm/Kilogramm, Millimeter/Zentimeter */
  const grams = { mainsnak: { datavalue: { value: { amount: '+206', unit: 'http://www.wikidata.org/entity/Q41803' } } } };
  const kilos = { mainsnak: { datavalue: { value: { amount: '+1.24', unit: 'http://www.wikidata.org/entity/Q11570' } } } };
  const cm = { mainsnak: { datavalue: { value: { amount: '+7.85', unit: 'http://www.wikidata.org/entity/Q218593' } } } };
  assert.equal(readQuantity(grams, 'g'), 206);
  assert.equal(readQuantity(kilos, 'g'), 1240);
  assert.equal(readQuantity(cm, 'mm'), 78.5);
  assert.equal(readQuantity(grams, 'mm'), null);

  const specs = extractSpecs({
    id: 'Q1',
    labels: { de: { value: 'Testgerät' } },
    descriptions: {},
    claims: {
      P2067: [grams],
      P2049: [cm],
      P577: [{ mainsnak: { datavalue: { value: { time: '+2021-03-04T00:00:00Z' } } } }],
      P31: [{ mainsnak: { datavalue: { value: { 'entity-type': 'item', id: 'Q8076' } } } }],
    },
  });
  assert.equal(specs.massG, 206);
  assert.equal(specs.widthMm, 79);
  assert.equal(specs.releaseYear, 2021);
  assert.equal(specs.label, 'Testgerät');
  assert.deepEqual(specs.instanceOfIds, ['Q8076']);
});

test('Gegenprobe: fremde Wikidata-Daten werden verworfen', async () => {
  const { specsMatchDevice, buildDeviceSpecs } = await import('../src/lib/specs.js');

  const iphone = {
    qid: 'Q113800722',
    label: 'iPhone 14 Pro',
    description: 'smartphone by Apple',
    massG: 206,
    wikidataUrl: 'https://www.wikidata.org/wiki/Q113800722',
  };
  assert.equal(specsMatchDevice('iPhone 14 Pro', iphone), true);
  assert.equal(specsMatchDevice('Dell Latitude 5420', iphone), false);
  assert.equal(specsMatchDevice('iPhone 14 Pro Max', iphone), false);
  assert.equal(specsMatchDevice('', iphone), false);

  /* Ein falscher Treffer darf das Gewicht nicht überschreiben */
  const laptop = buildDeviceSpecs('Dell Latitude 5420', { found: true, specs: iphone }, 1520);
  assert.equal(laptop.weightBasis, 'class');
  assert.equal(laptop.weightG, 1520);
  assert.equal(laptop.rows.some((row) => row.key === 'manufacturer'), false);
});

test('Gerätefakten für den Reparaturassistenten', async () => {
  const { buildDeviceFacts } = await import('../src/lib/aiContext.js');
  const { normalizeFacts, factsTexts, factsToBundle } = await import('../functions/facts.js');

  /* Der Client schickt Rohwerte, keine formatierten Strings. */
  const facts = buildDeviceFacts('Samsung Galaxy S7');
  assert.equal(facts.className, 'Smartphone');
  assert.equal(facts.quality, 'Studiendaten');
  assert.equal(facts.weightG, 152);
  assert.equal(facts.weightIsExact, true);
  assert.equal(facts.elements.find((element) => element.symbol === 'Au').mg, 30);
  assert.equal(facts.parts.find((part) => part.label === 'Sonstige Elektronik').share, 17);
  const pcb = facts.parts.find((part) => part.label === 'Leiterplatten');
  assert.equal(pcb.share, 21);
  assert.ok(pcb.grams > 0);
  assert.ok(pcb.contains.includes('Gold'), 'Leiterplatten nennen ihre Rohstoffe');
  assert.match(pcb.examples, /Platinen/);
  assert.ok(facts.contains.includes('Gold'), 'Rohstoffliste des Screens geht mit');
  assert.equal(facts.electronicsShare, 38);
  assert.ok(facts.sources[0].url.startsWith('https://doi.org/'));

  /* Der Worker prüft und begrenzt die Eingabe. */
  const normalized = normalizeFacts(facts);
  assert.equal(normalized.elements.length, 5);
  assert.equal(normalizeFacts(null), null);
  assert.equal(normalizeFacts({}), null);
  /* Unsinnige Werte fallen raus, statt im Prompt zu landen. */
  const polluted = normalizeFacts({
    parts: [{ label: 'Kunststoffe', share: 37 }, { label: '', share: 10 }, { label: 'X', share: -5 }],
    elements: [{ label: 'Gold', mg: 'viel' }],
    sources: [{ label: 'Quelle', url: 'javascript:alert(1)' }],
  });
  assert.equal(polluted.parts.length, 1);
  assert.equal(polluted.elements.length, 0);
  assert.equal(polluted.sources[0].url, '');
  assert.deepEqual(normalized.parts.find((part) => part.label === 'Leiterplatten').contains, [
    'Gold', 'Silber', 'Palladium', 'Kupfer', 'Zinn',
  ]);

  /* Prompt-Block: Schätzungen sind als solche formuliert. */
  const texts = factsTexts(normalized);
  assert.match(texts.material, /Geräteklasse: Smartphone/);
  assert.match(texts.material, /Gewicht: 152 g \(Herstellerangabe/);
  assert.match(texts.material, /≈ 25 % · ± 11 %/);
  assert.match(texts.material, /Leiterplatten \(Platinen mit Edelmetallkontakten\).*enthält: Gold/);
  assert.match(texts.material, /Elektronik & Platinen gesamt: ≈ 38 %/);
  assert.match(texts.material, /keine Stückzahlen/);
  assert.match(texts.elements, /Gold \(Au\): 30 mg je Gerät/);

  /* Ohne Herstellerangabe steht „ca.“ am Gewicht. */
  const classOnly = normalizeFacts({ className: 'Smartphone', weightG: 200 });
  assert.match(factsTexts(classOnly).material, /Gewicht: ca\. 200 g/);

  /* Fakten werden zu einer zitierfähigen Quelle mit zwei Chunks. */
  const bundle = factsToBundle(normalized);
  assert.equal(bundle.source.type, 'app');
  assert.equal(bundle.chunks.length, 2);
  assert.ok(bundle.chunks.every((chunk) => chunk.sourceId === bundle.source.id));
  assert.ok(bundle.chunks.some((chunk) => /Gold/.test(chunk.text)));

  /* Technische Daten des Einzelheiten-Screens gehen ebenfalls mit. */
  const withSpecs = normalizeFacts(
    buildDeviceFacts('iPhone 14 Pro', {
      rows: [
        { key: 'battery', label: 'Akku', value: '3.200 mAh (12,4 Wh)', source: 'datasheet' },
        { key: 'display', label: 'Display', value: '6,1 Zoll', source: 'datasheet' },
        { key: 'dimensions', label: 'Abmessungen', value: '147,5 × 71,5 × 7,9 mm', source: 'wikidata' },
      ],
    })
  );
  assert.equal(withSpecs.specs.length, 3);
  const specTexts = factsTexts(withSpecs);
  assert.match(specTexts.specs, /Akku: 3\.200 mAh \(12,4 Wh\) \(Datenblatt\)/);
  assert.match(specTexts.specs, /Abmessungen: .* \(Wikidata\)/);
  assert.equal(factsToBundle(withSpecs).chunks.length, 3);
});

test('App-Daten: fehlendes Zitat wird deterministisch ergänzt', async () => {
  const { citeAppFacts } = await import('../functions/rag.js');
  const chunks = [
    { id: 'c9002', sourceId: 'app-material', text: 'Rohstoffmengen je Gerät:\n- Gold (Au): 30 mg je Gerät' },
  ];

  /* Modell nennt den Wert, vergisst aber das Zitat → Zitat wird gesetzt */
  assert.equal(citeAppFacts('Enthält etwa 30 mg Gold.', chunks), 'Enthält etwa 30 mg [c9002] Gold.');
  /* Vorhandenes Zitat bleibt unangetastet (kein doppeltes [c9002]) */
  assert.equal(citeAppFacts('Enthält etwa 30 mg Gold [c9002].', chunks), 'Enthält etwa 30 mg Gold [c9002].');
  /* Werte, die nicht in den App-Daten stehen, werden nicht erfunden */
  assert.equal(citeAppFacts('Enthält etwa 99 mg Gold.', chunks), 'Enthält etwa 99 mg Gold.');
  assert.equal(citeAppFacts('Ohne Quellen.', []), 'Ohne Quellen.');

  /* Einheiten und Dezimaltrenner werden sprachunabhängig erkannt. */
  assert.equal(
    citeAppFacts('It contains 30 milligrams of gold.', chunks),
    'It contains 30 milligrams [c9002] of gold.'
  );
  assert.equal(
    citeAppFacts('Contiene 30 miligramos de oro.', chunks),
    'Contiene 30 miligramos [c9002] de oro.'
  );
  const materialChunk = {
    id: 'c9001',
    sourceId: 'app-material',
    text: '- Leiterplatten: ≈ 21 % · ca. 43 g\nGewicht: 206 g',
  };
  assert.equal(
    citeAppFacts('Il y a 21 pour cent de cartes.', [materialChunk]),
    'Il y a 21 pour cent [c9001] de cartes.'
  );
  assert.equal(
    citeAppFacts('Circuits are 21.0 % of the mass.', [materialChunk]),
    'Circuits are 21.0 % [c9001] of the mass.'
  );
});

test('App-Daten bleiben bei jeder Frage vollständig, auch mehrsprachig', async () => {
  const { buildDeviceFacts } = await import('../src/lib/aiContext.js');
  const { normalizeFacts, withFacts } = await import('../functions/facts.js');
  const {
    selectChunks, questionTokens, buildAskMessages, normalizeLanguage, languageLabel,
    detectQuestionLanguage, detectHistoryLanguage,
  } = await import('../functions/rag.js');

  const facts = normalizeFacts(
    buildDeviceFacts('Samsung Galaxy S7', {
      rows: [{ key: 'battery', label: 'Akku', value: '3.000 mAh', source: 'datasheet' }],
    })
  );

  /* Viele konkurrierende Quellen, die auf die Frage passen würden. */
  const base = {
    sources: Array.from({ length: 8 }, (_, index) => ({
      id: `s${index + 1}`,
      type: 'ifixit',
      title: `Guide ${index + 1}`,
      url: `https://example.org/${index + 1}`,
    })),
    chunks: Array.from({ length: 8 }, (_, index) => ({
      id: `c${index + 1}`,
      sourceId: `s${index + 1}`,
      heading: `Schritt ${index + 1}`,
      text: 'Open the case. Circuit boards and gold contacts. Leiterplatten und Gold prüfen.',
    })),
    images: [],
    steps: [],
  };

  const bundle = withFacts(base, facts);
  assert.ok(bundle.sources.some((source) => source.type === 'app'));

  for (const question of [
    'How many circuit boards and how much gold are in it?',
    '¿Cuántas placas de circuito y cuánto oro contiene?',
    'Combien de cartes de circuit et combien d’or ?',
    'Сколько золота и плат внутри?',
    '设备里有多少金和电路板？',
    /* Tippfehler im Suchwort — darf die Datenbasis nicht verdrängen. */
    'Wie viele leiterplaten sind drinne?',
    '',
  ]) {
    const picked = selectChunks(bundle, question);
    assert.deepEqual(
      picked.slice(0, 3).map((chunk) => chunk.id),
      ['c9001', 'c9002', 'c9003'],
      question
    );
    assert.ok(picked.length >= 3 && picked.length <= 9, question);
  }

  /* Unicode-Tokenisierung statt nur a–z. */
  assert.ok(questionTokens('Сколько золота?').includes('золота'));
  assert.ok(questionTokens('¿Cuánto oro contiene?').includes('oro'));
  assert.ok(questionTokens('设备里有多少金？').some((token) => token.includes('金')));

  const messages = buildAskMessages({
    device: 'Samsung Galaxy S7',
    question: 'How much gold is in it?',
    history: [],
    chunks: selectChunks(bundle, 'How much gold is in it?'),
    sources: bundle.sources,
    language: 'en-US',
    languageSource: 'browser',
  });
  const prompt = JSON.stringify(messages);
  assert.match(prompt, /Antworte in der unter „Antwortsprache“ genannten Sprache/);
  assert.match(prompt, /Antwortsprache: English \(en-us\) – Browsersprache des Nutzers/);
  assert.match(prompt, /Leiterplatten/);
  assert.match(prompt, /c9001/);
  assert.match(prompt, /vollständig/);

  /* Die Frage schlägt die Browsersprache: deutsch im englischen Browser. */
  assert.equal(detectQuestionLanguage('Wie viel Gold steckt im Gerät?'), 'de');
  assert.equal(detectQuestionLanguage('How much gold is in the device?'), 'en');
  assert.equal(detectQuestionLanguage('¿Cuánto oro contiene el dispositivo?'), 'es');
  assert.equal(detectQuestionLanguage('Combien d’or contient l’appareil ?'), 'fr');
  assert.equal(detectQuestionLanguage('Quanto oro contiene il dispositivo?'), 'it');
  assert.equal(detectQuestionLanguage('Quanto ouro contém o aparelho?'), 'pt');
  assert.equal(detectQuestionLanguage('Hoeveel weegt het apparaat?'), 'nl');
  assert.equal(detectQuestionLanguage('Ile waży urządzenie?'), 'pl');
  assert.equal(detectQuestionLanguage('Cihaz ne kadar ağır?'), 'tr');
  assert.equal(detectQuestionLanguage('Сколько золота внутри?'), 'ru');
  assert.equal(detectQuestionLanguage('设备里有多少金？'), 'zh');
  /* Kurz und mehrdeutig → kein Treffer, Fallback bleibt. */
  assert.equal(detectQuestionLanguage('Gold?'), '');
  assert.equal(detectQuestionLanguage(''), '');
  /* Follow-up erbt die Sprache der letzten eindeutigen Frage. */
  assert.equal(
    detectHistoryLanguage([
      { role: 'user', content: 'Wie viel Gold steckt drin?' },
      { role: 'assistant', content: 'Rund 30 mg.' },
      { role: 'user', content: 'Und Silber?' },
    ]),
    'de'
  );
  assert.equal(detectHistoryLanguage([{ role: 'assistant', content: 'How much?' }]), '');

  const germanPrompt = JSON.stringify(
    buildAskMessages({
      device: 'Samsung Galaxy S7',
      question: 'Wie viel Gold steckt im Gerät?',
      history: [],
      chunks: selectChunks(bundle, 'Wie viel Gold steckt im Gerät?'),
      sources: bundle.sources,
      language: 'de',
      languageSource: 'question',
    })
  );
  assert.match(germanPrompt, /Antwortsprache: Deutsch \(de\) – erkannt aus der aktuellen Frage/);

  /* Browsersprache: nur gültige BCP-47-Kennungen, sonst App-Fallback. */
  assert.equal(normalizeLanguage('de-DE'), 'de-de');
  assert.equal(normalizeLanguage(' pt_BR '), 'pt-br');
  assert.equal(normalizeLanguage('en-US<script>'), '');
  assert.equal(normalizeLanguage(''), '');
  assert.equal(languageLabel('en-US'), 'English');
  assert.equal(languageLabel('pt-BR'), 'Português');
  assert.equal(languageLabel('xx-YY'), 'xx-yy');
});
