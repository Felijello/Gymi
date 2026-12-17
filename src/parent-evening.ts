import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Request, Response } from 'express';
import { config } from './config.js';
import { floors, locations, type Floor, type Room } from './school-plan.js';
import { roomLabel, roomPlan } from './school-rooms.js';
import { guide } from './school-routing.js';
import { arrow, h, icon, page } from './views.js';

const endOfEvent = Date.parse('2026-12-21T20:00:00+01:00');
interface Entry { name: string; tract: number; floor: Floor; room: string }
const approvedEventDataDir = process.env.APP_PARENT_EVENING_DATA_DIR || config.dataDir;
const source = join(approvedEventDataDir, 'elternsprechtag-2026-12-21.json');
const codeSource = join(approvedEventDataDir, 'teacher-codes.json');
function teacherCodes() {
  const clean = new Map<string, string>();
  try {
    const data: unknown = JSON.parse(readFileSync(codeSource, 'utf8'));
    if (data && typeof data === 'object' && !Array.isArray(data)) {
      for (const [name, code] of Object.entries(data)) {
        if (typeof code === 'string' && /^[A-Z0-9]{2,6}$/.test(code)) clean.set(name.normalize('NFC'), code);
      }
    }
  } catch { /* An absent optional directory must not break the room list. */ }
  return clean;
}

// The server reads only the approved event files; never serve the directory as static assets.
// Non-local hosting still requires explicit opt-in.
export function parentEveningPublicInfo(now = Date.now()) {
  return now < endOfEvent && process.env.APP_PARENT_EVENING_PUBLIC_INFO === '1';
}

export function parentEveningEntries(now = Date.now()): Entry[] {
  if (now >= endOfEvent || (!config.insecureLocal && process.env.APP_PARENT_EVENING !== '1')) return [];
  try {
    const entries: unknown = JSON.parse(readFileSync(source, 'utf8'));
    if (!Array.isArray(entries)) return [];
    return entries.filter((row): row is Entry => row != null && typeof row.name === 'string' && row.name.trim() &&
      Number.isInteger(row.tract) && row.tract >= 1 && row.tract <= 6 &&
      (row.floor === 'eg' || row.floor === 'og') &&
      typeof row.room === 'string' && row.room.trim());
  } catch {
    return [];
  }
}

// Explicit event-room crosswalk. Do not resolve against the active school-year
// class labels (they can be reassigned), or guess at unnamed doors.
const doorCodes: Record<string, string> = {
  '1/eg/2F': '10.05', '1/eg/2G': '10.23', '1/eg/2H': '10.24',
  '1/eg/4A': '10.22', '1/eg/4G': '10.21', '1/eg/Direktion': '10.18',
  '1/eg/Administration': '10.20', '1/eg/Konferenzzimmer': '10.17',
  '1/eg/Sprechzimmer': '10.14', '1/eg/Schulärztin': '10.13',
  '1/eg/Musiksaal': '10.26', '1/eg/Chemiesaal': '10.02',
  '1/og/2C': '11.10', '1/og/2D': '11.12', '1/og/2E': '11.14',
  '1/og/3A': '11.09', '1/og/3B': '11.13', '1/og/3C': '11.05',
  '1/og/3D': '11.04', '1/og/3E': '11.18', '1/og/3G': '11.15',
  '1/og/4D': '11.16', '1/og/Biologiesaal': '11.20', '1/og/Physiksaal': '11.02',
  '2/eg/5B': '20.01', '2/eg/5D': '20.09', '2/eg/6D': '20.06',
  '2/eg/7A': '20.08', '2/eg/7B': '20.07', '2/eg/8E': '20.02',
  '2/og/3F': '21.02', '2/og/4B': '21.08', '2/og/4C': '21.09',
  '2/og/4E': '21.07', '2/og/4F': '21.06', '2/og/5C': '21.01',
  '3/eg/6B Speisesaal': '30.04', '3/eg/8C Nachmittagsbetr.': '30.05',
  '4/eg/8B': '40.13', '4/eg/8D': '40.12', '4/og/7CD': '41.08', '4/og/5E': '41.09',
  '1/eg/Chemie-Sammlung': '10.03', '1/eg/Musik-Sammlung': '10.25',
  '1/og/Biologie-Sammlung': '11.19', '1/og/Physik-Sammlung': '11.03', '1/og/Silent Room': '11.17',
  '5/eg/Coaching Room': '50.03', '5/eg/Techn. Werken Sammlung': '50.05',
  '5/eg/6AC': '50.04', '5/eg/8A': '50.11',
  '5/og/1A': '51.11', '5/og/1B': '51.10', '5/og/1C': '51.09',
  '5/og/1D': '51.08', '5/og/1E': '51.07', '5/og/1F': '51.06',
  '5/og/1G': '51.05', '5/og/2A': '51.04', '5/og/2B': '51.03',
  '1/og/Bildner.-Sammlung': '11.11', '2/og/Serverraum': '21.03',
  '6/eg/Sportlehrerinnen 1': '60.03', '6/eg/Garderobe Mädchen 1': '60.04',
  '6/eg/Garderobe Mädchen 2': '60.06', '6/eg/Sportlehrerinnen 2': '60.07',
  '6/eg/Sportlehrer 1': '60.11', '6/eg/Garderobe Knaben 1': '60.12',
  '6/eg/Sportlehrer 2': '60.15', '6/eg/Ausweichraum': '60.17',
};

function eventRoom(entry: Entry) {
  const door = doorCodes[[entry.tract, entry.floor, entry.room].join('/')];
  return locations.find(room => room.floor === entry.floor && (door ? room.number === door :
    entry.tract === 5 && ((entry.room === 'Bibliothek' && room.id === 'bibliothek') ||
      (entry.room === '5A' && room.id === 'raum-bibliothek-nebenraum'))));
}

const entrance = locations.find(room => room.id === 'eingang')!;
export function parentEveningUrl(start: Room = entrance) {
  return `/elternsprechtag?von=${encodeURIComponent(start.id)}`;
}

export function showParentEvening(req: Request, res: Response, next: () => void) {
  const entries = parentEveningEntries();
  const start = locations.find(room => room.id === req.query.von) ?? entrance;
  if (!entries.length) {
    if (!parentEveningPublicInfo()) return next();
    const { assignments } = roomPlan();
    const options = locations.filter(room => room.id !== start.id && (room.name || assignments[room.id]))
      .map(room => `<option value="${h(roomLabel(room, assignments))}"></option>`).join('');
    return res.send(page('Elternsprechtag', `
      <div class="parent-directory">
        <a class="parent-back" href="/s/eingang">← Zum Raumplan</a>
        <header class="school-head parent-head"><div><p>Montag, 21. Dezember · 16:00–20:00 Uhr</p><h1>Elternsprechtag</h1></div></header>
        <p class="parent-help">Sehen Sie den Gesprächsraum in der Mitteilung der Schule nach. Geben Sie dann die Raum- oder Klassenbezeichnung ein. Ihren gebuchten Termin finden Sie in WebUntis.</p>
        <form class="school-planner parent-controls" action="/" method="get">
          <input type="hidden" name="von" value="${h(start.id)}">
          <label for="parent-room-search">Gesprächsraum oder Klasse</label>
          <div class="school-input">${icon('pin')}<input id="parent-room-search" name="nach" list="parent-public-rooms"
            placeholder="z. B. 4D oder Konferenzraum" required maxlength="100" autocomplete="off"></div>
          <datalist id="parent-public-rooms">${options}</datalist>
          <button type="submit" class="school-primary">Weg anzeigen ${arrow}</button>
        </form>
        <p class="parent-note">Raum nicht gefunden? Bitte folgen Sie der Beschilderung vor Ort.</p>
      </div>`, { schoolMap: true }));
  }
  res.setHeader("Cache-Control", "private, no-store");
  // Avoid room-guessing and only offer routes that the graph can actually calculate.
  const codes = teacherCodes();
  const cards = entries.map((entry) => {
    const code = codes.get(entry.name.normalize('NFC'));
    const target = eventRoom(entry);
    const routed = target && !!guide(start, target, entry.room);
    const url = target ? '/?' + new URLSearchParams({ von: start.id, nach: target.id, anlass: 'elternsprechtag' }) : '';
    const place = entry.room === '8C Nachmittagsbetr.' ? '8C · Nachmittagsbetreuung' : entry.room;
    return `<li data-evening-entry data-name="${h(entry.name)}" data-code="${h(code ?? '')}">
      <div class="parent-room"><strong>${h(entry.name)}${code ? ' (' + h(code) + ')' : ''}</strong>
        <span>${h(place)} · Trakt ${entry.tract} · ${floors[entry.floor].name}</span>
        ${routed ? '' : '<small>Keine digitale Route. Bitte der Beschilderung folgen.</small>'}
      </div>
      ${routed ? `<a class="parent-route" href="${h(url)}" aria-label="Weg zu ${h(entry.name)}">Weg anzeigen ${arrow}</a>` : ''}
    </li>`;
  }).join('');
  const back = start === entrance ? '/s/eingang' : '/?' + new URLSearchParams({ von: start.id });
  res.send(page('Elternsprechtag', `
    <div class="parent-directory">
      <a class="parent-back" href="${h(back)}">← Zum Raumplan</a>
      <header class="school-head parent-head"><div><p>Montag, 21. Dezember · 16:00–20:00 Uhr</p><h1>Elternsprechtag</h1></div></header>
      <p class="parent-help">Lehrkraft finden und den Weg zum Gesprächsraum anzeigen.</p>
      <section class="parent-controls" data-evening-controls hidden aria-label="Lehrkraft suchen">
        <label for="parent-search">Name der Lehrkraft</label>
        <div class="school-input">${icon('pin')}<input type="search" id="parent-search" placeholder="Name oder Lehrerkürzel"
          autocomplete="off" spellcheck="false" maxlength="80"></div>
      </section>
      <p class="parent-note">Start: ${h(start === entrance ? 'Haupteingang' : start.name || start.classes || ('Raum ' + start.number))}.
        Den gebuchten Termin finden Sie in WebUntis.</p>
      <p class="parent-count" role="status" data-evening-count>${entries.length} Einträge</p>
      <ul class="parent-results" aria-label="Lehrkräfte und Räume">${cards}</ul>
      <p class="parent-empty" data-evening-empty hidden>Keine passende Lehrkraft. Prüfen Sie den Namen oder das Kürzel.</p>
    </div><script defer src="/assets/parent-evening.js"></script>`, { schoolMap: true }));
}

export function parentEveningEntryLink(start: Room = entrance, hasList = true) {
  return `<a class="parent-entry" href="${h(parentEveningUrl(start))}">
    <span class="parent-entry-icon">${icon('pin')}</span>
    <span><strong>Elternsprechtag</strong><small>${hasList ? 'Lehrkraft und Raum finden' : 'Weg zum Gesprächsraum finden'}</small></span>${arrow}
  </a>`;
}

export function parentEveningRoomLabel(target: Room, entries: Entry[]) {
  return entries.find(entry => eventRoom(entry)?.id === target.id)?.room;
}
export function parentEveningSearchOptions(start: Room | undefined, entries: Entry[]) {
  const codes = teacherCodes();
  return entries.map(entry => {
    const target = eventRoom(entry);
    const code = codes.get(entry.name.normalize('NFC'));
    return {
      label: entry.name, code, aliases: entry.name.split(/[\s-]+/u),
      info: [entry.room, 'Trakt ' + entry.tract, floors[entry.floor].name, code ? 'Kürzel ' + code : ''].filter(Boolean).join(' · '),
      teacher: true, target: start && target && guide(start, target, entry.room) ? target.id : undefined,
    };
  });
}

// Alternative public labels for already mapped physical doors.
export const parentEveningRoomAliases: Record<string, string[]> = {
  'raum-10-17': ['Konferenzzimmer'],
  'raum-11-20': ['Biologiesaal'],
  'raum-10-13': ['Schulärztin'],
  'raum-11-11': ['Bildner.-Sammlung', 'Kunstsammlung'],
};
