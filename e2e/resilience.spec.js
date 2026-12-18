import { test, expect, gotoResult, answerPayload } from './fixtures.js';

/*
 * Ausfallsicherheit des MVP.
 *
 * Der MVP besteht aus unabhängigen Funktionsbereichen (Komponenten +
 * Dienste). Diese Tests belegen:
 *   · Nach jedem Scan/jeder Eingabe zeigt jeder Ergebnis-Tab eine Ampel.
 *   · Ein ausgefallener Dienst wird rot, die anderen bleiben bedienbar.
 *   · Fällt die Statusroute aus, wird iFixit direkt geprüft — „rot“ ist
 *     also eine echte Aussage und kein Pauschalalarm.
 *   · Ein Fehler in einem Panel bleibt in diesem Panel.
 */
test.describe('Ausfallsicherheit & Statusampel', () => {
  const TAB_FEATURES = ['specs', 'materials', 'guides', 'community', 'archive', 'websearch', 'ai', 'disposal'];

  test('jeder Ergebnis-Tab zeigt nach dem Scan eine grüne Ampel', async ({ page }) => {
    await gotoResult(page);

    for (const id of TAB_FEATURES) {
      await expect(page.locator(`.menu-item__status [data-feature="${id}"]`)).toHaveAttribute(
        'data-status',
        'up'
      );
    }

    await expect(page.locator('.service-status__summary')).toContainText('8 von 8 verfügbar');
    // Die Ampel trägt Text, nicht nur Farbe (Barrierefreiheit).
    await expect(page.locator('[data-feature="guides"]').first()).toHaveAttribute(
      'aria-label',
      /Repairguides \(iFixit\): verfügbar/
    );
  });

  test('ausgefallener Dienst: rot, der Rest bleibt bedienbar', async ({ page }) => {
    page.mock.health = { ai: { status: 'down', reason: 'HTTP 503' } };
    await gotoResult(page);

    await expect(page.locator('.menu-item__status [data-feature="ai"]')).toHaveAttribute(
      'data-status',
      'down'
    );
    await expect(page.locator('.service-status__summary')).toContainText('nicht erreichbar');

    // Andere Bereiche funktionieren weiter: Einzelheiten öffnen und zurück.
    await page.locator('.menu-item', { hasText: 'Einzelheiten' }).click();
    await expect(page.locator('.device-details-screen')).toBeVisible();
    await page.locator('.back-btn').click();
    await expect(page.locator('.result-screen')).toBeVisible();

    // Auch die Rückkehr zur Startseite bleibt möglich.
    await page.locator('.nav-btn', { hasText: 'Start' }).click();
    await expect(page.locator('.hero')).toBeVisible();
  });

  test('Statusroute fehlt: iFixit direkt grün, Worker-Dienste rot', async ({ page }) => {
    page.mock.failHealth = true;
    await gotoResult(page);

    await expect(page.locator('.menu-item__status [data-feature="guides"]')).toHaveAttribute(
      'data-status',
      'up'
    );
    await expect(page.locator('.menu-item__status [data-feature="specs"]')).toHaveAttribute(
      'data-status',
      'down'
    );

    // Guides lassen sich trotz ausgefallener Statusroute öffnen.
    await page.locator('.menu-item', { hasText: 'Repairguides' }).click();
    await expect(page.locator('.guides-screen')).toBeVisible();
    await expect(page.locator('.guide-card')).toHaveCount(2);
  });

  test('Panel-Fehler bleibt im Panel: Archiv rot, Guides weiter nutzbar', async ({ page }) => {
    page.mock.failArchive = true;
    await gotoResult(page);

    await page
      .locator('.disclosure', { hasText: 'Anleitungen im Archiv' })
      .locator('button.menu-item')
      .click();

    const archive = page.locator('.disclosure', { hasText: 'Anleitungen im Archiv' });
    await expect(archive.locator('.state-box')).toContainText('Archiv');
    await expect(archive.locator('[data-feature="archive"]')).toHaveAttribute('data-status', 'down');

    // Der Rest der App bleibt intakt.
    await page.locator('.menu-item', { hasText: 'Repairguides' }).click();
    await expect(page.locator('.guides-screen')).toBeVisible();
    await expect(page.locator('.guide-card')).toHaveCount(2);
  });

  test('Renderfehler in einem Panel fängt die Fehlergrenze, die App läuft weiter', async ({ page }) => {
    /* Unerwartete Datenform (Schritt = null) bringt den Assistenten beim
       Rendern zum Absturz — genau der Fall, den eine Fehlergrenze abfangen
       muss, damit nicht die ganze App weiß wird. */
    page.mock.answer = () => answerPayload({ steps: [null] });
    await gotoResult(page);

    const ai = page.locator('.disclosure', { hasText: 'Reparaturassistent' });
    await ai.locator('button.menu-item').click();
    await ai.locator('.ai-chip').first().click();

    await expect(ai.locator('.state-box')).toContainText('Bereich nicht verfügbar');

    // Die Menüliste und alle anderen Bereiche bleiben bedienbar.
    await page.locator('.menu-item', { hasText: 'Einzelheiten' }).click();
    await expect(page.locator('.device-details-screen')).toBeVisible();
    await page.locator('.back-btn').click();
    await expect(page.locator('.result-screen')).toBeVisible();
  });
});
