import { test, expect, gotoResult } from './fixtures.js';

/*
 * URLs und Verlauf (ADR C11).
 *
 * Jeder Screen hat einen sprechenden, hierarchischen Pfad und einen
 * History-Eintrag. Dadurch lassen sich Links merken und teilen, und
 * Browser-Zurück / mobiler Zurück-Swipe bleiben in der App.
 */
test.describe('URLs und Verlauf', () => {
  test('Scan erzeugt einen lesbaren Geräte-Pfad', async ({ page }) => {
    await gotoResult(page);
    expect(new URL(page.url()).pathname).toBe('/device/dell-latitude-5420');
  });

  test('Anleitungsliste und Detail hängen unter dem Gerät', async ({ page }) => {
    await gotoResult(page);
    await page.locator('button.menu-item', { hasText: 'Repairguides' }).click();
    await expect(page.locator('.guide-card')).toHaveCount(2);
    expect(new URL(page.url()).pathname).toBe('/device/dell-latitude-5420/repairguides');

    await page.locator('.guide-card').first().click();
    await expect(page.locator('.detail-title h1')).toContainText('Akku austauschen');
    /* ID bleibt maßgeblich, der Slug wird aus dem Titel ergänzt. */
    expect(new URL(page.url()).pathname).toBe(
      '/device/dell-latitude-5420/repairguides/111/akku-austauschen'
    );
  });

  test('Browser-Zurück bleibt in der App', async ({ page }) => {
    await page.goto('/');
    await page.locator('.scanner-box').click();
    await expect(page.locator('.scanner-screen')).toBeVisible();
    expect(new URL(page.url()).pathname).toBe('/scanner');

    await page.goBack();
    await expect(page.locator('.hero')).toBeVisible();
    expect(new URL(page.url()).pathname).toBe('/');
  });

  test('Zurück-Kette: Ergebnis → Scanner → Start', async ({ page }) => {
    await gotoResult(page);
    expect(new URL(page.url()).pathname).toBe('/device/dell-latitude-5420');

    await page.goBack();
    await expect(page.locator('.scanner-screen')).toBeVisible();
    expect(new URL(page.url()).pathname).toBe('/scanner');

    await page.goBack();
    await expect(page.locator('.hero')).toBeVisible();
  });

  test('In-App-Zurück nutzt den Browser-Verlauf', async ({ page }) => {
    await gotoResult(page);
    await page.locator('.result-header .back-btn').click();
    await expect(page.locator('.scanner-screen')).toBeVisible();
  });

  test('Deep-Link auf ein Gerät funktioniert ohne Vorgeschichte', async ({ page }) => {
    await page.goto('/device/dell-latitude-5420');
    await expect(page.locator('.product-card h2')).toHaveText('Dell Latitude 5420');

    await page.locator('.result-header .back-btn').click();
    await expect(page.locator('.hero')).toBeVisible();
  });

  test('Deep-Link auf eine Anleitung ohne Slug wird kanonisiert', async ({ page }) => {
    await page.goto('/device/dell-latitude-5420/repairguides/111');
    await expect(page.locator('.detail-title h1')).toContainText('Akku austauschen');
    expect(new URL(page.url()).pathname).toBe(
      '/device/dell-latitude-5420/repairguides/111/akku-austauschen'
    );
  });

  test('Alte Hash-Links werden auf den neuen Pfad umgeschrieben', async ({ page }) => {
    await page.goto('/#/guide/111');
    await expect(page.locator('.detail-title h1')).toContainText('Akku austauschen');
    /* Ohne Gerätekontext im alten Link gilt das Demo-Gerät; der Guide-Slug
       behält deshalb sein eigenes Gerätepräfix. */
    expect(new URL(page.url()).pathname).toBe(
      '/device/iphone-14-pro/repairguides/111/dell-latitude-5420-akku-austauschen'
    );
    expect(page.url()).not.toContain('#/');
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
