import { expect, test } from '@playwright/test';

test.use({ baseURL: 'http://localhost:39316' });

test('QR opens the parent directory and reaches the event door', async ({ page }) => {
  await page.goto('/s/eingang');
  await page.goto('/elternsprechtag?von=eingang');
  await expect(page.getByRole('heading', { name: 'Elternsprechtag' })).toBeVisible();
  const search = page.getByRole('searchbox', { name: 'Name der Lehrkraft' });
  await search.fill('Muller Ada');
  const results = page.getByRole('list', { name: 'Lehrkräfte und Räume' });
  await expect(results.getByRole('listitem')).toHaveCount(1);
  await expect(results).not.toContainText('18:00–20:00 Uhr');
  await expect(results).toContainText('Trakt 2 · Obergeschoss');
  await page.getByRole('link', { name: /Weg zu Ada Müller/ }).click();
  await expect(page).toHaveURL(/[?&]nach=raum-21-01/);
  await expect(page.getByRole('region', { name: 'Routenkarte' })).toBeVisible();
  const next = page.locator('[data-guide-next]');
  for (let n = 0; n < 20 && await next.isVisible(); n++) await next.click();
  await expect(page.getByRole('heading', { name: 'Ziel erreicht' })).toBeVisible();
  await expect(page.locator('[data-guide-detail]')).toHaveText('5C · Raum 21.01');
  await page.getByRole('link', { name: 'Nächste Lehrkraft' }).click();
  await expect(page).toHaveURL(/[?&]von=raum-21-01/);
  await expect(page.locator('.school-qr-origin')).toContainText('5C');
});

test('Unknown rooms do not get fake routes', async ({ page }) => {
  await page.goto('/elternsprechtag');
  const results = page.getByRole('list', { name: 'Lehrkräfte und Räume' });
  await expect(results.getByText('Lina Test')).toBeVisible();
  const search = page.getByRole('searchbox');
  await search.fill('Vorratsraum');
  await expect(page.getByText('Keine passende Lehrkraft.', { exact: false })).toBeVisible();
  await search.fill('Lina');
  await expect(results.getByRole('link')).toHaveCount(0);
  await expect(results).toContainText('Keine digitale Route');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize().width);
});

test('No public preview of the school list in demo mode', async ({ request }) => {
  const hidden = await request.get('https://localhost:39314/elternsprechtag');
  expect(hidden.status()).toBe(404);
});

test('Entrance has one visible search for teachers and rooms, plus both plan previews', async ({ page }) => {
  await page.goto('/s/eingang');
  await expect(page.getByRole('combobox', { name: 'Von', exact: true })).toBeHidden();
  const search = page.getByRole('combobox', { name: 'Wohin' });
  await expect(search).toHaveAttribute('placeholder', 'Name, Kürzel, Klasse oder Raum');
  await expect(page.locator('.school-plan-previews svg')).toHaveCount(2);
  await expect(page.locator('.school-plan-previews')).toBeVisible();
  const results = page.getByRole('listbox', { name: 'Ziele' });
  await search.fill('Mülle');
  await expect(results.getByRole('option', { name: /Müller/ })).toHaveCount(2);
  await search.fill('Ada');
  await expect(results.getByRole('option', { name: /^Ada/ })).toHaveCount(2);
  await search.fill('Mueller Ada');
  await expect(results.getByRole('option', { name: /Ada Muster/ })).toHaveCount(0);
  await search.fill('Mller Ada');
  const result = results.getByRole('option', { name: /Ada Müller/ });
  await expect(result).toContainText('5C · Trakt 2 · Obergeschoss');
  await expect(result).not.toContainText('Uhr');
  await result.click();
  await expect(page).toHaveURL(/[?&]nach=raum-21-01/);
  await expect(page).not.toHaveURL(/Ada|ller/);
  await page.getByRole('link', { name: '← Zur Suche' }).click();
  await search.fill('4D');
  await results.getByRole('option', { name: /^4D/ }).click();
  await page.getByRole('button', { name: 'Route anzeigen' }).click();
  await expect(page.getByRole('region', { name: 'Routenkarte' })).toBeVisible();
});


test('A surname submitted directly opens a route and an unknown name stays readable', async ({ request }) => {
  const match = await request.get('/?von=eingang&nach=Probe', { maxRedirects: 0 });
  expect(match.status()).toBe(302);
  expect(match.headers().location).toContain('nach=raum-10-17');
  const unknown = await request.get('/?von=eingang&nach=unbekanntxyz');
  expect(unknown.status()).toBe(422);
  expect(await unknown.text()).toContain('Kein Treffer');
});

test('Impressum reachable from footer and marked noindex', async ({ page }) => {
  await page.goto('/s/eingang');
  await page.getByRole('link', { name: 'Impressum', exact: true }).click();
  await expect(page).toHaveURL(/\/impressum$/);
  await expect(page.getByRole('heading', { name: 'Impressum' })).toBeVisible();
  await expect(page.getByText('Projekt der 7D')).toBeVisible();
  await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', 'noindex, nofollow');
});
