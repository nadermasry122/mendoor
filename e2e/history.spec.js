import { test, expect, gotoResult } from './fixtures.js';

/*
 * Browser-/Gesten-Zurück und In-App-Zurück.
 *
 * Jeder interne Screen bekommt einen History-Eintrag. Dadurch führen
 * Browser-Zurück und der mobile Zurück-Swipe innerhalb der App zurück,
 * statt den Tab zu schließen.
 */
test.describe('Verlauf und Zurück', () => {
  test('Browser-Zurück bleibt in der App', async ({ page }) => {
    await page.goto('/');
    await page.locator('.scanner-box').click();
    await expect(page.locator('.scanner-screen')).toBeVisible();
    expect(page.url()).toContain('#/scanner');

    await page.goBack();
    await expect(page.locator('.hero')).toBeVisible();
    expect(page.url()).not.toContain('#/scanner');
  });

  test('Zurück-Kette: Ergebnis → Scanner → Start', async ({ page }) => {
    await gotoResult(page);
    expect(page.url()).toContain('#/result');

    await page.goBack();
    await expect(page.locator('.scanner-screen')).toBeVisible();
    expect(page.url()).toContain('#/scanner');

    await page.goBack();
    await expect(page.locator('.hero')).toBeVisible();
  });

  test('In-App-Zurück nutzt den Browser-Verlauf', async ({ page }) => {
    await gotoResult(page);
    await page.locator('.result-header .back-btn').click();
    await expect(page.locator('.scanner-screen')).toBeVisible();
  });

  test('Deep-Link: Zurück fällt auf Startseite zurück', async ({ page }) => {
    await page.goto('/#/result');
    await expect(page.locator('.product-card h2')).toHaveText('iPhone 14 Pro');

    await page.locator('.result-header .back-btn').click();
    await expect(page.locator('.hero')).toBeVisible();
    expect(page.url()).not.toContain('#/result');
  });

  test('Vorwärts navigiert wieder in die App', async ({ page }) => {
    await page.goto('/');
    await page.locator('.scanner-box').click();
    await expect(page.locator('.scanner-screen')).toBeVisible();

    await page.goBack();
    await expect(page.locator('.hero')).toBeVisible();

    await page.goForward();
    await expect(page.locator('.scanner-screen')).toBeVisible();
  });
});
