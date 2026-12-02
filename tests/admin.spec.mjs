import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { readFile, rename } from 'node:fs/promises';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { PNG } from 'pngjs';
import jsQR from 'jsqr';
import sharp from 'sharp';

const origin = 'https://localhost:39314';
const opts = { headers: { origin }, maxRedirects: 0 };
const screenshot = process.env.NAVI_CAPTURES ? async (page, name, fullPage = true) => {
  await page.screenshot({ path: `docs/abnahme/${name}.png`, fullPage });
} : async () => {};

async function signIn(page) {
  await page.goto('/admin');
  await page.getByLabel('Benutzername').fill('test.pflege');
  await page.getByLabel('Passwort', { exact: true }).fill(process.env.NAVI_TEST_PASS);
  await page.getByRole('button', { name: 'Anmelden', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Abdeckungsmatrix' })).toBeVisible();
}

test('Admin-Übersicht und geschützte Vorschau auf allen Bildschirmgrößen', async ({ page }, info) => {
  await signIn(page);
  await expect(page.getByRole('columnheader')).toHaveCount(6);
  await expect(page.getByRole('row')).toHaveCount(13);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await screenshot(page, info.project.name === 'Desktop Chromium' ? 'pflege-desktop' : info.project.name === 'Kleines Handy' ? 'pflege-handy' : 'pflege-iphone', false);
  await page.goto('/admin/routen/demo-leseweg/vorschau/1');
  await expect(page.getByText('Interne Vorschau · gespeicherter Entwurf')).toBeVisible();
  await expect(page.getByText('Schritt 1 von 4')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  if (info.project.name === 'Kleines Handy') {
    await screenshot(page, 'entwurf-handy', false);
  }
  const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(results.violations).toEqual([]);
});

test('Abnahmebilder für den öffentlichen Hauptablauf', async ({ page }, info) => {
  test.skip(!process.env.NAVI_CAPTURES, 'Screenshots optional');
  if (info.project.name === 'Desktop Chromium') {
    await page.goto('/');
    await screenshot(page, 'start-desktop');
    return;
  }
  test.skip(info.project.name !== 'iPhone WebKit', 'Die Handyserie wird in WebKit festgehalten.');
  await page.goto('/s/demo-eingang');
  await screenshot(page, 'ziele-iphone');
  await page.getByLabel('Ziel suchen').fill('B12');
  await page.getByRole('button', { name: 'Suchen', exact: true }).click();
  await page.getByRole('link', { name: /Demo-Leseraum/ }).click();
  await expect(page.getByText('Schritt 1 von 4')).toBeVisible();
  await screenshot(page, 'fotoweg-iphone');
  for (let step = 0; step < 3; step++) await page.getByRole('link', { name: 'Weiter' }).click();
  await page.getByRole('link', { name: 'Ankunft anzeigen' }).click();
  await screenshot(page, 'ankunft-iphone');
});

test.describe('Schreibende Prüfungen und QR-Dekodierung', () => {
  test.beforeEach(({ page: _page }, info) => test.skip(info.project.name !== 'Desktop Chromium', 'Die gemeinsamen Daten werden nur in Chromium geändert.'));

  test('Anonyme Zugriffe, CSRF, Validierung, Upload, Konflikt, Freigabe und Rückzug', async ({ page, request }) => {
    for (const url of ['/admin', '/admin/fotos', '/admin/routen/demo-entwurf/vorschau/1', '/admin/druck/a4']) {
      const result = await request.get(url, { maxRedirects: 0 });
      expect(result.status()).toBe(303);
      expect(result.headers().location).toBe('/admin/anmelden');
      expect(await result.text()).not.toContain('Demo-Labor');
    }
    expect((await request.get('/admin/bild/vermutet/640')).status()).toBe(401);
    expect((await request.get('/admin/druck/demo-eingang.png')).status()).toBe(401);
    expect((await request.get('/_gesund')).status()).toBe(404);
    expect((await request.post('/admin/routen/neu', { ...opts, form: { start: 'demo-eingang', target: 'demo-labor' } })).status()).toBe(401);
    expect((await request.post('/admin/fotos', { ...opts, multipart: { label: 'anonym' } })).status()).toBe(401);
    await signIn(page);
    const client = page.context().request;
    const cookie = (await page.context().cookies()).find(item => item.name === '__Host-gym_session');
    expect(cookie).toMatchObject({ httpOnly: true, secure: true, sameSite: 'Strict', path: '/' });
    const csrf = await page.locator('input[name=csrf]').first().inputValue();
    expect((await client.post('/admin/routen/neu', { headers: { origin: 'https://falsch.invalid' }, form: { csrf } })).status()).toBe(403);
    expect((await client.post('/admin/routen/neu', { ...opts, form: { start: 'demo-eingang' } })).status()).toBe(403);
    expect((await client.post('/admin/routen/neu', { ...opts, form: { csrf } })).status()).toBe(422);
    await page.goto('/admin/fotos');
    await page.getByLabel('Bezeichnung').fill('Nur im Entwurf');
    await page.getByLabel('Bilddatei').setInputFiles({
      name: 'verkleidet.png', mimeType: 'image/png', buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>'),
    });
    await page.getByRole('button', { name: 'Foto hochladen' }).click();
    await expect(page.getByText(/Wähle ein lesbares JPEG/)).toBeVisible();
    const oversized = await client.post('/admin/fotos', { ...opts, multipart: {
      csrf, label: 'Zu groß', photo: { name: 'zu-gross.png', mimeType: 'image/png', buffer: Buffer.alloc(8 * 1024 * 1024 + 1) },
    } });
    expect(oversized.status()).toBe(413);
    const tooManyPixels = await sharp({ create: { width: 5000, height: 4100, channels: 3, background: '#112233' } }).png().toBuffer();
    expect((await client.post('/admin/fotos', { ...opts, multipart: {
      csrf, label: 'Zu viele Pixel', photo: { name: 'pixel.png', mimeType: 'image/png', buffer: tooManyPixels },
    } })).status()).toBe(422);
    const testPhoto = await sharp({ create: { width: 960, height: 540, channels: 3, background: '#7fa779' } })
      .withExif({ IFD0: { Artist: 'Nicht in den Varianten' } }).jpeg().toBuffer();
    await page.getByLabel('Bilddatei').setInputFiles({ name: 'schild.jpg', mimeType: 'image/jpeg', buffer: testPhoto });
    await page.getByRole('button', { name: 'Foto hochladen' }).click();
    const privateSrc = await page.locator('.photo-library li').filter({ hasText: 'Nur im Entwurf' }).locator('img').getAttribute('src');
    const publicSrc = privateSrc.replace('/admin/bild', '/bild');
    expect((await request.get(privateSrc)).status()).toBe(401);
    expect((await request.get(publicSrc)).status()).toBe(404);
    const savedImage = await client.get(privateSrc);
    expect(savedImage.headers()['cache-control']).toContain('no-store');
    const metadata = await sharp(await savedImage.body()).metadata();
    expect(metadata.width).toBe(640);
    expect(metadata.exif).toBeUndefined();

    const edit = '/admin/routen/demo-entwurf';
    await page.goto(edit);
    await page.getByRole('button', { name: 'Route veröffentlichen' }).click();
    await expect(page.getByText('Eine veröffentlichte Route braucht drei bis fünf Schritte.')).toBeVisible();
    await page.getByRole('button', { name: 'Schritt hinzufügen' }).click();
    await page.getByRole('button', { name: 'Schritt hinzufügen' }).click();
    await page.getByRole('button', { name: 'Schritt hinzufügen' }).click();
    await page.getByRole('button', { name: 'Route veröffentlichen' }).click();
    await expect(page.locator('#photo1-error')).toBeVisible();
    await expect(page.locator('#instruction3-error')).toBeVisible();
    for (const n of [1, 2, 3]) {
      await page.getByLabel(`Foto für Schritt ${n}`).selectOption({ label: 'Nur im Entwurf' });
      await page.getByLabel(`Alternativtext für Schritt ${n}`).fill('Grünes Musterschild');
      await page.getByLabel(`Anweisung für Schritt ${n}`).fill(`Prüfschritt ${n}`);
    }
    await page.getByRole('button', { name: 'Schritt 3 nach oben' }).click();
    await expect(page.getByLabel('Anweisung für Schritt 2')).toHaveValue('Prüfschritt 3');
    const stale = await page.context().newPage();
    await stale.goto(edit);
    await page.getByRole('button', { name: 'Entwurf speichern' }).click();
    await stale.getByRole('button', { name: 'Entwurf speichern' }).click();
    await expect(stale.getByText('Der Eintrag wurde inzwischen geändert')).toBeVisible();
    await stale.close();
    await page.getByRole('link', { name: 'Gespeicherten Entwurf ansehen' }).click();
    await expect(page.getByText('Prüfschritt 1')).toBeVisible();
    await expect(page.getByText('Interne Vorschau · gespeicherter Entwurf')).toBeVisible();

    const start = '/s/demo-eingang';
    const target = start + '/z/demo-labor';
    expect((await request.get(target)).status()).toBe(404);
    await page.getByRole('link', { name: 'Zum Entwurf' }).click();
    await page.getByLabel(/Schule hat diesen Weg/).check();
    await page.getByLabel(/konkrete Weg wurde vor Ort/).check();
    await page.getByRole('button', { name: 'Route veröffentlichen' }).click();
    expect(await (await request.get(target)).text()).toContain('Stufenfreier Weg');
    const liveImage = await request.get(publicSrc);
    expect(liveImage.status()).toBe(200);
    expect(liveImage.headers()['cache-control']).toContain('no-store');

    await page.getByLabel('Anweisung für Schritt 1').fill('<img src=x>');
    await page.getByRole('button', { name: 'Entwurf speichern' }).click();
    expect(await (await request.get(target)).text()).toContain('Prüfschritt 1');
    expect(await (await request.get(target)).text()).not.toContain('&lt;img src=x&gt;');
    await page.getByLabel(/Schule hat diesen Weg/).check();
    await page.getByRole('button', { name: 'Route veröffentlichen' }).click();
    const edited = await (await request.get(target)).text();
    expect(edited).toContain('&lt;img src=x&gt;');
    expect(edited).not.toContain('<img src=x>');
    await page.getByRole('button', { name: 'Veröffentlichung zurückziehen', exact: true }).click();
    expect((await request.get(target)).status()).toBe(404);
    expect((await request.get(publicSrc)).status()).toBe(404);
    expect((await client.get(privateSrc)).status()).toBe(200);

    await page.getByRole('button', { name: 'Abmelden' }).click();
    expect((await client.get(privateSrc)).status()).toBe(401);
    expect((await client.post(edit, { ...opts, form: { csrf } })).status()).toBe(401);
    await signIn(page);
    const db = new DatabaseSync(join(process.env.NAVI_TEST_DIR, 'navi.sqlite'));
    db.exec('UPDATE sessions SET expires = 1');
    db.close();
    expect((await client.get(privateSrc)).status()).toBe(401);
  });

  test('Fünf A4-Schilder, dekodierte HTTPS-Links und stabile IDs bei Umbenennung', async ({ page }, info) => {
    await signIn(page);
    await page.getByRole('link', { name: 'QR-Schilder' }).click();
    const urls = await page.getByRole('link', { name: 'PNG', exact: true }).evaluateAll(links => links.map(link => link.getAttribute('href')));
    expect(urls).toHaveLength(5);
    for (const url of urls) {
      const file = await page.context().request.get(url);
      const png = PNG.sync.read(await file.body());
      const value = jsQR(Uint8ClampedArray.from(png.data), png.width, png.height)?.data;
      expect(value).toBe(origin + '/s/' + url.split('/').at(-1).replace('.png', ''));
      const response = await page.goto(value);
      expect(response.status()).toBe(200);
      await expect(page.getByText('Du bist hier')).toBeVisible();
    }
    await page.goto('/admin/druck/a4');
    await expect(page.getByRole('article')).toHaveCount(5);
    await page.emulateMedia({ media: 'print' });
    await expect(page.locator('.print-toolbar')).toBeHidden();
    const pdf = info.outputPath('QR-Tests-Localhost.pdf');
    await page.pdf({ path: pdf, preferCSSPageSize: true });
    const bytes = await readFile(pdf, 'latin1');
    expect(bytes.match(/\/Type \/Page\b/g)).toHaveLength(5);
    expect(bytes).toContain('/MediaBox [0 0 594.95996 841.91998]');
    await page.emulateMedia({ media: 'screen' });

    await page.goto('/admin/startpunkte/demo-eingang');
    await page.getByLabel('Name', { exact: true }).fill('Demo-Eingang umbenannt');
    await page.getByRole('button', { name: 'Speichern' }).click();
    await page.goto('/s/demo-eingang');
    await expect(page.getByRole('heading', { name: 'Demo-Eingang umbenannt', exact: true })).toBeVisible();
    await page.goto('/admin/startpunkte/demo-eingang');
    await page.getByLabel('Name', { exact: true }).fill('Demo-Eingang');
    await page.getByRole('button', { name: 'Speichern' }).click();
    await page.goto('/admin/startpunkte/demo-forum');
    await page.getByLabel('Aktiv', { exact: true }).uncheck();
    await page.getByRole('button', { name: 'Speichern' }).click();
    await expect(page.getByText('Bestätige die Auswirkungen auf zugeordnete Wege und Ziele.')).toBeVisible();
    await page.getByLabel(/bestätige die Änderung/).check();
    await page.getByRole('button', { name: 'Speichern' }).click();
    expect((await page.goto('/s/demo-forum')).status()).toBe(404);
    await expect(page.getByText(/Dieser QR-Startpunkt ist nicht verfügbar/)).toBeVisible();
    await page.goto('/admin/startpunkte/demo-forum');
    await page.getByLabel('Aktiv', { exact: true }).check();
    await page.getByRole('button', { name: 'Speichern' }).click();

    // Restore the source fixture for the other browser projects.
    await page.goto('/admin/routen/demo-forum-musik');
    await page.getByLabel(/Schule hat diesen Weg/).check();
    await page.getByRole('button', { name: 'Route veröffentlichen' }).click();
  });

  test('Fehlende Datei auf dem Server, Rate Limit und gesperrtes Konto', async ({ page, request }) => {
    await page.goto('/s/demo-eingang/z/demo-leseraum');
    const src = await page.locator('.route-image img').getAttribute('src');
    const file = join(process.env.NAVI_TEST_DIR, 'photos', src.split('/').at(-2) + '-640.webp');
    await rename(file, file + '.hold');
    try {
      await page.reload();
      await expect(page.getByText(/Das Bild ist gerade nicht verfügbar/)).toBeVisible();
      await expect(page.getByText(/Geh geradeaus bis zum Schild/)).toBeVisible();
      expect((await request.get(src)).status()).toBe(404);
    } finally { await rename(file + '.hold', file); }
    for (let i = 0; i < 8; i++) {
      expect((await request.post('/admin/anmelden', { ...opts, form: { username: 'test.limit', password: 'bad' } })).status()).toBe(401);
    }
    expect((await request.post('/admin/anmelden', { ...opts, form: { username: 'test.limit', password: 'bad' } })).status()).toBe(429);
    await signIn(page);
    const db = new DatabaseSync(join(process.env.NAVI_TEST_DIR, 'navi.sqlite'));
    try {
      db.exec("UPDATE admins SET enabled = 0 WHERE username = 'test.pflege'");
      const blocked = await page.context().request.get('/admin', { maxRedirects: 0 });
      expect(blocked.status()).toBe(303);
      expect(blocked.headers().location).toBe('/admin/anmelden');
    } finally { db.exec("UPDATE admins SET enabled = 1 WHERE username = 'test.pflege'"); db.close(); }
  });
});
