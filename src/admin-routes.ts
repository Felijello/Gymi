import { randomUUID } from 'node:crypto';
import { Router, type Response } from 'express';
import { field } from './auth.js';
import { all, destinations, destinationById, images, publish, replaceDraft, routeById, routeByPair, starts, startById, steps, transaction, withdraw, write, type Route, type Step } from './db.js';
import { idPattern, photoAvailable } from './images.js';
import { pathUrl, startIsPublic, stepView } from './public.js';
import { checkbox, csrf, hidden, input, select, state, submit, type Errors } from './admin-fields.js';
import { adminPage, conflict, missing, session } from './admin-places.js';
import { arrow, h, heading, imageView, link, notice, page } from './views.js';

export const routeRouter = Router();
const section = '/admin/routen';
const routeUrl = (id: string) => `${section}/${id}`;
const blank: Step = { photo_id: null, alt: '', instruction: '' };

export function matrix() {
  const sources = starts().filter(start => start.active);
  const targets = destinations().filter(target => target.active);
  if (!sources.length || !targets.length) return notice('Lege aktive Startpunkte und Ziele an, um die Abdeckung zu sehen.');
  const routes = new Map(all<Route>('SELECT * FROM routes').map(route => [`${route.start_id}/${route.target_id}`, route]));
  let covered = 0;
  const rows = targets.map(target =>
    `<tr><th scope="row">${h(target.name)}${target.room ? `<small>${h(target.room)}</small>` : ''}</th>${sources.map(start => {
      const route = routes.get(`${start.id}/${target.id}`);
      const same = target.at_start === start.id;
      const live = Boolean(startIsPublic(start) && (same || (route && route.published_version !== null)));
      if (live) covered++;
      const label = live ? 'Veröffentlicht' : (route || same) ? 'Entwurf' : 'Fehlt';
      const url = route ? routeUrl(route.id) : same ? `/admin/ziele/${target.id}` : `${section}/neu?start=${start.id}&amp;ziel=${target.id}`;
      return `<td><a class="matrix-link" href="${url}" aria-label="${h(start.name)} → ${h(target.name)}: ${label}">${state(label, live ? 'positive' : route ? 'draft' : '')}</a>
        ${same ? '<small>Am Startpunkt</small>' : ''}</td>`;
    }).join('')}</tr>`).join('');
  return `<section class="matrix" aria-labelledby="matrix-title"><div class="section-title"><h2 id="matrix-title">Abdeckungsmatrix</h2>
  <span>${covered} von ${sources.length * targets.length} verfügbar</span></div>
  <div class="table-wrap" role="region" aria-label="Abdeckungsmatrix, horizontal scrollbar" tabindex="0"><table>
  <thead><tr><th scope="col">Ziel / Start</th>${sources.map(start => `<th scope="col">${h(start.name)}${start.approved ? '' : '<small>Intern</small>'}</th>`).join('')}</tr></thead>
  <tbody>${rows}</tbody></table></div></section>`;
}

function newRoute(res: Response, start: string, target: string, errors: Errors = {}) {
  const sources = starts().map(point => [point.id, point.name] as [string, string]);
  const targets = destinations().map(place => [place.id, place.name] as [string, string]);
  adminPage(res, 'Neue Route', heading('Neue Route') + `<form class="editor" method="post" action="${section}/neu">
    ${csrf(session(res).csrf)}${select('start', 'Startpunkt', start, [['', 'Bitte wählen'], ...sources], errors)}
    ${select('target', 'Ziel', target, [['', 'Bitte wählen'], ...targets], errors)}
    <div class="form-actions">${submit('Entwurf anlegen')}${link(section, 'Abbrechen')}</div></form>`, section, Object.keys(errors).length ? 422 : 200);
}

function editRoute(res: Response, route: Route, draft: Step[], errors: Errors = {}, status = 200, flags = { confirmed: false, free: false }) {
  const start = startById(route.start_id)!;
  const target = destinationById(route.target_id)!;
  const url = routeUrl(route.id);
  const photoOptions: [string, string][] = [['', 'Foto auswählen'], ...images().map(photo => [photo.id, photo.label] as [string, string])];
  // Retain the checked stufenfrei value only when a validation error redisplays the form.
  const live = route.published_version !== null;
  adminPage(res, 'Route bearbeiten', `
  <a class="back-link" href="${section}">Alle Routen</a>
  ${heading(`${start.name} → ${target.name}`, '', draft.length ? link(`${url}/vorschau/1`, 'Gespeicherten Entwurf ansehen') : '')}
  <div class="editor-status">${state(live ? 'Veröffentlicht' : 'Entwurf', live ? 'positive' : 'draft')}
    ${live ? '<span>Besucher:innen sehen die veröffentlichte Version.</span>' : '<span>Dieser Weg ist intern.</span>'}
    ${live ? link(pathUrl(start.id, target.id), 'Öffentlichen Weg ansehen', 'text-button') : ''}</div>
  ${Object.keys(errors).length ? notice('Prüfe die markierten Felder.', 'error') : ''}
  <form class="editor route-editor" method="post" action="${url}">
  ${csrf(session(res).csrf)}${hidden('revision', route.revision)}${hidden('count', draft.length)}
  <div class="section-title"><h2>Schritte</h2><a href="/admin/fotos">Fotos verwalten</a></div>
  ${draft.map((step, index) => {
    const n = index + 1;
    return `<fieldset class="step-fields"><legend>Schritt ${n}</legend>
      <div class="step-fields-grid"><div>${select(`photo${n}`, `Foto für Schritt ${n}`, step.photo_id, photoOptions, errors)}
      ${input(`alt${n}`, `Alternativtext für Schritt ${n}`, step.alt, errors, { max: 160 })}
      ${input(`instruction${n}`, `Anweisung für Schritt ${n}`, step.instruction, errors, { max: 200 })}</div>
      ${photoAvailable(step.photo_id) ? `<img class="thumb" src="/admin/bild/${step.photo_id}/640" alt="" loading="lazy">` : ''}</div>
      <div class="step-tools">
        ${n > 1 ? `<button name="action" value="up-${n}" class="button secondary" aria-label="Schritt ${n} nach oben">Nach oben</button>` : ''}
        ${n < draft.length ? `<button name="action" value="down-${n}" class="button secondary" aria-label="Schritt ${n} nach unten">Nach unten</button>` : ''}
        <button name="action" value="remove-${n}" class="button secondary" aria-label="Schritt ${n} entfernen">Entfernen</button>
      </div></fieldset>`;
  }).join('')}
  ${errors.count ? notice(errors.count, 'error') : ''}
  <div class="form-actions">${submit('Entwurf speichern', ' name="action" value="save"')}
  ${draft.length < 5 ? '<button class="button secondary" name="action" value="add">Schritt hinzufügen</button>' : ''}</div>
  <section class="publish-panel"><h2>Veröffentlichen</h2>
  ${errors.publish ? notice(errors.publish, 'error') : ''}
  <p>${draft.length} von 3–5 Schritten. Prüfe den Weg und die Fotos vor der Freigabe.</p>
  ${checkbox('confirmed', 'Die Schule hat diesen Weg und seine Fotos freigegeben.', flags.confirmed, errors)}
  ${checkbox('free', 'Dieser konkrete Weg wurde vor Ort als stufenfrei überprüft.', flags.free, errors)}
  ${submit('Route veröffentlichen', ' name="action" value="publish"')}</section></form>
  ${live ? `<form class="editor withdraw-form" method="post" action="${url}/zurueckziehen">
    <h2>Veröffentlichung zurückziehen</h2><p>Der Weg und seine exklusiven Fotos sind danach intern. Der Entwurf bleibt erhalten.</p>
    ${csrf(session(res).csrf)}${hidden('revision', route.revision)}
    <button class="button secondary" type="submit">Veröffentlichung zurückziehen</button></form>` : ''}`, section, status);
}

routeRouter.get('/routen', (_req, res) => {
  adminPage(res, 'Routen', heading('Routen', 'Wege zwischen Startpunkten und Zielen pflegen.', link(`${section}/neu`, 'Route anlegen', 'primary', arrow)) + matrix(), section);
});
routeRouter.get('/routen/neu', (req, res) =>
  newRoute(res, typeof req.query.start === 'string' ? req.query.start : '', typeof req.query.ziel === 'string' ? req.query.ziel : ''));
routeRouter.post('/routen/neu', (req, res) => {
  const start = field(req, 'start');
  const target = field(req, 'target');
  const errors: Errors = {};
  if (!idPattern.test(start) || !startById(start)) errors.start = 'Wähle einen Startpunkt.';
  const destination = idPattern.test(target) ? destinationById(target) : undefined;
  if (!destination) errors.target = 'Wähle ein Ziel.';
  if (destination?.at_start === start) errors.target = 'Dieses Ziel liegt bereits am Startpunkt.';
  if (Object.keys(errors).length) return newRoute(res, start, target, errors);
  const id = transaction(() => {
    const existing = routeByPair(start, target);
    if (existing) return existing.id;
    const id = randomUUID();
    write('INSERT INTO routes(id, start_id, target_id) VALUES (?, ?, ?)', id, start, target);
    return id;
  });
  res.redirect(303, routeUrl(id));
});
routeRouter.get('/routen/:id', (req, res) => {
  const route = idPattern.test(req.params.id) ? routeById(req.params.id) : undefined;
  if (!route) return missing(res, section);
  editRoute(res, route, steps(route.id, 'draft'));
});
routeRouter.post('/routen/:id', (req, res) => {
  const route = idPattern.test(req.params.id) ? routeById(req.params.id) : undefined;
  if (!route) return missing(res, section);
  const url = routeUrl(route.id);
  const action = field(req, 'action');
  const countString = field(req, 'count');
  if (!/^[0-5]$/.test(countString) || !/^(?:save|add|publish|(?:up|down|remove)-[1-5])$/.test(action)) {
    return adminPage(res, 'Ungültige Eingabe', heading('Öffne den Entwurf erneut') + link(url, 'Zum Entwurf'), section, 400);
  }
  const count = Number(countString);
  const errors: Errors = {};
  const known = new Set(images().map(photo => photo.id));
  const checkedText = (name: string, max: number) => {
    const value = field(req, name).trim();
    if (value.length > max) errors[name] = `Gib höchstens ${max} Zeichen ein.`;
    else if (!value && action === 'publish') errors[name] = 'Fülle dieses Feld aus.';
    return value.slice(0, max);
  };
  const draft = Array.from({ length: count }, (_unused, i) => {
    const n = i + 1;
    const photo = field(req, `photo${n}`);
    const photo_id = known.has(photo) ? photo : null;
    if ((photo && !photo_id) || (action === 'publish' && !photoAvailable(photo_id))) {
      errors[`photo${n}`] = 'Wähle ein verfügbares Foto.';
    }
    return { photo_id, alt: checkedText(`alt${n}`, 160), instruction: checkedText(`instruction${n}`, 200) };
  });
  const flags = { confirmed: field(req, 'confirmed') === '1', free: field(req, 'free') === '1' };
  const outcome = transaction(() => {
    const current = routeById(route.id)!;
    if (String(current.revision) !== field(req, 'revision') || current.revision !== route.revision) return 'conflict';
    if (action === 'publish') {
      const start = startById(route.start_id);
      const target = destinationById(route.target_id);
      if (!startIsPublic(start) || !target?.active || target.at_start === route.start_id) {
        errors.publish = 'Der Startpunkt muss aktiv und bestätigt sein. Das Ziel muss aktiv sein und an einem anderen Ort liegen.';
      }
      if (count < 3) errors.count = 'Eine veröffentlichte Route braucht drei bis fünf Schritte.';
      if (!flags.confirmed) errors.confirmed = 'Bestätige die Freigabe für diese Route.';
    }
    if (Object.keys(errors).length) return 'invalid';
    if (action === 'add' && count < 5) draft.push({ ...blank });
    const [operation, position] = action.split('-');
    const index = Number(position) - 1;
    if (index >= 0 && index < count) {
      if (operation === 'remove') draft.splice(index, 1);
      const other = index + (operation === 'up' ? -1 : 1);
      if ((operation === 'up' || operation === 'down') && other >= 0 && other < count) {
        [draft[index], draft[other]] = [draft[other], draft[index]];
      }
    }
    replaceDraft(route.id, draft);
    if (action === 'publish') publish(current, flags.free, session(res).username);
    else write('UPDATE routes SET revision = revision + 1 WHERE id = ?', route.id);
    return 'saved';
  });
  if (outcome === 'conflict') return conflict(res, url, section);
  if (outcome === 'invalid') return editRoute(res, route, draft, errors, 422, flags);
  res.redirect(303, url);
});
routeRouter.post('/routen/:id/zurueckziehen', (req, res) => {
  const id = req.params.id;
  const outcome = transaction(() => {
    const route = idPattern.test(id) ? routeById(id) : undefined;
    if (!route) return 'missing';
    if (String(route.revision) !== field(req, 'revision')) return 'conflict';
    if (route.published_version !== null) withdraw(id);
    return 'saved';
  });
  if (outcome === 'missing') return missing(res, section);
  if (outcome === 'conflict') return conflict(res, routeUrl(id), section);
  res.redirect(303, routeUrl(id));
});
routeRouter.get('/routen/:id/vorschau/:step', (req, res) => {
  const { id, step } = req.params;
  const route = idPattern.test(id) ? routeById(id) : undefined;
  if (!route) return missing(res, section);
  const draft = steps(id, 'draft');
  const index = /^[1-5]$/.test(step) ? Number(step) : 0;
  const current = draft[index - 1];
  if (!current) return missing(res, section);
  const target = destinationById(route.target_id)!;
  const url = routeUrl(id);
  const preview = (n: number) => `${url}/vorschau/${n}`;
  const content = stepView({
    title: target.name, index, count: draft.length, instruction: current.instruction, exit: url,
    photo: photoAvailable(current.photo_id) ? imageView(`/admin/bild/${current.photo_id}`, current.alt) : '',
    previous: index > 1 ? preview(index - 1) : '', next: index < draft.length ? preview(index + 1) : '', last: false, preview: true,
  });
  res.send(page('Entwurfsvorschau', '<div class="preview-shell">' + notice('Interne Vorschau · gespeicherter Entwurf') + content + '</div>', { focus: true }));
});
