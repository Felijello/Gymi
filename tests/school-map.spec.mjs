import { expect, test } from '@playwright/test';

test.use({ baseURL: 'http://localhost:39316' });

test('Klassen lassen sich antippen, auch wenn das Eingabefeld vorher den Fokus verliert', async ({ page, isMobile }) => {
  await page.goto('/');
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
