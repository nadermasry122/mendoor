import { test, expect, DEVICE, gotoResult, openedLinks } from './fixtures.js';

/*
 * Ergebnis-Screen: jede Menüzeile, jedes Disclosure und jeder
 * Ergebnis-Eintrag (Community, Archiv, Websuche) — inklusive Lade-,
 * Leer- und Fehlerpfaden mit „Erneut versuchen“.
 */

test.describe('Ergebnis-Screen', () => {
  test('Zurück führt zum Scanner', async ({ page }) => {
    await gotoResult(page);
    await page.locator('.result-header .back-btn').click();
    await expect(page.locator('.scanner-screen')).toBeVisible();
  });

  test('Produktkarte zeigt die Geräteklasse passend zum Gerät', async ({ page }) => {
    await gotoResult(page, 'Dell Latitude 5420');
    await expect(page.locator('.product-tag')).toContainText('Notebook');

    await gotoResult(page, 'iPhone 14 Pro');
    await expect(page.locator('.product-tag')).toContainText('Smartphone');

    await gotoResult(page, 'PlayStation 5');
    await expect(page.locator('.product-tag')).toContainText('Spielkonsole');

    await gotoResult(page, 'Tesla Model 3');
    await expect(page.locator('.product-tag')).toContainText('Fahrzeug');

    await gotoResult(page, 'Thermomix TM6');
    await expect(page.locator('.product-tag')).toContainText('Küchengerät');

    await gotoResult(page, 'Samsung Fernseher');
    await expect(page.locator('.product-tag')).toContainText('Bildschirm / Fernseher');

    await gotoResult(page, 'Unbekanntes Ding');
    await expect(page.locator('.product-tag')).toContainText('Elektrogerät');
  });

  test('Wikidata-Beschreibung verfeinert die Geräteklasse bei Modellnamen', async ({ page }) => {
    await gotoResult(page, 'Samsung UE50AU8079');
    await expect(page.locator('.product-tag')).toContainText('Bildschirm / Fernseher');
  });

  test('Menüzeile „Einzelheiten“ öffnet Gerätedaten und Materialzusammensetzung zusammen', async ({ page }) => {
    await gotoResult(page);

    await page.locator('button.menu-item', { hasText: 'Einzelheiten' }).click();
    await expect(page.locator('.screen-header h1')).toHaveText('Gerätedetails');
    await expect(page.locator('.details-fact')).toHaveCount(3);
    await expect(page.locator('#technik')).toBeVisible();
    await expect(page.locator('#materialien')).toBeVisible();

    await page.locator('.screen-header .back-btn').click();
    await expect(page.locator('.product-card h2')).toBeVisible();
  });

  test('Materialzusammensetzung: Diagramm, Tabelle und Quellen', async ({ page }) => {
    await gotoResult(page);
    await page.locator('button.menu-item', { hasText: 'Einzelheiten' }).click();

    const card = page.locator('#materialien');
    await expect(card.locator('.mat-donut__arc')).toHaveCount(4);
    await expect(card.locator('.mat-table tbody tr')).toHaveCount(4);
    await expect(card.locator('.mat-table tbody tr').first()).toContainText('Eisenmetalle');
    await expect(card.locator('.details-quality')).toHaveText('Branchenerhebung');

    /* Auswahl über die Legende setzt die Mitte des Rings */
    await card.locator('.mat-legend__item', { hasText: 'Kunststoffe' }).click();
    await expect(card.locator('.mat-donut__center')).toContainText('Kunststoffe');
    await expect(card.locator('.mat-table tbody tr.is-active')).toHaveCount(1);

    await expect(page.locator('.details-sources a')).toHaveCount(1);
    await expect(page.locator('.details-sources a')).toHaveAttribute('href', /doi\.org\/10\.5281/);
  });

  test('Technische Daten: Datenblatt und Wikidata getrennt gekennzeichnet', async ({ page }) => {
    await gotoResult(page, 'iPhone 14 Pro');
    await page.locator('button.menu-item', { hasText: 'Einzelheiten' }).click();

    const card = page.locator('#technik');
    await expect(card.locator('.spec-row', { hasText: 'Display' })).toContainText('6,1″');
    await expect(card.locator('.spec-row', { hasText: 'Akku' })).toContainText('3.200 mAh');
    await expect(card.locator('.spec-row', { hasText: 'Prozessor' })).toContainText('A16 Bionic');

    /* Quelle steht an jeder Zeile */
    await expect(card.locator('.spec-row', { hasText: 'Display' }).locator('.spec-src')).toHaveText('Datenblatt');
    await expect(card.locator('.spec-row', { hasText: 'Hersteller' }).locator('.spec-src')).toHaveText('Wikidata');

    /* Wikidata-Link im Fuß der Karte */
    await expect(card.locator('a[href*="wikidata.org"]')).toHaveCount(1);
  });

  test('Ohne Wikidata-Treffer bleibt die Seite vollständig', async ({ page }) => {
    page.mock.emptySpecs = true;
    await gotoResult(page, 'iPhone 14 Pro');

    await page.locator('button.menu-item', { hasText: 'Einzelheiten' }).click();

    /* Datenblattwerte bleiben, Wikidata-Zeilen fehlen */
    await expect(page.locator('#technik .spec-row', { hasText: 'Display' })).toBeVisible();
    await expect(page.locator('#technik .spec-row', { hasText: 'Hersteller' })).toHaveCount(0);
    await expect(page.locator('#materialien .mat-table tbody tr')).toHaveCount(6);
  });

  test('Wikidata-Fehler bricht die Details nicht ab', async ({ page }) => {
    page.mock.failSpecs = true;
    await gotoResult(page, 'iPhone 14 Pro');

    await page.locator('button.menu-item', { hasText: 'Einzelheiten' }).click();

    await expect(page.locator('#materialien')).toBeVisible();
    await expect(page.locator('#materialien .mat-table tbody tr')).toHaveCount(6);
    await expect(page.locator('.details-fact', { hasText: 'Gewicht' })).toContainText('206 g');
  });

  test('Smartphone: Studiendaten und Edelmetallmengen', async ({ page }) => {
    await gotoResult(page, 'iPhone 14 Pro');

    /* Kennzahlen auf dem Ergebnis-Screen stammen aus dem Materialprofil und
       sind als Schätzwerte gekennzeichnet (Studienmittel, keine Messung). */
    await expect(page.locator('.score-pill', { hasText: 'Metalle' })).toContainText('≈');
    await expect(page.locator('.score-pill', { hasText: 'Metalle' })).toContainText(/\d+ %/);
    await expect(page.locator('.score-pill', { hasText: 'Elektronik & Platinen' })).toContainText(
      '≈'
    );
    await expect(page.locator('.score-pill', { hasText: 'Gewicht' })).toContainText('206 g');
    await expect(page.locator('.score-note')).toContainText('Schätzwerte');

    /* Die Statuskarte steht unter der Tab-Auswahl, nicht darüber. */
    const statusBelowTabs = await page.evaluate(() => {
      const list = document.querySelector('.result-main .menu-list');
      const status = document.querySelector('.result-main .service-status');
      if (!list || !status) return false;
      return Boolean(list.compareDocumentPosition(status) & Node.DOCUMENT_POSITION_FOLLOWING);
    });
    expect(statusBelowTabs).toBe(true);

    await page.locator('button.menu-item', { hasText: 'Einzelheiten' }).click();

    await expect(page.locator('#materialien .details-quality')).toHaveText('Studiendaten');

    /* Akku und Display sind aus den Gerätedaten berechnet und stehen vorn */
    const rows = page.locator('#materialien .mat-table tbody tr');
    await expect(rows).toHaveCount(6);
    await expect(rows.nth(0)).toContainText('Akku');
    await expect(rows.nth(1)).toContainText('Display & Glas');
    await expect(page.locator('.mat-table__basis')).toHaveCount(2);
    await expect(page.locator('.mat-elements li')).toHaveCount(5);
    await expect(page.locator('.mat-elements li', { hasText: 'Gold' })).toContainText('30 mg');

    /* Gewicht aus Herstellerangabe, nicht aus dem Klassen-Durchschnitt */
    await expect(page.locator('.details-fact', { hasText: 'Gewicht' })).toContainText('206 g');
  });

  test('Gewicht: Herstellerangabe ohne Zusatz, Klasse als „ca.“', async ({ page }) => {
    page.mock.failSpecs = true;
    await gotoResult(page, 'Samsung Galaxy S7');

    /* Herstellerangabe aus WEIGHT_OVERRIDES → exakter Wert, kein „ca.“ */
    await expect(page.locator('.score-pill', { hasText: 'Gewicht' })).toContainText('152 g');
    await expect(page.locator('.score-pill', { hasText: 'Gewicht' })).not.toContainText('ca.');

    /* Unbekanntes Modell: nur der Klassendurchschnitt → „ca.“ */
    await gotoResult(page, 'Nokia 3310');
    await expect(page.locator('.score-pill', { hasText: 'Gewicht' })).toContainText('ca. 200 g');
  });

  test('„Gerät kaputt?“ öffnet Entsorgung und Karten-App', async ({ page }) => {
    await gotoResult(page);
    await page.locator('button.menu-item', { hasText: 'Gerät kaputt?' }).click();

    await expect(page.locator('.screen-header h1')).toHaveText('Gerät kaputt?');
    await expect(page.locator('.disposal-map')).toContainText('Recyclinghof in der Nähe');
    await expect(page.locator('.disposal-links a', { hasText: 'Kleinanzeigen' })).toHaveAttribute(
      'href',
      /kleinanzeigen\.de/
    );
    await expect(page.locator('.disposal-links a', { hasText: 'eBay' })).toHaveAttribute(
      'href',
      /ebay\.de/
    );

    await page.locator('.disposal-map').click();
    const links = await openedLinks(page);
    expect(
      links.some(
        (url) =>
          url.includes('google.com/maps') ||
          url.includes('maps.apple.com') ||
          url.startsWith('geo:')
      )
    ).toBe(true);

    await page.locator('.screen-header .back-btn').click();
    await expect(page.locator('.product-card h2')).toBeVisible();
  });

  test('„Repairguides“ öffnet die Anleitungsliste', async ({ page }) => {
    await gotoResult(page);
    await page.locator('button.menu-item', { hasText: 'Repairguides' }).click();
    await expect(page.locator('.screen-header h1')).toHaveText('Repairguides');
    await expect(page.locator('.guide-card')).toHaveCount(2);
  });

  test('Disclosure: immer nur ein Bereich offen', async ({ page }) => {
    await gotoResult(page);

    const community = page.locator('.disclosure', { hasText: 'Community & Foren' });
    const combined = page.locator('.disclosure', { hasText: 'Web-Suche & Archiv' });

    await community.locator('> button.menu-item').click();
    await expect(community).toHaveAttribute('data-open', 'true');

    await combined.locator('> button.menu-item').click();
    await expect(combined).toHaveAttribute('data-open', 'true');
    await expect(community).toHaveAttribute('data-open', 'false');

    await combined.locator('> button.menu-item').click();
    await expect(combined).toHaveAttribute('data-open', 'false');
  });

  test('Community: jede Subreddit-Kachel öffnet die Suche', async ({ page }) => {
    await gotoResult(page);
    await page.locator('.disclosure', { hasText: 'Community & Foren' }).locator('> button.menu-item').click();

    const tiles = page.locator('.subreddit-card');
    await expect(tiles).toHaveCount(5);

    for (let index = 0; index < 5; index += 1) {
      await tiles.nth(index).click();
    }

    const links = await openedLinks(page);
    expect(links).toHaveLength(5);
    expect(links[0]).toContain('reddit.com/r/fixit/search');
    expect(links[4]).toContain('reddit.com/r/homelab/search');
    expect(decodeURIComponent(links[0])).toContain(DEVICE);
  });

  test('Archiv: Einträge öffnen, Leerzustand und Fehlerpfad', async ({ page }) => {
    await gotoResult(page);
    const panel = page.locator('.disclosure', { hasText: 'Web-Suche & Archiv' });
    const archive = panel.locator('[data-panel="archive"]');

    await panel.locator('> button.menu-item').click();
    await expect(archive.locator('.row-item')).toHaveCount(2);
    await archive.locator('.row-item').first().click();
    await expect.poll(async () => (await openedLinks(page)).length).toBe(1);
    expect((await openedLinks(page))[0]).toContain('archive.org/details/manual-1');

    /* Fehler → Wiederholen (Mock wird vorher auf Erfolg gestellt) */
    page.mock.failArchive = true;
    await panel.locator('> button.menu-item').click(); // zu
    await panel.locator('> button.menu-item').click(); // wieder auf → lädt nicht neu (Cache)
    await expect(archive.locator('.row-item')).toHaveCount(2);
  });

  test('Archiv: Fehlerzustand bietet Wiederholen an', async ({ page }) => {
    page.mock.failArchive = true;
    await gotoResult(page);
    const panel = page.locator('.disclosure', { hasText: 'Web-Suche & Archiv' });
    const archive = panel.locator('[data-panel="archive"]');
    await panel.locator('> button.menu-item').click();

    await expect(archive).toContainText('Verbindung fehlgeschlagen');
    page.mock.failArchive = false;
    await archive.getByRole('button', { name: 'Erneut versuchen' }).click();
    await expect(archive.locator('.row-item')).toHaveCount(2);
  });

  test('Archiv: Leerzustand verlinkt auf archive.org', async ({ page }) => {
    page.mock.emptyArchive = true;
    await gotoResult(page);
    const panel = page.locator('.disclosure', { hasText: 'Web-Suche & Archiv' });
    const archive = panel.locator('[data-panel="archive"]');
    await panel.locator('> button.menu-item').click();

    await expect(archive).toContainText('Keine Dokumente gefunden');
    await archive.getByRole('button', { name: 'Auf archive.org suchen' }).click();
    await expect.poll(async () => (await openedLinks(page)).length).toBe(1);
    expect((await openedLinks(page))[0]).toContain('archive.org/search');
  });

  test('Websuche: Einträge öffnen und Leerzustand', async ({ page }) => {
    await gotoResult(page);
    const panel = page.locator('.disclosure', { hasText: 'Web-Suche & Archiv' });
    const web = panel.locator('[data-panel="websearch"]');
    await panel.locator('> button.menu-item').click();

    await expect(web.locator('.row-item')).toHaveCount(2);
    await web.locator('.row-item').first().click();
    await expect.poll(async () => (await openedLinks(page)).length).toBe(1);
    expect((await openedLinks(page))[0]).toContain('repair.example');
  });

  test('Websuche: Leerzustand und Google-Fallback', async ({ page }) => {
    page.mock.emptyWeb = true;
    await gotoResult(page);
    const panel = page.locator('.disclosure', { hasText: 'Web-Suche & Archiv' });
    const web = panel.locator('[data-panel="websearch"]');
    await panel.locator('> button.menu-item').click();

    await expect(web).toContainText('Keine Artikel gefunden');
    await web.getByRole('button', { name: 'Auf Google suchen' }).click();
    await expect.poll(async () => (await openedLinks(page)).length).toBe(1);
    expect((await openedLinks(page))[0]).toContain('google.com/search');
  });

  test('Websuche: Fehlerzustand mit Wiederholen und Google-Fallback', async ({ page }) => {
    page.mock.failWeb = true;
    await gotoResult(page);
    const panel = page.locator('.disclosure', { hasText: 'Web-Suche & Archiv' });
    const web = panel.locator('[data-panel="websearch"]');
    await panel.locator('> button.menu-item').click();

    await expect(web).toContainText('Verbindung fehlgeschlagen');
    await web.getByRole('button', { name: 'Stattdessen auf Google suchen' }).click();
    await expect.poll(async () => (await openedLinks(page)).length).toBe(1);

    page.mock.failWeb = false;
    await web.getByRole('button', { name: 'Erneut versuchen' }).click();
    await expect(web.locator('.row-item')).toHaveCount(2);
  });

  test('Bottom-Navigation auf dem Ergebnis-Screen', async ({ page }) => {
    await gotoResult(page);
    await page.locator('.nav-btn', { hasText: 'Profil' }).click();
    await expect(page.locator('.toast[data-show="true"]')).toHaveText('Profil – coming soon');

    await page.locator('.nav-btn', { hasText: 'Start' }).click();
    await expect(page.locator('.hero')).toBeVisible();

    await page.locator('.nav-scan').click();
    await expect(page.locator('.scanner-screen')).toBeVisible();
  });
});
