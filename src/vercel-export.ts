import { createServer } from 'node:http';
import { mkdir, writeFile, cp } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import type { AddressInfo } from 'node:net';
import app from './app.js';
import { config } from './config.js';
import { destinations, images, isPublicPhoto, routeByPair, starts, steps } from './db.js';
import { photoPath, widths } from './images.js';
import { pathUrl, searchFields, startIsPublic, startUrl } from './public.js';
import { h } from './views.js';

if (!config.readOnlyDemo) throw new Error('Der Export erfordert einen schreibgeschützten Demo-Bestand.');
const output = resolve(process.argv[2] ?? 'vercel-output');
const server = createServer(app);
await new Promise<void>((ready, reject) => {
  server.once('error', reject);
  server.listen(0, '127.0.0.1', ready);
});
const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;

async function save(path: string, url: string, expected = 200, search = '') {
  const response = await fetch(base + url);
  if (response.status !== expected) throw new Error(`Export fehlgeschlagen: ${url} (${response.status})`);
  let html = await response.text();
  if (search) html = html.replace('</body>',
    `<template id="demo-suche-daten">${h(search)}</template><script type="module" src="/assets/demo-suche.js"></script></body>`);
  const file = join(output, path);
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, html);
}

try {
  await mkdir(output, { recursive: true });
  await cp('public', join(output, 'assets'), { recursive: true });
  await cp('dist/search.js', join(output, 'assets', 'search.js'));
  await cp('deploy/demo-suche.js', join(output, 'assets', 'demo-suche.js'));
  await save('index.html', '/');
  await save('impressum.html', '/impressum');
  await save('404.html', '/s/unbekannt', 404);
  const targets = destinations().filter(place => place.active);
  for (const point of starts().filter(startIsPublic)) {
    const start = startUrl(point.id);
    const search = [];
    for (const target of targets) {
      const prefix = pathUrl(point.id, target.id);
      const route = routeByPair(point.id, target.id);
      const reachable = target.at_start === point.id || route?.published_version != null;
      search.push({ path: prefix, fields: searchFields(target), name: target.name, room: target.room, reachable });
      if (!reachable) continue;
      await save(`${prefix}.html`, prefix);
      if (target.at_start === point.id || route?.published_version == null) continue;
      const version = route.published_version;
      for (const step of [...steps(route.id, 'live').map((_step, index) => String(index + 1)), 'ankunft']) {
        await save(`${prefix}/${step}.html`, `${prefix}/${step}?v=${version}`);
      }
    }
    await save(`${start}.html`, start, 200, JSON.stringify(search));
  }
  for (const photo of images().filter(item => isPublicPhoto(item.id))) {
    for (const width of widths) {
      const path = join(output, 'bild', photo.id, String(width));
      await mkdir(dirname(path), { recursive: true });
      // Keep the extension in the static build so Vercel detects the WebP type.
      await cp(photoPath(photo.id, width), `${path}.webp`);
    }
  }
} finally {
  await new Promise<void>((done, reject) => server.close(error => error ? reject(error) : done()));
}
