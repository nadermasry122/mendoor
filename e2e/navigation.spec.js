import { test, expect, DEVICE, gotoResult, openedLinks } from './fixtures.js';

/*
 * Audit: jeder klickbare Punkt und die URL, die daraus entsteht.
 *
 * Standard-Gerät der Fixtures: „Dell Latitude 5420“ → /device/dell-latitude-5420
 */
const RESULT = '/device/dell-latitude-5420';
const path = (page) => new URL(page.url()).pathname;

test.describe('Klick-Audit: Startseite', () => {
  test('Scankachel und Scan-Button führen auf /scanner', async ({ page }) => {
    await page.goto('/');
    expect(path(page)).toBe('/');

    await page.locator('.scanner-box').click();
    expect(path(page)).toBe('/scanner');

    await page.locator('.cam-topbar .icon-btn[aria-label="Zurück"]').click();
    expect(path(page)).toBe('/');

    await page.locator('.nav-scan').click();
    expect(path(page)).toBe('/scanner');
  });

  test('Kategorie-Chips ändern die URL nicht, nur die Auswahl', async ({ page }) => {
    await page.goto('/');
    const labels = ['Kühlsysteme', 'Bildschirme', 'Lampen', 'Großgeräte', 'Kleingeräte', 'IT & Telekom'];

    for (const label of labels) {
      const chip = page.locator('.cat-chip', { hasText: label });
      await chip.click();
      await expect(chip).toHaveAttribute('aria-pressed', 'true');
      expect(path(page)).toBe('/');
      expect(page.url()).not.toContain('#');
    }
  });

  test('Inspirationskacheln öffnen /inspiration/<id>', async ({ page }) => {
    await page.goto('/');
    const cards = [
      ['Altes Handy als Dashcam', 'dashcam'],
      ['Laptop als Homeserver', 'homeserver'],
      ['Kamera ausbauen & reuse', 'camera'],
      ['Vape-Akku recyceln', 'battery'],
    ];

    for (const [title, id] of cards) {
      await page.locator('.insp-card', { hasText: title }).click();
      expect(path(page)).toBe(`/inspiration/${id}`);
      await expect(page.locator('.screen-header h1')).toContainText(title);

      await page.locator('.screen-header .back-btn').click();
      expect(path(page)).toBe('/');
    }
  });

  test('„Zuletzt gescannt“ führt auf den Geräte-Pfad', async ({ page }) => {
    await gotoResult(page);
    await page.locator('.nav-btn', { hasText: 'Start' }).click();
    expect(path(page)).toBe('/');

    await expect(page.locator('.recent-item')).toHaveCount(1);
    await page.locator('.recent-item').click();
    expect(path(page)).toBe(RESULT);
    await expect(page.locator('.product-card h2')).toHaveText(DEVICE);
  });

  test('Bottom-Nav: Start und Profil', async ({ page }) => {
    await gotoResult(page);

    await page.locator('.nav-btn', { hasText: 'Profil' }).click();
    await expect(page.locator('.toast[data-show="true"]')).toHaveText('Profil – coming soon');
    expect(path(page)).toBe(RESULT);

    await page.locator('.nav-btn', { hasText: 'Start' }).click();
    expect(path(page)).toBe('/');
  });
});

test.describe('Klick-Audit: Scanner', () => {
  test('alle Bedienelemente und ihre Ziele', async ({ page }) => {
    await page.goto('/scanner');
    expect(path(page)).toBe('/scanner');

    /* Galerie: nur Hinweis, keine Navigation */
    await page.locator('.btn-gallery').click();
    await expect(page.locator('.toast[data-show="true"]')).toHaveText('Galerie – coming soon');
    expect(path(page)).toBe('/scanner');

    /* Kamera wechseln: Hinweis, kein Pfadwechsel */
    await page.locator('.btn-flip').click();
    expect(path(page)).toBe('/scanner');

    /* Optionale Kamera-Fähigkeiten (nur wenn das Fake-Gerät sie meldet) */
    const lens = page.locator('.icon-btn[aria-label="Objektiv wechseln"]');
    if (await lens.count()) {
      await lens.click();
      expect(path(page)).toBe('/scanner');
    }
    const torch = page.locator('.icon-btn[aria-label="Blitz"]');
    if (await torch.count()) {
      await torch.click();
      expect(path(page)).toBe('/scanner');
    }

    /* Manuelle Eingabe: Abbruch lässt die URL stehen … */
    await page.locator('.cam-manual').click();
    await expect(page.locator('.sheet[data-open="true"]')).toBeVisible();
    expect(path(page)).toBe('/scanner');
    await page.getByRole('button', { name: 'Abbruch' }).click();
    await expect(page.locator('.sheet')).toHaveAttribute('data-open', 'false');
    expect(path(page)).toBe('/scanner');

    /* … Bestätigen führt auf den Geräte-Pfad */
    await page.locator('.cam-manual').click();
    await page.locator('.ocr-input').fill(DEVICE);
    await page.getByRole('button', { name: 'Anleitungen suchen' }).click();
    expect(path(page)).toBe(RESULT);
  });

  test('Auslösen (OCR) → Vorschlag bestätigen → Geräte-Pfad', async ({ page }) => {
    await page.goto('/scanner');
    /* Auf das erste Videobild warten — sonst meldet der Scanner
       „Kamera noch nicht bereit“ (videoWidth ist noch 0). */
    await page.waitForFunction(() => (document.querySelector('.cam-video')?.videoWidth || 0) > 0);
    await page.locator('.btn-shutter').click();

    await expect(page.locator('.sheet[data-open="true"]')).toBeVisible({ timeout: 20_000 });
    expect(path(page)).toBe('/scanner');

    await page.locator('.ocr-chip').first().click();
    await page.getByRole('button', { name: 'Anleitungen suchen' }).click();
    expect(path(page)).toBe(RESULT);
  });

  test('„Zuletzt gescannt“ in der Scan-Hilfe öffnet das Gerät', async ({ page }) => {
    /* Die Scan-Hilfe (rechte Spalte) ist nur im Desktop-Layout sichtbar. */
    await page.setViewportSize({ width: 1440, height: 1000 });
    await gotoResult(page);
    /* Über die Navigation wechseln: ein goto() würde den Speicher leeren. */
    await page.locator('.sidebar-nav__item', { hasText: 'Scannen' }).click();
    await expect(page.locator('.scanner-screen')).toBeVisible();
    expect(path(page)).toBe('/scanner');

    const recent = page.locator('.cam-side__recent-item');
    await expect(recent).toHaveCount(1);
    await recent.click();
    expect(path(page)).toBe(RESULT);
  });
});

test.describe('Klick-Audit: Ergebnis', () => {
  test('Menüpunkte, Disclosures und Verweise', async ({ page }) => {
    await gotoResult(page);
    expect(path(page)).toBe(RESULT);

    /* Einzelheiten / Zusammensetzung → Gerätedetails als Unterpfad */
    await page.locator('button.menu-item', { hasText: 'Einzelheiten' }).click();
    expect(path(page)).toBe(`${RESULT}/details`);
    await page.locator('.screen-header .back-btn').click();
    expect(path(page)).toBe(RESULT);

    await page.locator('button.menu-item', { hasText: 'Zusammensetzung' }).click();
    expect(path(page)).toBe(`${RESULT}/materialien`);
    await page.locator('.screen-header .back-btn').click();
    expect(path(page)).toBe(RESULT);

    /* Disclosures klappen auf, ohne die URL zu ändern */
    for (const title of ['Community & Foren', 'Anleitungen im Archiv', 'Web-Suche', 'Reparaturassistent']) {
      const section = page.locator('.disclosure', { hasText: title });
      await section.locator('> button.menu-item').click();
      await expect(section).toHaveAttribute('data-open', 'true');
      expect(path(page)).toBe(RESULT);
      await section.locator('> button.menu-item').click();
      await expect(section).toHaveAttribute('data-open', 'false');
    }

    /* Repairguides → Unterpfad des Geräts */
    await page.locator('button.menu-item', { hasText: 'Repairguides' }).click();
    expect(path(page)).toBe(`${RESULT}/repairguides`);

    await page.locator('.screen-header .back-btn').click();
    expect(path(page)).toBe(RESULT);

    /* Gerät kaputt? → Entsorgung */
    await page.locator('button.menu-item', { hasText: 'Gerät kaputt?' }).click();
    expect(path(page)).toBe(`${RESULT}/disposal`);

    await page.locator('.screen-header .back-btn').click();
    expect(path(page)).toBe(RESULT);
  });

  test('externe Einträge öffnen Fenster, nicht die App-URL', async ({ page }) => {
    await gotoResult(page);

    const community = page.locator('.disclosure', { hasText: 'Community & Foren' });
    await community.locator('> button.menu-item').click();
    await community.locator('.subreddit-card').first().click();
    await expect.poll(async () => (await openedLinks(page)).length).toBe(1);
    expect(path(page)).toBe(RESULT);

    const archive = page.locator('.disclosure', { hasText: 'Anleitungen im Archiv' });
    await archive.locator('> button.menu-item').click();
    await archive.locator('.row-item').first().click();
    await expect.poll(async () => (await openedLinks(page)).length).toBe(2);
    expect(path(page)).toBe(RESULT);

    const web = page.locator('.disclosure', { hasText: 'Web-Suche' });
    await web.locator('> button.menu-item').click();
    await web.locator('.row-item').first().click();
    await expect.poll(async () => (await openedLinks(page)).length).toBe(3);
    expect(path(page)).toBe(RESULT);
  });

  test('Reparaturassistent: Vorschläge bleiben auf der Seite', async ({ page }) => {
    await gotoResult(page);
    const ai = page.locator('.disclosure--ai');
    await ai.locator('> button.menu-item').click();
    await expect(page.locator('.ai-panel')).toBeVisible();

    await page.locator('.ai-chip').first().click();
    await expect(page.locator('.ai-msg--assistant').first()).toBeVisible();
    expect(path(page)).toBe(RESULT);
  });
});

test.describe('Klick-Audit: Repairguides', () => {
  test('Karten öffnen kanonische Anleitungs-URLs, Zurück führt zurück', async ({ page }) => {
    await gotoResult(page);
    await page.locator('button.menu-item', { hasText: 'Repairguides' }).click();
    expect(path(page)).toBe(`${RESULT}/repairguides`);

    await page.locator('.guide-card').nth(0).click();
    expect(path(page)).toBe(`${RESULT}/repairguides/111/akku-austauschen`);
    await expect(page.locator('.detail-title h1')).toContainText('Akku austauschen');

    await page.locator('.screen-header .back-btn').click();
    expect(path(page)).toBe(`${RESULT}/repairguides`);

    await page.locator('.guide-card').nth(1).click();
    expect(path(page)).toBe(`${RESULT}/repairguides/112/tastatur-austauschen`);

    /* Externer CTA: echter Link, kein Pfadwechsel */
    const cta = page.locator('.detail-cta a');
    await expect(cta).toHaveAttribute('href', 'https://www.ifixit.com/Guide/112');
    await expect(cta).toHaveAttribute('target', '_blank');
    expect(path(page)).toBe(`${RESULT}/repairguides/112/tastatur-austauschen`);
  });
});

test.describe('Klick-Audit: Entsorgung', () => {
  test('Karte und Wiederverkaufs-Links', async ({ page }) => {
    await gotoResult(page);
    await page.locator('button.menu-item', { hasText: 'Gerät kaputt?' }).click();
    expect(path(page)).toBe(`${RESULT}/disposal`);

    await page.locator('.disposal-map').click();
    const links = await openedLinks(page);
    expect(links).toHaveLength(1);
    expect(links[0]).toMatch(/google\.com\/maps|maps\.apple\.com|^geo:/);
    expect(path(page)).toBe(`${RESULT}/disposal`);

    await expect(page.locator('.disposal-links a', { hasText: 'Kleinanzeigen' })).toHaveAttribute(
      'href',
      /kleinanzeigen\.de.*dell%20latitude%205420/i
    );
    await expect(page.locator('.disposal-links a', { hasText: 'eBay' })).toHaveAttribute(
      'href',
      /ebay\.de.*dell%20latitude%205420/i
    );
  });

  test('Direktaufruf /device/<slug>/disposal', async ({ page }) => {
    await page.goto(`${RESULT}/disposal`);
    await expect(page.locator('.disposal-screen')).toBeVisible();
    await expect(page.locator('.screen-header')).toContainText(DEVICE);
  });
});

test.describe('Klick-Audit: Inspiration', () => {
  test('Quellen sind externe Links, Zurück führt zur Startseite', async ({ page }) => {
    await page.goto('/inspiration/dashcam');
    await expect(page.locator('.insp-detail-screen')).toBeVisible();

    const source = page.locator('.insp-sources a').first();
    await expect(source).toHaveAttribute('target', '_blank');
    await expect(source).toHaveAttribute('href', /^https:\/\//);
    expect(path(page)).toBe('/inspiration/dashcam');

    await page.locator('.screen-header .back-btn').click();
    expect(path(page)).toBe('/');
  });

  test('unbekannte Inspiration zeigt den Leerzustand und führt heim', async ({ page }) => {
    await page.goto('/inspiration/gibtsnicht');
    await expect(page.locator('.state-box')).toContainText('Idee nicht gefunden');

    await page.getByRole('button', { name: 'Zur Startseite' }).click();
    expect(path(page)).toBe('/');
  });
});

test.describe('Klick-Audit: Desktop-Sidebar', () => {
  test('Marke, Hauptnavigation und letzte Scans', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto('/');
    await expect(page.locator('.app-sidebar')).toBeVisible();

    await page.locator('.sidebar-brand').click();
    expect(path(page)).toBe('/');

    await page.locator('.sidebar-nav__item', { hasText: 'Scannen' }).click();
    expect(path(page)).toBe('/scanner');

    await page.locator('.sidebar-nav__item', { hasText: 'Start' }).click();
    expect(path(page)).toBe('/');

    await page.locator('.sidebar-nav__item', { hasText: 'Profil' }).click();
    await expect(page.locator('.toast[data-show="true"]')).toHaveText('Profil – coming soon');
    expect(path(page)).toBe('/');
  });

  test('letzter Scan in der Sidebar öffnet den Geräte-Pfad', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 1000 });
    await gotoResult(page);

    await page.locator('.sidebar-recent__item').first().click();
    expect(path(page)).toBe(RESULT);
    await expect(page.locator('.product-card h2')).toHaveText(DEVICE);
  });
});

test.describe('Deep-Link-Matrix', () => {
  const cases = [
    ['/', '.hero'],
    ['/scanner', '.scanner-screen'],
    [RESULT, '.result-screen'],
    [`${RESULT}/repairguides`, '.guides-screen'],
    [`${RESULT}/repairguides/111`, '.guide-detail-screen'],
    [`${RESULT}/disposal`, '.disposal-screen'],
    [`${RESULT}/details`, '.device-details-screen'],
    [`${RESULT}/materialien`, '.device-details-screen'],
    ['/inspiration/dashcam', '.insp-detail-screen'],
    ['/gibtsnicht', '.hero'],
    ['/device', '.hero'],
  ];

  for (const [url, selector] of cases) {
    test(`${url} lädt ${selector}`, async ({ page }) => {
      await page.goto(url);
      try {
        await expect(page.locator(selector)).toBeVisible();
      } finally {
        expect(page.url()).not.toContain('#/');
      }

      /* Das Gerät kommt aus der URL, nicht aus dem Speicher. */
      if (url === RESULT) {
        await expect(page.locator('.product-card h2')).toHaveText(DEVICE);
      }
      if (url === `${RESULT}/disposal`) {
        await expect(page.locator('.screen-header')).toContainText(DEVICE);
      }
      if (url === `${RESULT}/details` || url === `${RESULT}/materialien`) {
        await expect(page.locator('.screen-header')).toContainText(DEVICE);
        await expect(page.locator('#materialien .mat-table')).toBeVisible();
      }
    });
  }

  test('Gerätename wird aus dem Slug rekonstruiert', async ({ page }) => {
    await page.goto('/device/iphone-14-pro');
    await expect(page.locator('.product-card h2')).toHaveText('iPhone 14 Pro');

    await page.goto('/device/lenovo-thinkpad-t14-gen-3');
    await expect(page.locator('.product-card h2')).toHaveText('Lenovo ThinkPad T14 Gen 3');
  });

  test('Reload auf einem Deep-Link bleibt auf dem Screen', async ({ page }) => {
    await page.goto(`${RESULT}/repairguides/111/akku-austauschen`);
    await expect(page.locator('.detail-title h1')).toContainText('Akku austauschen');

    await page.reload();
    await expect(page.locator('.detail-title h1')).toContainText('Akku austauschen');
    expect(path(page)).toBe(`${RESULT}/repairguides/111/akku-austauschen`);
  });
});
