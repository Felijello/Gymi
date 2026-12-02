import { randomUUID } from 'node:crypto';
import { Router, type Request, type Response } from 'express';
import { field, type Session } from './auth.js';
import { all, destinations, destinationById, startById, starts, transaction, withdraw, write, type Destination, type Start } from './db.js';
import { idPattern } from './images.js';
import { arrival, startIsPublic, targetPage } from './public.js';
import { checkbox, csrf, hidden, input, select, state, submit, type Errors } from './admin-fields.js';
import { arrow, h, heading, link, notice, page } from './views.js';

export const placeRouter = Router();
export const adminPage = (res: Response, title: string, body: string, section: string, status = 200) =>
  res.status(status).send(page(title, body, { section, csrf: (res.locals.session as Session).csrf, wide: true }));
export const session = (res: Response) => res.locals.session as Session;

export function missing(res: Response, section = '/admin') {
  adminPage(res, 'Eintrag fehlt', heading('Dieser Eintrag ist nicht verfügbar') + link(section, 'Zur Übersicht'), section, 404);
}
export function conflict(res: Response, url: string, section: string) {
  adminPage(res, 'Änderungen überprüfen', heading('Der Eintrag wurde inzwischen geändert',
    'Öffne den aktuellen Stand. Vergleiche ihn mit deinen Eingaben, bevor du erneut speicherst.') +
    link(url, 'Aktuellen Stand öffnen', 'primary'), section, 409);
}

const startBlank: Start = { id: '', name: '', building: '', floor: '', active: 0, approved: 0, revision: 0 };
const destinationBlank: Destination = { id: '', name: '', room: '', floor: '', keywords: '', landmark: '', at_start: null, active: 0, revision: 0 };
const locationOptions = () => [['', 'Keiner'], ...starts().map(start =>
  [start.id, start.name + (startIsPublic(start) ? '' : ' (intern)')])] as [string, string][];
const sectionUrl = (target: boolean) => target ? '/admin/ziele' : '/admin/startpunkte';
const editUrl = (section: string, id: string) => `${section}/${id || 'neu'}`;

function placeList(res: Response, target: boolean) {
  const section = sectionUrl(target);
  const title = target ? 'Ziele' : 'Startpunkte';
  const values = target ? destinations() : starts();
  adminPage(res, title,
    heading(title, '', link(editUrl(section, ''), target ? 'Ziel anlegen' : 'Startpunkt anlegen', 'primary', arrow)) +
    (values.length ? `<ul class="directory admin-list">${values.map(item => `<li><a class="list-row" href="${editUrl(section, item.id)}">
    <span class="row-text"><strong>${h(item.name)}</strong><small>${h('room' in item ? item.room : item.building)}${item.floor ? ` · ${h(item.floor)}` : ''}</small></span>
    ${state(!item.active ? 'Inaktiv' : ('approved' in item && !item.approved) ? 'Intern' : 'Aktiv', item.active ? 'positive' : '')}${arrow}</a></li>`).join('')}</ul>` :
      notice(target ? 'Lege ein Ziel an, um Wege dorthin zu pflegen.' : 'Lege einen Startpunkt für ein QR-Schild an.')), section);
}

function dependencies(target: boolean, id: string) {
  if (!id) return { routes: [], colocated: [] };
  const routes = target ? all<{ id: string; published_version: number | null }>('SELECT id, published_version FROM routes WHERE target_id = ?', id) :
    all<{ id: string; published_version: number | null }>('SELECT id, published_version FROM routes WHERE start_id = ?', id);
  const colocated = target ? [] : all<{ id: string; name: string }>('SELECT id, name FROM destinations WHERE at_start = ?', id);
  return { routes, colocated };
}

function editPlace(res: Response, place: Start | Destination, errors: Errors = {}, status = 200, acknowledge = false) {
  const target = 'room' in place;
  const section = sectionUrl(target);
  const title = place.id ? (target ? 'Ziel bearbeiten' : 'Startpunkt bearbeiten') : (target ? 'Neues Ziel' : 'Neuer Startpunkt');
  const related = dependencies(target, place.id);
  const live = related.routes.filter(route => route.published_version !== null);
  const hasDependencies = related.routes.length > 0 || related.colocated.length > 0;
  adminPage(res, title, `
  <a class="back-link" href="${section}">${target ? 'Alle Ziele' : 'Alle Startpunkte'}</a>
  ${heading(title, '', place.id ? link(`${editUrl(section, place.id)}/vorschau`, 'Interne Vorschau') : '')}
  ${Object.keys(errors).length ? notice('Prüfe die markierten Felder.', 'error') : ''}
  <form class="editor" method="post" action="${editUrl(section, place.id)}">
    ${csrf(session(res).csrf)}${hidden('revision', place.revision)}
    <div class="form-grid">${input('name', 'Name', place.name, errors, { required: true, max: 90 })}
    ${target ? input('room', 'Raumnummer', place.room, errors, { max: 40 }) : input('building', 'Gebäudeteil', place.building, errors, { max: 70 })}
    ${input('floor', 'Stockwerk', place.floor, errors, { max: 50 })}
    ${target ? input('keywords', 'Suchbegriffe', place.keywords, errors, { max: 220 }) : ''}</div>
    ${target ? input('landmark', 'Erkennbares Merkmal bei der Ankunft', place.landmark, errors, { required: true, max: 140 }) +
    select('at_start', 'Ziel liegt direkt am Startpunkt', place.at_start ?? '', locationOptions(), errors) : ''}
    ${checkbox('active', 'Aktiv', !!place.active)}
    ${!target ? checkbox('approved', 'Standort und Schildbezeichnung sind bestätigt', !!place.approved) : ''}
    ${hasDependencies ? `<div class="dependency"><h2>Abhängigkeiten</h2>
      <p>${related.routes.length} zugeordnete Wege, davon ${live.length} veröffentlicht.</p>
      ${related.colocated.length ? `<p>Ziele direkt am Startpunkt: ${related.colocated.map(item => `<a href="/admin/ziele/${item.id}">${h(item.name)}</a>`).join(', ')}</p>` : ''}
      <p>Wenn du den Eintrag deaktivierst oder seine Lage änderst, werden betroffene Wege zurückgezogen. Die Entwürfe bleiben erhalten.</p>
      ${checkbox('acknowledge', 'Ich bestätige die Änderung mit ihren Auswirkungen.', acknowledge, errors)}</div>` : ''}
    <div class="form-actions">${submit('Speichern')}${link(section, 'Abbrechen')}</div>
  </form>`, section, status);
}

function savePlace(req: Request, res: Response, target: boolean) {
  const section = sectionUrl(target);
  const id = String(req.params.id ?? 'neu');
  const existing = id === 'neu' ? (target ? destinationBlank : startBlank) :
    (idPattern.test(id) ? target ? destinationById(id) : startById(id) : undefined);
  if (!existing) return missing(res, section);
  const errors: Errors = {};
  const value = (name: string, max: number, required = false) => {
    const text = field(req, name).trim();
    if (text.length > max) errors[name] = `Gib höchstens ${max} Zeichen ein.`;
    else if (!text && required) errors[name] = 'Fülle dieses Feld aus.';
    return text.slice(0, max);
  };
  const base = { ...existing, name: value('name', 90, true), floor: value('floor', 50), active: Number(field(req, 'active') === '1') };
  const edited: Start | Destination = 'room' in base ?
    { ...base, room: value('room', 40), keywords: value('keywords', 220), landmark: value('landmark', 140, true), at_start: field(req, 'at_start') || null } :
    { ...base, building: value('building', 70), approved: Number(field(req, 'approved') === '1') };
  if ('at_start' in edited && edited.at_start && (!idPattern.test(edited.at_start) || !startById(edited.at_start))) {
    errors.at_start = 'Wähle einen vorhandenen Startpunkt.';
  }
  const acknowledged = field(req, 'acknowledge') === '1';
  const newId = existing.id || randomUUID();
  const result = transaction(() => {
    if (existing.id && String(existing.revision) !== field(req, 'revision')) return 'conflict';
    const moved = existing.id && (
      (existing.active && !edited.active) || existing.floor !== edited.floor ||
      ('room' in existing && 'room' in edited && (existing.room !== edited.room || existing.at_start !== edited.at_start || existing.landmark !== edited.landmark)) ||
      ('building' in existing && 'building' in edited && (existing.building !== edited.building || (existing.approved && !edited.approved)))
    );
    const related = dependencies(target, existing.id);
    if (moved && (related.routes.length || related.colocated.length) && !acknowledged) {
      errors.acknowledge = 'Bestätige die Auswirkungen auf zugeordnete Wege und Ziele.';
    }
    if (Object.keys(errors).length) return 'invalid';
    if ('room' in edited) {
      const fields = [edited.name, edited.room, edited.floor, edited.keywords, edited.landmark, edited.at_start, edited.active] as const;
      if (existing.id) {
        if (!write(`UPDATE destinations SET name = ?, room = ?, floor = ?, keywords = ?, landmark = ?, at_start = ?, active = ?, revision = revision + 1
          WHERE id = ? AND revision = ?`, ...fields, newId, existing.revision)) return 'conflict';
      } else {
        write('INSERT INTO destinations VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)', newId, ...fields);
      }
    } else {
      const fields = [edited.name, edited.building, edited.floor, edited.active, edited.approved] as const;
      if (existing.id) {
        if (!write(`UPDATE start_points SET name = ?, building = ?, floor = ?, active = ?, approved = ?, revision = revision + 1
          WHERE id = ? AND revision = ?`, ...fields, newId, existing.revision)) return 'conflict';
      } else {
        write('INSERT INTO start_points VALUES (?, ?, ?, ?, ?, ?, 1)', newId, ...fields);
      }
    }
    if (moved) for (const route of related.routes) {
      // Changing the physical location invalidates open route forms as well as live steps.
      if (route.published_version !== null) withdraw(route.id);
      else write('UPDATE routes SET revision = revision + 1 WHERE id = ?', route.id);
    }
    return 'saved';
  });
  if (result === 'invalid') return editPlace(res, edited, errors, 422, acknowledged);
  if (result === 'conflict') return conflict(res, editUrl(section, existing.id), section);
  res.redirect(303, section);
}

for (const target of [false, true]) {
  const section = sectionUrl(target);
  const prefix = section.slice('/admin'.length);
  placeRouter.get(prefix, (_req, res) => placeList(res, target));
  placeRouter.get(`${prefix}/neu`, (_req, res) => editPlace(res, target ? destinationBlank : startBlank));
  placeRouter.get(`${prefix}/:id`, (req, res) => {
    const place = idPattern.test(req.params.id) ? (target ? destinationById(req.params.id) : startById(req.params.id)) : undefined;
    if (!place) return missing(res, section);
    editPlace(res, place);
  });
  placeRouter.post(`${prefix}/:id`, (req, res) => savePlace(req, res, target));
  placeRouter.get(`${prefix}/:id/vorschau`, (req, res) => {
    const id = req.params.id;
    if (!idPattern.test(id)) return missing(res, section);
    const start = target ? undefined : startById(id);
    const place = target ? destinationById(id) : start;
    if (!place) return missing(res, section);
    const startAtTarget = 'room' in place && place.at_start ? startById(place.at_start) : undefined;
    const targetPreview = 'room' in place ? (startAtTarget ?
      arrival(place, startAtTarget, true) :
      `<div class="flow">${heading(place.name, [place.room && `Raum ${place.room}`, place.floor].filter(Boolean).join(' · '))}<p>${h(place.landmark)}</p></div>`) : '';
    res.send(page('Interne Vorschau', `<a class="back-link" href="${editUrl(section, id)}">Zur Bearbeitung</a>` +
      (start ? targetPage(start, '', true) : notice('Interne Vorschau') + targetPreview)));
  });
}
