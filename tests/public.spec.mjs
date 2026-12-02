import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const start = '/s/demo-eingang';
const route = start + '/z/demo-leseraum';

test('QR-Direkteinstieg, Suchvarianten, Verlauf und Ankunft', async ({ page }) => {
  await page.goto(start);
  await expect(page.getByText('Du bist hier')).toBeVisible();
  for (const q of [' B  12 ', 'B12', 'BÜCHEREI', 'buecherei']) {
    await page.getByLabel('Ziel suchen').fill(q);
    await page.getByRole('button', { name: 'Suchen', exact: true }).click();
    await expect(page.getByRole('link', { name: /Demo-Leseraum/ })).toBeVisible();
    await expect(page.getByRole('link', { name: /Demo-Musikzimmer/ })).toHaveCount(0);
  }
  await page.getByRole('link', { name: /Demo-Leseraum/ }).click();
  await expect(page.getByText('Schritt 1 von 4')).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Demo-Leseraum' })).toBeFocused();
  await expect.poll(() => page.locator('.route-image img').evaluate(image => image.naturalWidth)).toBeGreaterThan(0);
  await page.getByRole('link', { name: 'Weiter' }).click();
  await expect(page.getByText('Schritt 2 von 4')).toBeVisible();
  await page.reload();
  await expect(page.getByText('Schritt 2 von 4')).toBeVisible();
  await page.goBack();
  await expect(page.getByText('Schritt 1 von 4')).toBeVisible();
  await page.getByRole('link', { name: 'Weiter' }).click();
  await page.getByRole('link', { name: 'Weiter' }).click();
  await page.getByRole('link', { name: 'Zurück', exact: true }).click();
  await expect(page.getByText('Schritt 2 von 4')).toBeVisible();
  await page.getByRole('link', { name: 'Weiter' }).click();
  await page.getByRole('link', { name: 'Weiter' }).click();
  await page.getByRole('link', { name: 'Ankunft anzeigen' }).click();
  await expect(page.getByText('Ziel erreicht')).toBeVisible();
  await expect(page.getByText('Grünes Türschild „B 12“ · Raum B 12')).toBeVisible();
  await page.getByRole('link', { name: 'Anderes Ziel wählen' }).click();
  await expect(page.getByLabel('Ziel suchen')).toBeVisible();
});

test('Manuelle Auswahl, identischer Ort, ungültige und nicht erreichbare Ziele', async ({ page, request }) => {
  await page.goto('/');
  await expect(page.getByRole('region', { name: 'Startpunkte' }).getByRole('link')).toHaveCount(5);
  await page.getByRole('link', { name: /Demo-Eingang Demo-Trakt/ }).click();
  await page.getByRole('link', { name: /Demo-Eingang Erdgeschoß/ }).click();
  await expect(page.getByText('Du bist schon am Ziel')).toBeVisible();
  await page.getByRole('link', { name: 'Anderes Ziel wählen' }).click();
  const search = page.getByLabel('Ziel suchen');
  await search.fill('L13');
  await search.press('Enter');
  await expect(page.getByText('Von diesem Startpunkt gibt es noch keinen bestätigten Weg')).toBeVisible();
  await expect(page.getByRole('link', { name: /Demo-Labor/ })).toHaveCount(0);
  await search.fill('nirgendwo');
  await search.press('Enter');
  await expect(page.getByText(/Kein Ziel gefunden/)).toBeVisible();
  const result = await page.goto('/s/unbekannt');
  expect(result.status()).toBe(404);
  await expect(page.getByText(/QR-Code ist unbekannt/)).toBeVisible();
  expect((await request.get(start + '?q=' + 'a'.repeat(81))).status()).toBe(400);
  expect((await request.get(route + '/2?v=0')).status()).toBe(409);
  expect((await request.get(start + '/z/demo-labor')).status()).toBe(404);
});

test('Zielsuche funktioniert bei verzögerter Verbindung', async ({ page }) => {
  await page.goto(start);
  let requestedQuery;
  await page.route('**/s/demo-eingang?q=*', async intercepted => {
    requestedQuery = new URL(intercepted.request().url()).searchParams.get('q');
    await new Promise(resolve => setTimeout(resolve, 350));
    await intercepted.continue();
  });
  await page.getByLabel('Ziel suchen').fill('B12');
  await page.getByRole('button', { name: 'Suchen', exact: true }).click();
  expect(requestedQuery).toBe('B12');
  await expect(page.getByRole('heading', { name: 'Suchergebnisse' })).toBeVisible();
  await expect(page.getByRole('region', { name: 'Suchergebnisse' }).getByRole('link')).toHaveCount(1);
});

test('Langsames Bild und Bildausfall lassen die Navigation lesbar', async ({ page }) => {
  let release;
  const waiting = new Promise(resolve => { release = resolve; });
  await page.route('**/bild/**', async intercepted => {
    await waiting;
    await intercepted.abort();
  });
  await page.goto(route, { waitUntil: 'domcontentloaded' });
  await expect(page.getByText('Geh geradeaus bis zum Schild „Stiege“. Bieg dort rechts ab.')).toBeVisible();
  await expect(page.locator('.route-image img')).toHaveAttribute('fetchpriority', 'high');
  release();
  await expect(page.getByText(/Das Bild konnte nicht geladen werden/)).toBeVisible();
  await page.getByRole('link', { name: 'Weiter' }).click();
  await expect(page.getByText('Schritt 2 von 4')).toBeVisible();
  await page.reload();
  await expect(page.getByText('Schritt 2 von 4')).toBeVisible();
  await page.getByRole('link', { name: 'Zur Zielauswahl' }).click();
  await expect(page.getByLabel('Ziel suchen')).toBeVisible();
});

test('Tastatur, schmale Ansicht und WCAG-Prüfung', async ({ page }) => {
  await page.goto('/');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Zum Inhalt' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.locator('main')).toBeFocused();
  for (const url of [start, route]) {
    await page.goto(url);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
    expect(results.violations).toEqual([]);
  }
});

test('200 Prozent Zoom am Desktop', async ({ page }, info) => {
  test.skip(info.project.name !== 'Desktop Chromium', 'Desktop-Zoom wird in Chromium geprüft.');
  await page.goto(start);
  await page.evaluate(() => { document.documentElement.style.zoom = '2'; });
  const search = page.getByLabel('Ziel suchen');
  await search.fill('B12');
  const box = await search.boundingBox();
  expect(box.x + box.width).toBeLessThan(1440);
  await expect(page.getByRole('button', { name: 'Suchen', exact: true })).toBeInViewport();
  await page.getByRole('button', { name: 'Suchen', exact: true }).click();
  await expect(page.getByRole('link', { name: /Demo-Leseraum/ })).toBeVisible();
});
