import { test, expect, gotoResult, openedLinks } from './fixtures.js';

/*
 * Startseite: jede anklickbare Fläche.
 *   · Scankachel + Scan-Button der Navigation
 *   · alle sechs Kategorie-Chips
 *   · „Zuletzt gescannt“ (leer → Eintrag nach Scan)
 *   · alle vier Inspirationskacheln
 *   · Bottom-Navigation (Start, Profil)
 */
test.describe('Startseite', () => {
  test('zeigt Hero und alle Bereiche', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('.hero h1')).toHaveText('mendooR');
    await expect(page.locator('.scanner-box')).toContainText('Gerät scannen');
    await expect(page.locator('.cat-chip')).toHaveCount(6);
    await expect(page.locator('.insp-card')).toHaveCount(4);
    await expect(page.locator('.empty-box')).toContainText('Noch keine gescannten Geräte');
  });

  test('Kategorie-Chips sind einzeln auswählbar', async ({ page }) => {
    await page.goto('/');
    const labels = ['Kühlsysteme', 'Bildschirme', 'Lampen', 'Großgeräte', 'Kleingeräte', 'IT & Telekom'];

    for (const label of labels) {
      const chip = page.locator('.cat-chip', { hasText: label });
      await chip.click();
      await expect(chip).toHaveAttribute('aria-pressed', 'true');
      await expect(page.locator('.cat-chip[aria-pressed="true"]')).toHaveCount(1);
    }
  });

  test('Inspirationskacheln öffnen ihre Detailseite und zurück', async ({ page }) => {
    await page.goto('/');
    const titles = [
      'Altes Handy als Dashcam',
      'Laptop als Homeserver',
      'Kamera ausbauen & reuse',
      'Vape-Akku recyceln',
    ];

    for (const title of titles) {
      await page.locator('.insp-card', { hasText: title }).click();
      await expect(page.locator('.screen-header h1')).toContainText(title);
      await page.locator('.back-btn').click();
      await expect(page.locator('.hero')).toBeVisible();
    }
  });

  test('Hilfe über „?“ im Header und Eintrag in der Bottom-Nav', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('.home-tip')).toContainText('Typenschild');

    await page.locator('.home-topbar__help').click();
    await expect(page.locator('.help-screen')).toBeVisible();
    expect(new URL(page.url()).pathname).toBe('/hilfe');

    await page.locator('.screen-header .back-btn').click();
    await expect(page.locator('.hero')).toBeVisible();

    await page.locator('.nav-btn', { hasText: 'Hilfe' }).click();
    await expect(page.locator('.help-screen')).toBeVisible();
  });

  test('Bottom-Navigation: Profil-Hinweis und Start', async ({ page }) => {
    await page.goto('/');
    await page.locator('.nav-btn', { hasText: 'Profil' }).click();
    await expect(page.locator('.toast[data-show="true"]')).toHaveText('Profil – coming soon');

    await page.locator('.nav-btn', { hasText: 'Start' }).click();
    await expect(page.locator('.hero')).toBeVisible();
  });

  test('beide Scan-Einstiege führen zum Scanner', async ({ page }) => {
    await page.goto('/');
    await page.locator('.scanner-box').click();
    await expect(page.locator('.scanner-screen')).toBeVisible();
    await page.locator('.cam-topbar .icon-btn[aria-label="Zurück"]').click();
    await expect(page.locator('.hero')).toBeVisible();

    await page.locator('.nav-scan').click();
    await expect(page.locator('.scanner-screen')).toBeVisible();
  });

  test('„Zuletzt gescannt“ öffnet das Ergebnis', async ({ page }) => {
    await gotoResult(page, 'Dell Latitude 5420');
    await page.locator('.nav-btn', { hasText: 'Start' }).click();
    await expect(page.locator('.hero')).toBeVisible();
    await expect(page.locator('.recent-item')).toHaveCount(1);
    await expect(page.locator('.recent-item')).toContainText('Dell Latitude 5420');

    await page.locator('.recent-item').click();
    await expect(page.locator('.product-card h2')).toHaveText('Dell Latitude 5420');
  });

  test('„Zuletzt gescannt“ öffnet auch ältere Einträge, nicht nur den letzten', async ({ page }) => {
    /* Erster Scan: Dell. Danach in-app (ohne Reload) ein zweites Gerät
       scannen, damit die Historie zwei Einträge hat und der globale
       Gerätekontext auf dem zweiten Gerät steht. */
    await gotoResult(page, 'Dell Latitude 5420');
    await page.locator('.nav-scan').click();
    await expect(page.locator('.scanner-screen')).toBeVisible();
    await page.locator('.cam-manual').click();
    await expect(page.locator('.sheet[data-open="true"]')).toBeVisible();
    await page.locator('.ocr-input').fill('iPhone 14 Pro');
    await page.getByRole('button', { name: 'Anleitungen suchen' }).click();
    await expect(page.locator('.product-card h2')).toHaveText('iPhone 14 Pro');

    await page.locator('.nav-btn', { hasText: 'Start' }).click();
    const items = page.locator('.recent-item');
    await expect(items).toHaveCount(2);
    await expect(items.nth(0)).toContainText('iPhone 14 Pro');
    await expect(items.nth(1)).toContainText('Dell Latitude 5420');

    /* Der ältere Eintrag muss das Dell öffnen — nicht das zuletzt gescannte
       iPhone. Der Pfad trägt den Geräte-Slug als Beleg. */
    await items.nth(1).click();
    await expect(page.locator('.product-card h2')).toHaveText('Dell Latitude 5420');
    expect(new URL(page.url()).pathname).toBe('/device/dell-latitude-5420');
  });

  test('Hero-Bild bleibt nach der Rückkehr von der Produktseite erhalten', async ({ page }) => {
    await gotoResult(page, 'Dell Latitude 5420');
    await page.locator('.nav-btn', { hasText: 'Start' }).click();
    await expect(page.locator('.hero')).toBeVisible();
    /* naturalWidth > 0 heißt: das Bild wurde geladen, es steht nicht nur
       der Alt-Text da. */
    await expect
      .poll(() => page.locator('.hero__img').evaluate((el) => el.naturalWidth))
      .toBeGreaterThan(0);
  });

  test('externe Links werden nicht im Tab geöffnet', async ({ page }) => {
    await page.goto('/');
    expect(await openedLinks(page)).toEqual([]);
  });
});
