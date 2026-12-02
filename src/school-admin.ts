import { Router, urlencoded, type Response } from 'express';
import multer from 'multer';
import QRCode from 'qrcode';
import { csrf } from './admin-fields.js';
import { adminPage, session } from './admin-places.js';
import { csrfValid, field, sessionFor } from './auth.js';
import { config } from './config.js';
import { geminiEnabled, PlanReadError, scanRoomPlan, tesseract } from './school-import.js';
import { classroomRooms, floors, locations } from './school-plan.js';
import { expandClasses, normalizeClasses, publishRoomPlan, roomDescription, roomLabel, roomPlan } from './school-rooms.js';
import { h, heading, link, notice } from './views.js';

export const schoolAdmin = Router();
const section = '/admin/raumplan';
const title = 'Raumbelegung';
const periodPattern = /^20\d{2}\/20\d{2}$/;
const formatPlan = (year: string) => periodPattern.test(year) && Number(year.slice(0, 4)) + 1 === Number(year.slice(5));
function currentSchoolYear() {
  const local = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Vienna', year: 'numeric', month: '2-digit' });
  const start = Number(local.slice(0, 4)) - (Number(local.slice(5, 7)) < 9 ? 1 : 0);
  return start + '/' + (start + 1);
}
type RoomPlan = ReturnType<typeof roomPlan>;
function editor(res: Response, options: {
  plan?: RoomPlan; detected?: Set<string>; info?: string; error?: string; status?: number;
} = {}) {
  const active = roomPlan();
  const plan = options.plan ?? { ...active, year: active.year || currentSchoolYear() };
  const uploadEnabled = Boolean(tesseract || geminiEnabled);
  const localMode = tesseract ? '<option value="local">Lokal · Tesseract</option>' : '';
  const cloudMode = geminiEnabled ? '<option value="gemini">Google Gemini</option>' : '';
  adminPage(res, title, `${heading(title, 'Klassen für das Schuljahr Räumen zuordnen.', link('/', 'Schulkarte öffnen'))}
    ${options.info ? notice(options.info) : ''}${options.error ? notice(options.error, 'error') : ''}
    <div class="flow">
      <section class="editor"><h2>Raumpläne einlesen</h2>
      ${uploadEnabled ? `<form class="flow" method="post" enctype="multipart/form-data" action="${section}/einlesen">
        ${csrf(session(res).csrf)}
        <div class="field"><label for="eg-plan">Foto Erdgeschoss</label><input id="eg-plan" name="eg" type="file" accept="image/jpeg,image/png,image/webp" required></div>
        <div class="field"><label for="og-plan">Foto Obergeschoss</label><input id="og-plan" name="og" type="file" accept="image/jpeg,image/png,image/webp" required></div>
        <div class="field"><label for="recognition">Texterkennung</label><select id="recognition" name="provider">${localMode}${cloudMode}</select></div>
        ${geminiEnabled ? '<label class="checkbox"><input type="checkbox" name="external" value="1"> Bei Gemini diese zwei Bilder zur Erkennung an Google senden.</label>' : ''}
        <small>Pro Stockwerk ein möglichst gerades, gut lesbares Foto. JPEG, PNG oder WebP · jeweils bis 12 MB.</small>
        <button class="button secondary" type="submit">Fotos einlesen und Vorschau prüfen</button>
      </form>` : notice('Für den Foto-Import muss die Texterkennung auf dem Server eingerichtet sein. Die Tabelle kann direkt bearbeitet werden.')}
      </section>
      <form class="editor flow" method="post" action="${section}/veroeffentlichen">
        ${csrf(session(res).csrf)}
        <input type="hidden" name="revision" value="${plan.revision}">
        <div><h2>${options.detected ? 'Erkannte Raumbelegung prüfen' : 'Klassen bearbeiten'}</h2>
          <p>Nur Klassen eintragen, z. B. 5A oder 7C/D. Ein leeres Feld entfernt die Zuordnung.</p></div>
        <div class="field"><label for="school-year">Schuljahr</label><input id="school-year" name="year" required maxlength="9"
          pattern="20[0-9]{2}/20[0-9]{2}" placeholder="2026/2027" value="${h(plan.year)}"></div>
        ${(['eg','og'] as const).map(floor => `<details open><summary><strong>${floors[floor].name}</strong></summary>
          <div class="table-wrap"><table class="coverage"><thead><tr><th scope="col">Raum</th><th scope="col">Klasse(n)</th>
            ${options.detected ? '<th scope="col">Foto</th>' : ''}</tr></thead>
          <tbody>${classroomRooms.filter(room => room.floor === floor).sort((a,b) => (a.number ?? '').localeCompare(b.number ?? ''))
            .map(room => `<tr><th scope="row">${h(room.number ? 'Raum ' + room.number : room.name)}</th>
              <td><input aria-label="Klassen für ${h(room.number ? 'Raum ' + room.number : room.name)}" name="${room.id}"
                maxlength="24" autocomplete="off" value="${h(plan.assignments[room.id])}"></td>
              ${options.detected ? `<td>${options.detected.has(room.id) ? 'Erkannt' : 'Bisheriger Eintrag'}</td>` : ''}
            </tr>`).join('')}</tbody></table></div></details>`).join('')}
        <button class="button primary" type="submit">Raumbelegung veröffentlichen</button>
      </form>
      <section class="editor"><h2>QR-Startpunkt testen</h2>
        <form class="flow" action="${section}/qr" method="get">
          <div class="field"><label for="qr-start">Fester Ort</label><select id="qr-start" name="start">
            ${locations.filter(room => room.name || roomLabel(room, active.assignments) !== 'Raum ' + room.number).map(room =>
              `<option value="${room.id}">${h(roomLabel(room, active.assignments))} · ${h(roomDescription(room))}</option>`).join('')}
          </select></div><button class="button secondary" type="submit">QR-Code anzeigen</button>
        </form></section>
    </div>`, section, options.status);
}
schoolAdmin.get('/raumplan', (req, res) => editor(res, {
  info: req.query.saved === '1' ? 'Die Raumbelegung ist auf der Schulkarte aktualisiert.' : undefined,
}));
schoolAdmin.get('/raumplan/qr', async (req, res) => {
  const room = locations.find(item => item.id === req.query.start);
  if (!room) return res.status(404).end();
  const target = config.origin + '/s/' + room.id;
  res.type('png').send(await QRCode.toBuffer(target, { type: 'png', margin: 4, scale: 12, errorCorrectionLevel: 'M' }));
});


schoolAdmin.post('/raumplan/veroeffentlichen', urlencoded({ extended: false, limit: '16kb', parameterLimit: 120 }), (req, res) => {
  if (!csrfValid(req, session(res))) return res.status(403).end();
  const active = roomPlan();
  const revision = field(req, 'revision');
  const year = field(req, 'year').trim().slice(0, 20);
  const draft: RoomPlan = { revision: /^\d+$/.test(revision) ? Number(revision) : -1, year, assignments: {} };
  const names = new Map<string, string>();
  let error = !formatPlan(year) ? 'Gib ein aufeinanderfolgendes Schuljahr ein, z. B. 2026/2027.' : '';
  for (const room of classroomRooms) {
    const value: unknown = req.body?.[room.id];
    const raw = typeof value === 'string' ? value.trim().slice(0, 24) : '';
    const labels = typeof value === 'string' && value.length <= 24 ? normalizeClasses(raw) : undefined;
    const label = room.number || room.name;
    draft.assignments[room.id] = labels ?? raw;
    if (labels === undefined && !error) error = 'Prüfe die Klassenbezeichnung für ' + label + '.';
    for (const name of expandClasses(labels ?? '')) {
      const previous = names.get(name);
      if (previous && !error) error = name + ' steht sowohl bei ' + previous + ' als auch bei ' + label + '.';
      names.set(name, label);
    }
  }
  if (error) return editor(res, { plan: draft, error, status: 422 });
  if (draft.revision !== active.revision || !publishRoomPlan(draft)) {
    return editor(res, { plan: draft, error: 'Jemand hat die Raumbelegung inzwischen geändert. Öffne die aktuelle Belegung in einem zweiten Tab und übertrage deine Änderungen.', status: 409 });
  }
  res.redirect(303, section + '?saved=1');
});

const upload = multer({ storage: multer.memoryStorage(), limits: {
  fileSize: 12 * 1024 * 1024, files: 2, fields: 3, fieldSize: 200, parts: 6, headerPairs: 30,
} }).fields([{ name: 'eg', maxCount: 1 }, { name: 'og', maxCount: 1 }]);
let scanning = false;
schoolAdmin.post('/raumplan/einlesen', (req, res, next) => {
  if (!req.is('multipart/form-data')) return res.status(415).end();
  if (scanning) return editor(res, { error: 'Ein Raumplan wird gerade eingelesen. Versuche es gleich noch einmal.', status: 429 });
  scanning = true;
  let parsed = false;
  const release = () => { if (!parsed) scanning = false; };
  res.once('close', release);
  upload(req, res, async uploadError => {
    res.removeListener('close', release);
    if (res.destroyed) return;
    parsed = true;
    try {
      const current = sessionFor(req);
      if (!current) return res.status(401).end();
      if (uploadError) {
        const tooLarge = uploadError instanceof multer.MulterError && uploadError.code === 'LIMIT_FILE_SIZE';
        return editor(res, { error: tooLarge ? 'Jedes Foto darf höchstens 12 MB groß sein.' : 'Wähle genau ein Bild pro Stockwerk.', status: tooLarge ? 413 : 422 });
      }
      if (!csrfValid(req, current)) return res.status(403).end();
      const files = req.files as Record<string, Express.Multer.File[]> | undefined;
      const eg = files?.eg?.[0], og = files?.og?.[0];
      if (!eg || !og) return editor(res, { error: 'Wähle ein Bild für das Erdgeschoss und eines für das Obergeschoss.', status: 422 });
      const provider = field(req, 'provider');
      if (provider !== 'local' && provider !== 'gemini') return res.status(422).end();
      if (provider === 'gemini' && field(req, 'external') !== '1') {
        return editor(res, { error: 'Bestätige die Übermittlung an Google oder wähle die lokale Erkennung.', status: 422 });
      }
      const baseline = roomPlan();
      const found = await scanRoomPlan({ eg: eg.buffer, og: og.buffer }, provider);
      if (res.destroyed) return;
      if (!sessionFor(req)) return res.status(401).end();
      const recognized = { ...found.eg, ...found.og };
      const detected = new Set(Object.keys(recognized));
      if (!detected.size) return editor(res, { error: 'Keine Klasse konnte einem festen Raum zugeordnet werden. Versuche geradere Fotos oder bearbeite die Tabelle.', status: 422 });
      editor(res, {
        plan: { ...baseline, year: currentSchoolYear(), assignments: { ...baseline.assignments, ...recognized } }, detected,
        info: 'Erkannt: ' + Object.keys(found.eg).length + ' Räume im Erdgeschoss, ' + Object.keys(found.og).length +
          ' im Obergeschoss. Vergleiche die Vorschau mit beiden Fotos. Bisherige Einträge bleiben bei ausgelassenen Räumen zunächst im Entwurf.',
      });
    } catch (problem) {
      if (problem instanceof PlanReadError) return editor(res, { error: problem.message, status: 422 });
      next(problem);
    } finally {
      scanning = false;
    }
  });
});
