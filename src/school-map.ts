import { Router, type Request, type Response } from 'express';
import { drawMap, drawPlanPreview, overviews, routeView } from './school-map-svg.js';
import { floors, locations, type Floor, type Room } from './school-plan.js';
import { findRoom, roomAliases, roomDescription, roomLabel, roomPlan, type Assignments } from './school-rooms.js';
import { guide, type GuideStep } from './school-routing.js';
import { arrow, h, icon, page } from './views.js';
import { parentEveningEntries, parentEveningRoomLabel, parentEveningPublicInfo, parentEveningRoomAliases, parentEveningSearchOptions, parentEveningUrl, showParentEvening } from './parent-evening.js';
import { searchTerms } from './search.js';

export const schoolRouter = Router();
const symbols: Record<string, string> = {
  start: '<circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="1"/>',
  straight: '<path d="M12 20V4m-6 6 6-6 6 6"/>',
  left: '<path d="M17 20v-9a3 3 0 0 0-3-3H5m5-5L5 8l5 5"/>',
  right: '<path d="M7 20v-9a3 3 0 0 1 3-3h9m-5-5 5 5-5 5"/>',
  stairs: '<path d="M4 19h4v-4h4v-4h4V7h4M16 3h4v4"/>',
  arrival: '<path d="m5 12 4 4L19 6"/>',
  swap: '<path d="M8 20V4m-4 4 4-4 4 4m4-4v16m-4-4 4 4 4-4"/>',
  map: '<path d="m3 6 6-2 6 2 6-2v14l-6 2-6-2-6 2V6zm6-2v14m6-12v14"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  minus: '<path d="M5 12h14"/>',
  expand: '<path d="M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5"/>',
  chevron: '<path d="m6 9 6 6 6-6"/>',
  route: '<circle cx="5" cy="5" r="2"/><circle cx="19" cy="19" r="2"/><path d="M5 7v7a2 2 0 0 0 2 2h10a2 2 0 0 1 2 2"/>',
};
const symbol = (name: string) => `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor"
  stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${symbols[name] ?? ''}</svg>`;
const query = (value: unknown) => typeof value === 'string' ? value.trim().slice(0, 100) : '';
const entrance = locations.find(room => room.id === 'eingang')!;
const qrLabels: Record<string, string> = {
  eingang: 'Haupteingang',
  'raum-10-19': 'Vor dem Sekretariat',
  'raum-11-20': 'Vor dem Biologiesaal',
  bibliothek: 'Bei der Bibliothek',
  'raum-21-02': 'Im Gang bei 3F',
  'raum-30-04': 'Vor dem Speisesaal',
  'raum-51-03': 'Im Gang bei 2B',
  'turnsaal-maedchen': 'Vor dem Turnsaal Mädchen',
};

function routeUrl(start: Room | undefined, target?: Room, step?: number, floor?: Floor, event = false) {
  const values = new URLSearchParams();
  if (start) values.set('von', start.id);
  if (target) values.set('nach', target.id);
  if (step) values.set('schritt', String(step + 1));
  if (floor) values.set('etage', floor);
  if (event) values.set('anlass', 'elternsprechtag');
  return values.size ? '/?' + values : '/';
}

function searchField(id: string, label: string, value: string, placeholder: string, mark: string) {
  return `<div class="school-field">
    <label for="${id}">${label}</label>
    <div class="school-input">${mark}<input id="${id}" name="${id}" list="school-room-list" value="${h(value)}"
      placeholder="${placeholder}" maxlength="100" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="search" required aria-controls="${id}-choices"></div>
  </div>`;
}

function stepCard(steps: GuideStep[], current: number, start?: Room, target?: Room, event = false) {
  const item = steps[current];
  if (!item) return '';
  const count = steps.length;
  return `<section class="school-guide" aria-label="Wegbeschreibung">
    <div class="school-guide-top"><strong>${count === 1 ? 'Ankunft' : 'Schritt ' + (current + 1) + ' von ' + count}</strong>
      <span data-guide-floor>${floors[item.floor].name}</span></div>
    <div class="school-progress" aria-hidden="true">${steps.map((_, index) =>
      `<span${index <= current ? ' class="done"' : ''}></span>`).join('')}</div>
    <div class="school-instruction" aria-live="polite" aria-atomic="true">
      <span class="school-direction" data-guide-icon>${symbol(item.kind)}</span>
      <div><h2 data-guide-title>${h(item.title)}</h2><p data-guide-detail>${h(item.detail)}</p></div>
    </div>
    <div class="school-guide-controls">
      <a class="school-back" data-guide-back href="${routeUrl(start, target, Math.max(current - 1, 0), undefined, event)}" aria-label="Voriger Schritt"${current === 0 ? ' hidden' : ''}>${icon('back')}</a>
      <a class="school-primary" data-guide-next href="${routeUrl(start, target, current + 1, undefined, event)}"${current === count - 1 ? ' hidden' : ''}>
        <span>${current === count - 2 ? 'Ankunft anzeigen' : 'Weiter'}</span>${arrow}</a>
      <a class="school-primary" data-guide-reset href="${routeUrl(target ?? start)}"${current < count - 1 ? ' hidden' : ''}>${event ? 'Nächste Lehrkraft' : 'Neue Route'} ${arrow}</a>
    </div>
    <details class="school-all-steps"><summary>Alle Schritte</summary><ol>${steps.map((step, index) =>
      `<li><a href="${routeUrl(start, target, index, undefined, event)}" data-guide-jump="${index}"${current === index ? ' aria-current="step"' : ''}>
      <strong>${h(step.title)}</strong><small>${h(step.detail)}</small></a></li>`).join('')}</ol></details>
  </section>`;
}

function emptyLegend(start: Room | undefined, assignments: Assignments) {
  const favourites = ['raum-10-19', 'bibliothek', 'raum-11-02', 'raum-bibliothek-nebenraum'];
  return `<div class="school-shortcuts"><span>Häufige Ziele</span><div>${favourites.map(id => {
    const target = locations.find(room => room.id === id)!;
    return `<a href="${routeUrl(start ?? entrance, target)}">${h(roomLabel(target, assignments))}</a>`;
  }).join('')}</div></div>`;
}


function showSchoolMap(req: Request, res: Response) {
  const { assignments, year } = roomPlan();
  const from = query(req.query.von);
  const to = query(req.query.nach);
  const start = from ? findRoom(from, assignments) : entrance;
  const publicInfo = parentEveningPublicInfo();
  const target = to ? findRoom(to, assignments) ?? (publicInfo ? locations.find(room =>
    parentEveningRoomAliases[room.id]?.flatMap(searchTerms).some(term => searchTerms(to).includes(term))) : undefined) : undefined;
  const entries = !target || req.query.anlass === 'elternsprechtag' ? parentEveningEntries() : [];
  const teacherOptions = !target && entries.length ? parentEveningSearchOptions(start, entries) : [];
  const tokens = searchTerms(to).filter(Boolean);
  const queryParts = to.match(/[\p{L}\p{M}]+/gu)?.map(searchTerms) ?? [];
  const codeHits = teacherOptions.filter(teacher => teacher.code === to.toUpperCase());
  const nameHits = to && !target ? teacherOptions.filter(teacher => {
    const nameTokens = teacher.aliases.flatMap(searchTerms);
    return searchTerms(teacher.label).some(token => tokens.includes(token)) ||
      (queryParts.length > 0 && queryParts.every(part => part.some(token => nameTokens.includes(token))));
  }) : [];
  const hits = codeHits.length ? codeHits : nameHits;
  if (start && !target && hits.length === 1 && hits[0].target) {
    return res.redirect(302, routeUrl(start, locations.find(room => room.id === hits[0].target), undefined, undefined, true));
  }
  const buffet = !target && ['buffet', 'schulbuffet'].some(term => tokens.includes(term));
  const diningRoom = buffet ? locations.find(room => room.id === 'raum-30-04') : undefined;
  const toilet = !target && ['wc', 'klo', 'toilette', 'toiletten'].some(term => tokens.includes(term));
  const eventLabel = req.query.anlass === 'elternsprechtag' && target ? parentEveningRoomLabel(target, entries) : undefined;
  const event = !!eventLabel;
  const steps = start && target ? guide(start, target, eventLabel ?? roomLabel(target, assignments)) ?? [] : [];
  const hasRoute = steps.length > 0;
  const step = Math.max(0, Math.min(steps.length - 1, (Number(query(req.query.schritt)) || 1) - 1)) | 0;
  const active = steps[step];
  const requestedFloor = req.query.etage;
  const explicitFloor = requestedFloor === 'eg' || requestedFloor === 'og' ? requestedFloor : undefined;
  const floor = explicitFloor ?? active?.floor ?? start?.floor ?? 'eg';
  const qr = req.query.via === 'qr' && start && !hasRoute;
  const eventHome = !hasRoute && (!!entries.length || publicInfo);
  const compact = !!qr || eventHome;
  const targetHint = eventHome && entries.length ? 'Name, Kürzel, Klasse oder Raum' : 'Klasse, Raum oder Ort';
  const problem = from && !start ? 'Dieser Startpunkt wurde nicht gefunden. Wählen Sie Ihren Standort erneut aus.'
    : start && target && !steps.length ? 'Für dieses Start-Ziel-Paar ist kein Weg verfügbar. Bitte folgen Sie der Beschilderung.'
    : to && !target && !hits.length && !buffet && !toilet ? 'Kein Treffer. Prüfen Sie die Schreibweise oder suchen Sie nach Kürzel, Klasse oder Raumnummer.' : '';
  const textResults = hits.length && !target ? `<ul class="school-text-results" aria-label="Passende Lehrkräfte">${hits.map(hit =>
    `<li><strong>${h(hit.label)}</strong><small>${h(hit.info)}</small>${hit.target
      ? `<a href="${h(routeUrl(start, locations.find(room => room.id === hit.target), undefined, undefined, true))}">Weg anzeigen</a>`
      : '<small>Für diesen Raum bitte der Beschilderung folgen.</small>'}</li>`).join('')}</ul>` : '';
  const facilityResult = buffet ? `<p class="school-facility">Der Standort des Buffets beim Elternsprechtag ist nicht bestätigt. Bitte fragen Sie vor Ort nach.
    ${diningRoom ? `<a href="${h(routeUrl(start, diningRoom))}">Weg zum Speisesaal anzeigen</a>` : ''}</p>`
    : toilet ? '<p class="school-facility">Die Toiletten sind im Raumplan mit WC gekennzeichnet. Klappen Sie den Plan auf und wählen Sie Ihr Stockwerk.</p>' : '';
  const payload = {
    options: locations.map(room => ({
      label: roomLabel(room, assignments), info: roomDescription(room),
      aliases: [...roomAliases(room, assignments), ...(publicInfo ? parentEveningRoomAliases[room.id] ?? [] : [])],
    })),
    teachers: eventHome ? teacherOptions : [],
    steps: steps.map((item, index) => ({
      floor: item.floor, kind: item.kind, title: item.title, detail: item.detail, icon: symbol(item.kind),
      view: routeView(item.floor, steps, start, target, item, index === 0),
    })),
    all: overviews,
    views: { eg: routeView('eg', steps, start, target), og: routeView('og', steps, start, target) },
    routes: steps.map((_, index) => routeUrl(start, target, index, undefined, event)),
    floor, step,
  };
  const display = (room: Room | undefined, entered: string) => room ? roomLabel(room, assignments) : entered;
  if (payload.teachers.length) res.setHeader("Cache-Control", "private, no-store");
  res.status(problem ? 422 : 200).send(page('Raumplan', `
    <div class="school-head${hasRoute ? ' school-head-route' : ' school-head-home'}">
      <div><h1>Raumplan</h1></div>
      ${year ? `<span class="school-year">Schuljahr ${h(year)}</span>` : ''}
    </div>
    <div class="school-layout${hasRoute ? ' has-route' : ' school-home'}" data-school="${h(JSON.stringify(payload))}">

      <section class="school-planner" aria-label="Route planen">
        ${eventHome ? `<div class="school-event-line"><strong>Elternsprechtag</strong><span>Mo., 21. Dezember · 16–20 Uhr</span></div>` : ''}
        ${event ? `<a class="parent-back" href="${h(routeUrl(start))}">← Zur Suche</a>` : ''}
        ${steps.length ? `<details class="school-edit"><summary><span>${symbol('route')} <span>Von <strong>${h(display(start, from))}</strong><br>nach <strong>${h(eventLabel ?? display(target, to))}</strong></span></span><span class="school-edit-label">Ändern</span></summary>` : ''}
        <form class="school-form" method="get" action="/">
          ${qr ? '<input type="hidden" name="via" value="qr">' : ''}
          ${compact ? `<details class="school-qr-origin">
            <summary><span>${icon('qr')} <span>Sie sind hier: <strong>${h(start ? (qrLabels[start.id] ?? display(start, from)) : from)}</strong></span></span><span class="school-edit-label">Start ändern</span></summary>
            ${searchField('von', 'Von', display(start, from), 'Eingang oder Raum', symbol('start'))}
            <div class="school-choices" id="von-choices" aria-label="Startpunkte" role="listbox" hidden></div>
          </details>
          ${searchField('nach', 'Wohin', display(target, to), targetHint, icon('pin'))}
          ` : `<div class="school-locations">
            ${searchField('von', 'Von', display(start, from), 'Eingang oder Raum', symbol('start'))}
            <button type="button" class="school-swap" data-swap aria-label="Start und Ziel tauschen" title="Start und Ziel tauschen" hidden>${symbol('swap')}</button>
            ${searchField('nach', 'Wohin', display(target, to), targetHint, icon('pin'))}
          </div>`}
          <datalist id="school-room-list">${payload.options.map(option =>
            `<option value="${h(option.label)}">${h(option.info)}</option>`).join('')}</datalist>
          ${textResults}${facilityResult}
          ${problem ? `<p class="school-error" role="alert">${problem}</p>` : ''}
          ${eventHome ? `${entries.length ? '' : '<p class="school-event-help">Geben Sie den Gesprächsraum aus der Schulmitteilung ein.</p>'}
          <div class="school-event-result" data-teacher-result role="status" hidden></div>
          ${entries.length ? `<noscript><a href="${h(parentEveningUrl(start))}">Lehrkräfte und Räume ansehen</a></noscript>` : ''}` : ''}
          <button type="submit" class="school-primary"><span>${symbol('route')} Route anzeigen</span>${arrow}</button>
          ${compact ? '' : `<div class="school-choices" id="von-choices" aria-label="Startpunkte" role="listbox" hidden></div>
          `}
          <div class="school-choices" id="nach-choices" aria-label="Ziele" role="listbox" hidden></div>
        </form>
        ${steps.length ? '</details>' : ''}
        ${steps.length || eventHome ? '' : emptyLegend(start, assignments)}
      </section>
      ${hasRoute ? '<section class="school-map" aria-label="Routenkarte">' : `<details class="school-map school-map-disclosure"${explicitFloor || toilet ? ' open' : ''}>
        <summary class="school-map-toggle">
          <span class="school-map-toggle-icon">${symbol('map')}</span>
          <strong>Raumplan${eventHome ? '<small>Wählen Sie Erdgeschoss oder Obergeschoss.</small>' : ''}</strong>
          ${symbol('chevron')}
          <span class="school-plan-previews" aria-hidden="true">${(['eg','og'] as const).map(level =>
            `<span class="school-plan-preview" data-preview-floor="${level}">${drawPlanPreview(level)}<span>${floors[level].name}</span></span>`).join('')}</span>
        </summary>`}
        <div class="school-map-head">
          <div class="school-map-title"><strong data-map-floor-name>${floors[floor].name}</strong>
            ${eventHome ? `<div class="school-event-line school-event-line-compact"><strong>Elternsprechtag</strong><span>Mo., 21. Dezember · 16–20 Uhr</span></div>` : ''}
          </div>
          <nav class="school-floor-switch" aria-label="Stockwerk">
            ${(['eg','og'] as const).map(level => `<a href="${routeUrl(start, target, step, level, event)}"
              data-floor="${level}" title="${floors[level].name}" aria-label="${floors[level].short} – ${floors[level].name}" aria-current="${floor === level}">${floors[level].short}</a>`).join('')}
          </nav>
        </div>
        <div class="school-map-stage" tabindex="-1">
          ${drawMap(floor, steps, step, assignments, hasRoute || qr ? start : undefined, hasRoute ? target : undefined)}
        </div>
        <div class="school-map-tools"${hasRoute ? '' : ' data-overview-tools hidden'}>
          ${hasRoute ? `<div class="school-map-key"><span><i class="key-start"></i> Start</span><span><i class="key-route"></i> Weg</span><span><i class="key-end"></i> Ziel</span></div>
            <button type="button" class="school-refocus" data-map-zoom="route" hidden>${symbol('route')} Zum Weg</button>` : ''}
          <div class="school-zoom" data-zoom role="group" aria-label="Kartenansicht" hidden>
            <button type="button" data-map-zoom="in" aria-label="Vergrößern" title="Vergrößern">${symbol('plus')}</button>
            <button type="button" data-map-zoom="out" aria-label="Verkleinern" title="Verkleinern">${symbol('minus')}</button>
            <button type="button" data-map-zoom="all" aria-label="Ganzes Stockwerk anzeigen" title="Ganzes Stockwerk anzeigen">${symbol('expand')}</button>
          </div>
        </div>
      ${hasRoute ? '</section>' : '</details>'}
      ${stepCard(steps, step, start, target, event)}
    </div>`, { schoolMap: true }));
}

schoolRouter.get('/', showSchoolMap);
schoolRouter.get('/elternsprechtag', showParentEvening);
schoolRouter.get('/s/:start', (req, res, next) => {
  const start = locations.find(room => room.id === req.params.start);
  if (!start) return next();
  const params = new URLSearchParams({ von: start.id, via: 'qr' });
  if (query(req.query.q)) params.set('nach', query(req.query.q));
  res.redirect(302, '/?' + params);
});
