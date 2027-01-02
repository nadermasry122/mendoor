import { test, expect, gotoResult, openedLinks } from './fixtures.js';

/*
 * Repairguides (iFixit): Liste, Fehler-/Leerzustand und Detailseite
 * inklusive „Vollständige Anleitung auf iFixit“.
 */
test.describe('Repairguides', () => {
  async function openGuides(page) {
    await gotoResult(page);
    await page.locator('button.menu-item', { hasText: 'Repairguides' }).click();
    await expect(page.locator('.screen-header h1')).toHaveText('Repairguides');
  }

  test('Liste zeigt Treffer und Zurück führt zum Ergebnis', async ({ page }) => {
    await openGuides(page);
    await expect(page.locator('.guide-card')).toHaveCount(2);
    await expect(page.locator('.guide-card').first()).toContainText('Dell Latitude 5420 Akku');
    await expect(page.locator('.screen-header')).toContainText('iFixit');
    /* Exakter Modelltreffer: kein Fallback-Hinweis, keine „verwandt“-Kennzeichnung. */
    await expect(page.locator('.guides-notice')).toHaveCount(0);
    await expect(page.locator('.guide-card').first()).not.toContainText('Verwandtes Modell');

    await page.locator('.back-btn').click();
    await expect(page.locator('.result-header')).toBeVisible();
  });

  test('Anleitungskarte öffnet die Detailseite mit Schritten und Werkzeug', async ({ page }) => {
    await openGuides(page);
    await page.locator('.guide-card').first().click();

    await expect(page.locator('.detail-title h1')).toContainText('Akku austauschen');
    await expect(page.locator('.detail-section', { hasText: 'Benötigtes Werkzeug' })).toContainText('Kreuzschlitz');
    await expect(page.locator('.detail-section', { hasText: 'Schritte (2)' })).toBeVisible();
    await expect(page.locator('.step')).toHaveCount(2);
    await expect(page.locator('.step img').first()).toBeVisible();
    await expect(page.locator('.step').first()).toContainText('acht Schrauben');

    /* Externer CTA ist ein echter Link mit korrektem Ziel */
    const cta = page.locator('.detail-cta a');
    await expect(cta).toHaveAttribute('href', 'https://www.ifixit.com/Guide/111');
    await expect(cta).toHaveAttribute('target', '_blank');

    await page.locator('.back-btn').click();
    await expect(page.locator('.screen-header h1')).toHaveText('Repairguides');
  });

  test('Fallback auf verwandte Modelle wird neutral und transparent gekennzeichnet', async ({ page }) => {
    page.mock.relatedGuides = true;
    await gotoResult(page, 'Volvo XC70');
    await page.locator('button.menu-item', { hasText: 'Repairguides' }).click();
    await expect(page.locator('.screen-header h1')).toHaveText('Repairguides');

    const notice = page.locator('.guides-notice');
    await expect(notice).toBeVisible();
    await expect(notice).toHaveAttribute('role', 'status');
    await expect(notice).toHaveText(
      "Genaues Modell 'Volvo XC70' nicht gefunden – hier sind verwandte Modelle zur Orientierung:"
    );

    const cards = page.locator('.guide-card');
    await expect(cards).toHaveCount(2);
    await expect(cards.first()).toContainText('Verwandtes Modell');
    await expect(cards.first()).toContainText('Volvo XC90');
    await expect(cards.nth(1)).toContainText('Verwandtes Modell');

    /* Kein Fehlerzustand, Ampel nicht rot. */
    await expect(page.locator('.guides-screen .state-box')).toHaveCount(0);
    await expect(page.locator('.screen-header [data-feature="guides"]')).not.toHaveAttribute(
      'data-status',
      'down'
    );
  });

  test('Modellcode wird auf kanonischen Gerätenamen aufgelöst', async ({ page }) => {
    await gotoResult(page, 'CFI-ZCT1W');
    await page.locator('button.menu-item', { hasText: 'Repairguides' }).click();
    await expect(page.locator('.screen-header h1')).toHaveText('Repairguides');

    const resolved = page.locator('.guides-resolved');
    await expect(resolved).toBeVisible();
    await expect(resolved).toHaveAttribute('role', 'status');
    await expect(resolved).toHaveText(
      'Erkannt als DualSense (PS5-Controller) (Modell „CFI-ZCT1W“).'
    );
    await expect(page.locator('.guide-card')).toHaveCount(1);
    await expect(page.locator('.guide-card')).toContainText('DualSense Battery Replacement');
    await expect(page.locator('.guides-notice')).toHaveCount(0);
  });

  test('Fehlerzustand: Wiederholen lädt die Liste', async ({ page }) => {
    page.mock.failGuides = true;
    await openGuides(page);

    await expect(page.locator('.state-box')).toContainText('Verbindung fehlgeschlagen');
    page.mock.failGuides = false;
    await page.getByRole('button', { name: 'Erneut versuchen' }).click();
    await expect(page.locator('.guide-card')).toHaveCount(2);
  });

  test('Leerzustand verlinkt auf die iFixit-Suche', async ({ page }) => {
    page.mock.emptyGuides = true;
    await openGuides(page);

    await expect(page.locator('.state-box')).toContainText('Keine Anleitungen gefunden');
    await expect(page.locator('.guides-notice')).toHaveCount(0);
    await expect(page.locator('.screen-header [data-feature="guides"]')).not.toHaveAttribute(
      'data-status',
      'down'
    );
    await page.getByRole('button', { name: 'Auf iFixit.com suchen' }).click();
    await expect.poll(async () => (await openedLinks(page)).length).toBe(1);
    expect((await openedLinks(page))[0]).toContain('ifixit.com/Suche');
  });
});

test.describe('Inspirations-Detailseite', () => {
  test('Zurück und Quellenlink', async ({ page }) => {
    await page.goto('/');
    await page.locator('.insp-card', { hasText: 'Altes Handy als Dashcam' }).click();

    await expect(page.locator('.screen-header h1')).toContainText('Dashcam');
    await expect(page.locator('.insp-intro')).toContainText('Dashcam');

    const source = page.locator('a[href*="ifixit.com"]').first();
    await expect(source).toHaveAttribute('target', '_blank');

    await page.locator('.back-btn').click();
    await expect(page.locator('.hero')).toBeVisible();
  });
});
