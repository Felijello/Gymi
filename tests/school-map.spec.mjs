import { expect, test } from '@playwright/test';

test.use({ baseURL: 'http://localhost:39316' });

test('Klassen lassen sich antippen, auch wenn das Eingabefeld vorher den Fokus verliert', async ({ page, isMobile }) => {
  await page.goto('/');
  if (await page.getByText('Start ändern', { exact: true }).isVisible()) await page.getByText('Start ändern', { exact: true }).click();
  for (const [field, listName, label] of [['Von', 'Startpunkte', '8A'], ['Wohin', 'Ziele', '8E']]) {
    const input = page.getByRole('combobox', { name: field, exact: true });
    await input.fill('8');
    const list = page.getByRole('listbox', { name: listName });
    await expect(list.getByRole('option')).toHaveCount(5);
    const option = list.getByRole('option').filter({ has: page.getByText(label, { exact: true }) });
    await option.evaluate((row, id) => {
      row.addEventListener('pointerup', () => document.getElementById(id).blur(), { once: true });
    }, field === 'Von' ? 'von' : 'nach');
    if (isMobile) await option.tap();
    else await option.click();
    await expect(input).toHaveValue(label);
    await expect(list).toBeHidden();
  }
  await expect(page.getByRole('region', { name: 'Routenkarte' })).toHaveCount(0);
  await page.getByRole('button', { name: 'Route anzeigen' }).click();
  await expect(page).toHaveURL(/[?&]von=8A&nach=8E/);
  await expect(page.getByRole('region', { name: 'Routenkarte' })).toBeVisible();
});

test('Vorschau zeigt beide Stockwerke und öffnet die vollständige Karte', async ({ page }) => {
  await page.goto('/');
  const preview = page.locator('.school-plan-previews');
  const map = page.locator('.school-map-stage');
  await expect(preview.locator('svg')).toHaveCount(2);
  await expect(preview).toBeVisible();
  await expect(map).toBeHidden();
  await preview.locator('[data-preview-floor="og"]').click();
  await expect(preview).toBeHidden();
  await expect(map).toBeVisible();
  await expect(page.locator('[data-map-floor-name]')).toHaveText('Obergeschoss');
  await page.getByRole('link', { name: 'EG – Erdgeschoss' }).click();
  await expect(page.locator('[data-map-floor-name]')).toHaveText('Erdgeschoss');
});

test('QR-Link setzt den echten Startpunkt und führt bis zum Ziel', async ({ page }) => {
  await page.goto('/s/bibliothek');
  await expect(page).toHaveURL(/[?&]von=bibliothek(?:&|$)/);
  await expect(page.getByRole('combobox', { name: 'Von', exact: true })).toHaveValue('Bibliothek');
  await expect(page.locator('.school-qr')).toHaveText('Startpunkt per QR-Code: Bibliothek');
  await page.getByRole('combobox', { name: 'Wohin', exact: true }).fill('Eingang');
  await page.getByRole('button', { name: 'Route anzeigen' }).click();
  await expect(page.getByRole('region', { name: 'Routenkarte' })).toBeVisible();
  await expect(page.locator('[data-map-floor-name]')).toHaveText('Obergeschoss');
  const next = page.locator('[data-guide-next]');
  for (let n = 0; n < 20 && await next.isVisible(); n++) await next.click();
  await expect(page.getByRole('heading', { name: 'Ziel erreicht' })).toBeVisible();
  await expect(page.locator('[data-guide-detail]')).toHaveText('Eingang');
  await expect(page.locator('[data-map-floor-name]')).toHaveText('Erdgeschoss');
  await page.getByRole('link', { name: 'Neue Route' }).click();
  await expect(page).toHaveURL(/[?&]von=eingang(?:&|$)/);
  if (await page.getByText('Start ändern', { exact: true }).isVisible()) await page.getByText('Start ändern', { exact: true }).click();
  await expect(page.getByRole('combobox', { name: 'Von', exact: true })).toHaveValue('Eingang');
  await expect(page.getByRole('combobox', { name: 'Wohin', exact: true })).toHaveValue('');
});

test('Eingangs-QR stellt das Ziel vorne an und lässt den Start änderbar', async ({ page }) => {
  await page.goto('/s/eingang');
  await expect(page.getByText('Du bist am Haupteingang', { exact: true })).toBeVisible();
  const start = page.getByRole('combobox', { name: 'Von', exact: true });
  const target = page.getByRole('combobox', { name: 'Wohin', exact: true });
  await expect(start).toBeHidden();
  await target.fill('Sek');
  const suggestions = page.getByRole('listbox', { name: 'Ziele' });
  await expect(suggestions.getByRole('option', { name: /Sekretariat/ })).toBeVisible();
  const button = page.getByRole('button', { name: 'Route anzeigen' });
  expect((await suggestions.boundingBox()).y).toBeLessThan((await button.boundingBox()).y);
  await suggestions.getByRole('option', { name: /Sekretariat/ }).click();
  await button.click();
  await expect(page.getByRole('region', { name: 'Routenkarte' })).toBeVisible();
  await expect(page).toHaveURL(/[?&]von=Eingang&nach=Sekretariat/);

  await page.goto('/s/eingang');
  await page.getByText('Start ändern', { exact: true }).click();
  await expect(start).toHaveValue('Eingang');
  await start.fill('Aula');
  await page.getByRole('listbox', { name: 'Startpunkte' }).getByRole('option', { name: /^Aula/ }).click();
  await target.fill('Sekretariat');
  await button.click();
  await expect(page).toHaveURL(/[?&]von=Aula&nach=Sekretariat/);
});

test('5E uses the right-hand corner room and the route ends at its corridor edge', async ({ page }) => {
  await page.goto('/?von=eingang&nach=5E');
  await expect(page.getByRole('region', { name: 'Routenkarte' })).toBeVisible();
  const next = page.locator('[data-guide-next]');
  for (let n = 0; n < 20 && await next.isVisible(); n++) await next.click();
  await expect(page.getByRole('heading', { name: 'Ziel erreicht' })).toBeVisible();
  const floor = page.locator('[data-plan-floor="og"]');
  await expect(floor.locator('.plan-target')).toContainText('5E');
  await expect(floor.locator('.plan-target rect')).toHaveAttribute('x', '732');
  await expect(floor.locator('.plan-target rect')).toHaveAttribute('y', '453');
  await expect(floor.locator('.plan-destination')).toHaveAttribute('transform', 'translate(731 476)');
});
