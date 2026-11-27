import { test, expect, gotoResult } from './fixtures.js';

/*
 * Progressives Layout (ADR C10/C11): Die zentrale Navigation und die
 * Raster wechseln an den dokumentierten Breakpoints, ohne horizontalen
 * Overflow. Die bestehenden Screen-Tests laufen weiterhin bei 390 px.
 */
test.describe('Progressives Layout', () => {
  test('Mobil: Bottom-Nav, keine Sidebar, kein Overflow', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/');

    await expect(page.locator('.app-sidebar')).toBeHidden();
    await expect(page.locator('.bottom-nav')).toBeVisible();
    await expect(page.locator('.home-layout')).toBeVisible();

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth
    );
    expect(overflow).toBe(false);
  });

  test('Tablet: Zwei-Spalten-Raster, Bottom-Nav bleibt', async ({ page }) => {
    await page.setViewportSize({ width: 900, height: 1100 });
    await page.goto('/');

    await expect(page.locator('.app-sidebar')).toBeHidden();
    await expect(page.locator('.bottom-nav')).toBeVisible();

    const columns = await page
      .locator('.home-layout')
      .evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(' ').length);
    expect(columns).toBe(2);
  });

  test('Desktop: Sidebar, keine Bottom-Nav, Zwei-Spalten-Raster', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto('/');

    await expect(page.locator('.app-sidebar')).toBeVisible();
    await expect(page.locator('.bottom-nav')).toBeHidden();

    const columns = await page
      .locator('.home-layout')
      .evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(' ').length);
    expect(columns).toBe(2);

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth
    );
    expect(overflow).toBe(false);
  });

  test('Desktop-Ergebnis: Geräteübersicht und Menü nebeneinander', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 1000 });
    await gotoResult(page);

    await expect(page.locator('.app-sidebar')).toBeVisible();
    await expect(page.locator('.result-overview .product-card')).toBeVisible();
    await expect(page.locator('.result-main .menu-list')).toBeVisible();

    const columns = await page
      .locator('.result-layout')
      .evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(' ').length);
    expect(columns).toBe(2);

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth
    );
    expect(overflow).toBe(false);
  });
});

test.describe('Gerätedetails', () => {
  test('Diagramm und Tabelle passen auf 390 px ohne Overflow', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await gotoResult(page);
    await page.locator('button.menu-item', { hasText: 'Zusammensetzung' }).click();

    const info = await page.locator('.mat-donut').evaluate((el) => {
      const rect = el.getBoundingClientRect();
      return { width: rect.width, left: rect.left, right: rect.right };
    });
    expect(info.width).toBeGreaterThan(120);
    expect(info.left).toBeGreaterThanOrEqual(0);
    expect(info.right).toBeLessThanOrEqual(390);

    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth > document.documentElement.clientWidth
    );
    expect(overflow).toBe(false);
  });

  test('Ab 768 px stehen Diagramm und Tabelle nebeneinander', async ({ page }) => {
    await page.setViewportSize({ width: 900, height: 1000 });
    await gotoResult(page);
    await page.locator('button.menu-item', { hasText: 'Zusammensetzung' }).click();

    const columns = await page
      .locator('.mat-chart')
      .evaluate((el) => getComputedStyle(el).gridTemplateColumns.split(' ').length);
    expect(columns).toBe(2);
  });
});
