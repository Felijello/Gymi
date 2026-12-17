import { Router, type Request, type Response } from 'express';
import { config } from './config.js';
import { destinations, destinationById, isPublicPhoto, routeByPair, startById, starts, steps, type Destination, type Start } from './db.js';
import { idPattern, photoPath, photoAvailable } from './images.js';
import { searchMatches } from './search.js';
import { arrow, h, heading, icon, imageView, link, notice, page } from './views.js';

export const publicRouter = Router();
export const startIsPublic = (start: Start | undefined): start is Start => Boolean(start?.active && start.approved);
export const startUrl = (id: string) => `/s/${id}`;
export const pathUrl = (start: string, target: string) => `${startUrl(start)}/z/${target}`;
const details = (...values: string[]) => values.filter(Boolean).join(' · ');
const valid = (id: string) => idPattern.test(id);

function listRow(url: string, name: string, meta: string, symbol: 'pin' | 'door') {
  return `<li><a class="list-row" href="${h(url)}"><span class="row-icon">${icon(symbol)}</span>
    <span class="row-text"><strong>${h(name)}</strong>${meta ? `<small>${h(meta)}</small>` : ''}</span>${arrow}</a></li>`;
}

function home(res: Response, reason = '', status = 200) {
  const points = starts().filter(startIsPublic);
  res.status(status).send(page('Startpunkt wählen', `
  ${reason ? notice(reason, 'error') : ''}
  ${heading('Startpunkt wählen', 'Wählen Sie den Ort, an dem Sie gerade stehen.')}
  <div class="public-grid"><section aria-label="Startpunkte">
  ${points.length ? `<ul class="directory">${points.map(start => listRow(startUrl(start.id), start.name, details(start.building, start.floor), 'pin')).join('')}</ul>` :
  notice('Derzeit gibt es keine freigegebenen Startpunkte. Bitte fragen Sie in der Schule nach dem Weg.')}
  </section><aside class="scan-help"><span class="row-icon">${icon('qr')}</span>
    <h2>Ein QR-Schild in Ihrer Nähe?</h2><p>Scannen Sie den QR-Code mit Ihrer Handykamera, um Ihren Startpunkt direkt zu öffnen.</p>
  </aside></div>`, { focus: !!reason }));
}

const matches = (target: Destination, query: string) => searchMatches(searchFields(target), query);
export const searchFields = (target: Destination) => [target.name, target.room, target.floor, target.keywords];

function location(start: Start, preview: boolean) {
  return `<div class="location-panel">
  <span class="location-icon">${icon('pin')}</span><div><p>Sie sind hier</p><h1 tabindex="-1">${h(start.name)}</h1>
  ${details(start.building, start.floor) ? `<p class="location-detail">${h(details(start.building, start.floor))}</p>` : ''}</div>
  ${preview ? '' : '<a href="/">Startpunkt wechseln ' + arrow + '</a>'}</div>`;
}

export function targetPage(start: Start, query: string, preview = false) {
  const active = destinations().filter(target => target.active);
  const available = active.filter(target => target.at_start === start.id || routeByPair(start.id, target.id)?.published_version != null);
  const result = available.filter(target => !query || matches(target, query));
  const other = query ? active.filter(target => matches(target, query) && !available.includes(target)) : [];
  return `${location(start, preview)}
  <div class="flow">
  ${preview ? notice(startIsPublic(start) ? 'Interne Vorschau. Dieser Startpunkt ist öffentlich sichtbar.' : 'Interne Vorschau. Dieser Startpunkt ist derzeit verborgen.') :
  `<form class="search-form" method="get" action="${h(startUrl(start.id))}">
    <label for="q">Ziel suchen</label><div class="search-line"><span class="search-control">${icon('search')}
    <input id="q" type="search" name="q" maxlength="80" placeholder="Name oder Raumnummer" value="${h(query)}"></span>
    <button class="button primary" type="submit">Suchen</button></div>
    ${query ? `<a class="clear-search" href="${h(startUrl(start.id))}">Suche löschen</a>` : ''}</form>`}
  <section class="results" aria-labelledby="results-title"><div class="section-title"><h2 id="results-title">${query ? 'Suchergebnisse' : 'Erreichbare Ziele'}</h2>
  ${result.length ? `<span>${result.length} ${result.length === 1 ? 'Ziel' : 'Ziele'}</span>` : ''}</div>
  ${result.length ? `<ul class="directory">${result.map(target => {
    const meta = details(target.room ? `Raum ${target.room}` : '', target.floor, target.at_start === start.id ? 'Am Startpunkt' : '');
    return preview ? `<li><div class="list-row"><span class="row-icon">${icon('door')}</span><span class="row-text"><strong>${h(target.name)}</strong><small>${h(meta)}</small></span></div></li>` :
      listRow(pathUrl(start.id, target.id) + (target.at_start === start.id ? '' :
        `?v=${routeByPair(start.id, target.id)?.published_version}`), target.name, meta, 'door');
  }).join('')}</ul>` : (other.length ? '' : notice(query ? 'Kein Ziel gefunden. Versuchen Sie es mit einem anderen Namen oder der Raumnummer.' :
    'Von diesem Startpunkt gibt es noch keinen bestätigten Weg. Wählen Sie einen anderen Startpunkt.'))}
  ${other.length ? `<div class="unavailable"><h3>Von diesem Startpunkt gibt es noch keinen bestätigten Weg</h3>
    <ul>${other.map(target => `<li>${h(target.name)}${target.room ? ` · Raum ${h(target.room)}` : ''}</li>`).join('')}</ul>
    <a href="/">Startpunkt wechseln</a></div>` : ''}
  </section></div>`;
}

function findStart(req: Request<{ start: string }>, res: Response) {
  const id = req.params.start;
  const start = valid(id) ? startById(id) : undefined;
  if (!startIsPublic(start)) {
    home(res, start ? 'Dieser QR-Startpunkt ist nicht verfügbar. Wählen Sie Ihren Standort aus der Liste.' :
      'Dieser QR-Code ist unbekannt. Wählen Sie Ihren Standort aus der Liste.', 404);
    return;
  }
  return start;
}

export function arrival(target: Destination, start: Start, already: boolean, lastPhoto = '') {
  return `<div class="flow walk"><div class="arrival"><span class="location-icon">${icon('check')}</span>
    <p>${already ? 'Sie sind bereits am Ziel' : 'Ziel erreicht'}</p><h1 tabindex="-1">${h(target.name)}</h1>
    <p>${h(target.landmark)}${target.room ? ` · Raum ${h(target.room)}` : ''}</p></div>
    ${lastPhoto}
    <div class="walk-actions">${link(startUrl(start.id), 'Anderes Ziel wählen', 'primary', arrow)}${link('/', 'Startpunkt wechseln')}</div>
  </div>`;
}

export function stepView(options: {
  title: string; index: number; count: number; photo: string; instruction: string;
  previous: string; next: string; exit: string; last: boolean; free?: boolean; preview?: boolean;
}) {
  const { title, index, count, photo, instruction, previous, next, exit, last, free, preview } = options;
  return `<div class="flow walk">
  <a class="back-link" href="${h(exit)}">${icon('back')} ${preview ? 'Zum Entwurf' : 'Zur Zielauswahl'}</a>
  <div class="walk-heading"><h1 tabindex="-1">${h(title)}</h1>${free ? '<p>Stufenfreier Weg</p>' : ''}
  <p class="progress-label">Schritt <strong>${index}</strong> von ${count}</p>
  <div aria-hidden="true" class="progress">${Array.from({ length: count }, (_, step) => `<span class="${step < index ? 'done' : ''}"></span>`).join('')}</div></div>
  ${photo || notice('Das Bild ist gerade nicht verfügbar. Lesen Sie die Anweisung und gehen Sie nur weiter, wenn Sie sich sicher orientieren können.')}
  <p class="instruction">${h(instruction || 'Für diesen Abschnitt fehlt noch eine Anweisung.')}</p>
  <div class="walk-actions">${next ? link(next, last ? 'Ankunft anzeigen' : 'Weiter', 'primary', arrow) : ''}
    ${previous ? link(previous, 'Zurück') : ''}</div>
  ${preview ? '' : '<p class="walk-help">Lädt das Bild langsam? Die Anweisung können Sie bereits lesen.</p>'}
  </div>`;
}

publicRouter.get('/', (_req, res) => home(res));
publicRouter.get('/s/:start', (req, res) => {
  const start = findStart(req, res);
  if (!start) return;
  const query = req.query.q;
  if (query !== undefined && (typeof query !== 'string' || query.length > 80)) {
    res.status(400).send(page('Ziel suchen', notice('Geben Sie höchstens 80 Zeichen ein.', 'error') + targetPage(start, '')));
    return;
  }
  res.send(page(start.name, targetPage(start, query?.trim() ?? '')));
});

function routePage(req: Request<{ start: string; target: string; step?: string }>, res: Response) {
  const start = findStart(req, res);
  if (!start) return;
  const target = valid(req.params.target) ? destinationById(req.params.target) : undefined;
  const route = target && routeByPair(start.id, target.id);
  if (target?.active && target.at_start === start.id) {
    res.send(page(target.name, arrival(target, start, true), { focus: true }));
    return;
  }
  if (!target?.active || !route || route.published_version === null) {
    res.status(404).send(page('Weg nicht verfügbar', heading('Dieser Weg ist nicht verfügbar', 'Wählen Sie ein anderes Ziel oder wechseln Sie den Startpunkt.') +
      `<div class="walk-actions">${link(startUrl(start.id), 'Zur Zielauswahl', 'primary')}${link('/', 'Startpunkt wechseln')}</div>`));
    return;
  }
  const routeSteps = steps(route.id, 'live');
  const base = pathUrl(start.id, target.id);
  const version = route.published_version;
  if ((req.params.step || req.query.v !== undefined) && req.query.v !== String(version)) {
    res.status(409).send(page('Weg wurde aktualisiert', heading('Dieser Weg wurde aktualisiert', 'Gehen Sie zum Startpunkt zurück, bevor Sie den neuen Weg beginnen.') +
      link(startUrl(start.id), 'Zur Zielauswahl', 'primary')));
    return;
  }
  const step = req.params.step ?? '1';
  const stepLink = (n: number | 'ankunft') => `${base}/${n}?v=${version}`;
  if (step === 'ankunft') {
    const last = routeSteps.at(-1);
    const photo = last && photoAvailable(last.photo_id) ?
      imageView(`/bild/${last.photo_id}`, last.alt, config.demo ? 'Demo-Illustration' : '', false) : '';
    res.send(page(target.name, arrival(target, start, false, photo), { focus: true }));
    return;
  }
  const index = /^[1-5]$/.test(step) ? Number(step) : 0;
  const current = routeSteps[index - 1];
  if (!current) {
    res.status(404).send(page('Schritt nicht verfügbar', heading('Dieser Schritt ist nicht verfügbar') + link(startUrl(start.id), 'Zur Zielauswahl', 'primary')));
    return;
  }
  const last = index === routeSteps.length;
  const photo = photoAvailable(current.photo_id) ?
    imageView(`/bild/${current.photo_id}`, current.alt, config.demo ? 'Demo-Illustration' : '') : '';
  res.send(page(target.name, stepView({
    title: target.name, index, count: routeSteps.length, photo, instruction: current.instruction,
    previous: index > 1 ? stepLink(index - 1) : '', next: stepLink(last ? 'ankunft' : index + 1),
    exit: startUrl(start.id), last, free: Boolean(route.step_free),
  }), { focus: true }));
}
publicRouter.get('/s/:start/z/:target', routePage);
publicRouter.get('/s/:start/z/:target/:step', routePage);

publicRouter.get('/bild/:id/:width', (req, res, next) => {
  const { id, width } = req.params;
  if (!valid(id) || (width !== '640' && width !== '1440') || !isPublicPhoto(id)) {
    res.status(404).end();
    return;
  }
  res.type('image/webp').sendFile(photoPath(id, width === '640' ? 640 : 1440), { cacheControl: false, lastModified: false, acceptRanges: false }, error => {
    if (error) next(error);
  });
});
