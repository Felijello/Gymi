import { Router, urlencoded, type Request, type Response } from 'express';
import multer from 'multer';
import QRCode from 'qrcode';
import { config } from './config.js';
import { csrfValid, field, forget, login, sameOrigin, sessionFor } from './auth.js';
import { all, destinations, images, read, starts } from './db.js';
import { idPattern, InvalidPhoto, UploadSessionEnded, photoAvailable, photoPath, savePhoto, uploadLimit } from './images.js';
import { startIsPublic, startUrl } from './public.js';
import { csrf, errorFor, described, input, submit, type Errors } from './admin-fields.js';
import { adminPage, missing, placeRouter, session } from './admin-places.js';
import { matrix, routeRouter } from './admin-routes.js';
import { schoolAdmin } from './school-admin.js';
import { arrow, h, heading, icon, link, notice, page } from './views.js';

export const adminRouter = Router();
adminRouter.use(sameOrigin);
const form = urlencoded({ extended: false, limit: '16kb', parameterLimit: 40 });

function signInPage(res: Response, user = '', message = '', status = 200) {
  res.status(status).send(page('Anmelden', `<div class="login-panel">
    <span class="row-icon">${icon('sign')}</span>${heading('Pflegebereich', 'Melden Sie sich mit Ihrem persönlichen Konto an.')}
    ${message ? notice(message, 'error') : ''}
    <form method="post" action="/admin/anmelden">
    ${input('username', 'Benutzername', user, {}, { max: 64, required: true, autocomplete: 'username' })}
    ${input('password', 'Passwort', '', {}, { max: 256, required: true, type: 'password', autocomplete: 'current-password' })}
    ${submit('Anmelden')}</form></div>`));
}
adminRouter.get('/anmelden', (req, res) => {
  if (sessionFor(req)) return res.redirect(303, '/admin');
  signInPage(res);
});
adminRouter.post('/anmelden', form, async (req, res) => {
  const result = await login(req, res);
  if (result === 'ok') return res.redirect(303, '/admin');
  if (result === 'limited') {
    res.set('Retry-After', '900');
    return signInPage(res, '', 'Zu viele Anmeldeversuche. Versuch es in 15 Minuten erneut.', 429);
  }
  signInPage(res, field(req, 'username').slice(0, 64), 'Benutzername oder Passwort stimmt nicht.', 401);
});
adminRouter.use((req, res, next) => {
  const session = sessionFor(req);
  if (!session) {
    if (req.method === 'GET' && !req.path.startsWith('/bild/') && !req.path.endsWith('.png')) {
      return res.redirect(303, '/admin/anmelden');
    }
    return res.status(401).end();
  }
  res.locals.session = session;
  next();
});

const library = '/admin/fotos';
if (config.schoolMap) adminRouter.use(schoolAdmin);
function photoLibrary(res: Response, label = '', errors: Errors = {}, status = 200) {
  const values = images();
  const uses = new Map(all<{ photo_id: string; count: number }>(`SELECT photo_id, COUNT(DISTINCT route_id) AS count FROM steps GROUP BY photo_id`)
    .map(row => [row.photo_id, row.count]));
  adminPage(res, 'Fotos', `${heading('Fotos', 'Nur freigegebene Bilder ohne erkennbare Personen hochladen.')}
  <form class="editor upload-editor" method="post" enctype="multipart/form-data" action="${library}">
  ${csrf(session(res).csrf)}${input('label', 'Bezeichnung', label, errors, { max: 100, required: true })}
  <div class="field"><label for="photo">Bilddatei</label><input id="photo" name="photo" type="file" accept="image/jpeg,image/png,image/webp" required
    ${described('photo', errors)}>${errorFor('photo', errors)}<small>JPEG, PNG oder WebP · höchstens 8 MB und 20 Megapixel</small></div>
  ${submit('Foto hochladen')}</form>
  <div class="section-title"><h2>Fotobibliothek</h2><span>${values.length} ${values.length === 1 ? 'Foto' : 'Fotos'}</span></div>
  ${values.length ? `<ul class="photo-library">${values.map(photo => `<li>
    ${photoAvailable(photo.id) ? `<img src="/admin/bild/${photo.id}/640" alt="" loading="lazy">` : '<span>Bilddatei fehlt</span>'}
    <strong>${h(photo.label)}</strong><small>${uses.get(photo.id) ?? 0} zugeordnete Wege</small></li>`).join('')}</ul>` :
    notice('Noch keine Fotos vorhanden.')}`, library, status);
}
adminRouter.get('/fotos', (_req, res) => photoLibrary(res));
const upload = multer({ storage: multer.memoryStorage(), limits: {
  fileSize: uploadLimit, files: 1, fields: 2, fieldSize: 400, parts: 4, headerPairs: 30,
} }).single('photo');
let uploads = 0;
adminRouter.post('/fotos', (req, res, next) => {
  if (!req.is('multipart/form-data')) return res.status(415).end();
  if (uploads >= 2) return res.status(429).send('Gerade laufen mehrere Uploads. Versuch es gleich noch einmal.');
  uploads++;
  const release = () => { uploads--; };
  res.once('close', release);
  upload(req, res, async error => {
    try {
      // The exact Origin was verified before reading the upload body.
      if (!sessionFor(req)) return res.status(401).end();
      if (error) {
        if (!(error instanceof multer.MulterError)) return res.status(400).send('Die Bilddatei konnte nicht gelesen werden.');
        const message = error.code === 'LIMIT_FILE_SIZE' ? 'Die Datei darf höchstens 8 MB groß sein.' : 'Wähle genau eine gültige Bilddatei.';
        return photoLibrary(res, field(req, 'label').slice(0, 100), { photo: message }, error.code === 'LIMIT_FILE_SIZE' ? 413 : 422);
      }
      const current = sessionFor(req);
      if (!current || !csrfValid(req, current)) return res.status(403).end();
      const label = field(req, 'label').trim();
      const errors: Errors = {};
      if (!label || label.length > 100) errors.label = 'Gib eine Bezeichnung mit 1–100 Zeichen ein.';
      if (!req.file) errors.photo = 'Wähle ein Foto.';
      if (Object.keys(errors).length || !req.file) return photoLibrary(res, label.slice(0, 100), errors, 422);
      await savePhoto(req.file.buffer, label, () => !res.destroyed && Boolean(sessionFor(req)));
      res.redirect(303, library);
    } catch (problem) {
      if (problem instanceof UploadSessionEnded) return res.status(401).end();
      if (problem instanceof InvalidPhoto) return photoLibrary(res, field(req, 'label').slice(0, 100), { photo: problem.message }, 422);
      next(problem);
    }
  });
});
adminRouter.get('/bild/:id/:width', (req, res, next) => {
  const { id, width } = req.params;
  if (!idPattern.test(id) || (width !== '640' && width !== '1440') || !read('SELECT 1 FROM photos WHERE id = ?', id)) {
    return res.status(404).end();
  }
  res.type('image/webp').sendFile(photoPath(id, width === '640' ? 640 : 1440), { cacheControl: false, lastModified: false, acceptRanges: false }, error => {
    if (error) next(error);
  });
});

const printSection = '/admin/druck';
const printable = () => (config.demo || config.finalOrigin) ? starts().filter(startIsPublic) : [];
const codeUrl = (id: string) => `${config.origin}${startUrl(id)}`;
const pngPath = (id: string) => `${printSection}/${id}.png`;
adminRouter.get('/druck', (_req, res) => {
  const points = printable();
  adminPage(res, 'QR-Schilder', heading('QR-Schilder', config.demo ? 'Demo-Schilder für den Funktionstest.' : 'Druckvorlagen für bestätigte Startpunkte.',
    points.length ? link(`${printSection}/a4`, 'Alle Schilder drucken', 'primary', arrow) : '') +
    (points.length ? `<ul class="directory print-list">${points.map(point => `<li>
    <div><strong>${h(point.name)}</strong><small>${h(codeUrl(point.id))}</small></div>
    <div>${link(`${printSection}/a4?id=${point.id}`, 'A4')}${link(pngPath(point.id), 'PNG')}</div></li>`).join('')}</ul>` :
    notice(config.demo || config.finalOrigin ? 'Für den Druck muss ein Startpunkt aktiv und bestätigt sein.' : 'Für Produktionsschilder muss die endgültige HTTPS-Adresse eingerichtet und bestätigt sein.')), printSection);
});
adminRouter.get('/druck/:id.png', async (req, res) => {
  const id = req.params.id;
  if (!printable().some(point => point.id === id)) return res.status(404).end();
  const png = await QRCode.toBuffer(codeUrl(id), { type: 'png', errorCorrectionLevel: 'M', margin: 4, scale: 12, color: { dark: '#000000', light: '#ffffff' } });
  res.type('png').set('Content-Disposition', `inline; filename="gym-nd-navi-${id}.png"`).send(png);
});
adminRouter.get('/druck/a4', (req, res) => {
  const id = req.query.id;
  const points = printable().filter(point => id === undefined || point.id === id);
  if (!points.length) return missing(res, printSection);
  res.send(page('A4-Druckvorlage', `<div class="print-toolbar"><a class="back-link" href="${printSection}">Zu den QR-Schildern</a>
    <button class="button primary" type="button" data-print>Drucken</button></div>
    ${points.map(point => `<article class="sign-sheet">
    <p class="sign-brand">Gym ND Navi</p>${config.demo ? '<p class="sign-demo">DEMO · Fiktiver Startpunkt</p>' : ''}
    <h1>${h(point.name)}</h1>${point.building || point.floor ? `<p>${h([point.building, point.floor].filter(Boolean).join(' · '))}</p>` : ''}
    <img class="qr-code" src="${pngPath(point.id)}" alt="QR-Code für ${h(point.name)}" width="370" height="370">
    <h2>Mit der Handykamera scannen</h2><p class="sign-url">${h(codeUrl(point.id))}</p></article>`).join('')}`,
  { print: true }));
});

adminRouter.use(form);
adminRouter.use((req, res, next) => {
  if (req.method === 'POST' && !csrfValid(req, session(res))) return res.status(403).send('Die Sitzung oder das Formular ist ungültig. Lade die Seite neu.');
  next();
});
adminRouter.post('/abmelden', (req, res) => {
  forget(req, res);
  res.redirect(303, '/admin/anmelden');
});
adminRouter.get('/', (_req, res) => {
  if (config.schoolMap) return res.redirect(303, '/admin/raumplan');
  const shortcuts = [
    ['/admin/startpunkte', 'Startpunkte', starts().filter(start => start.active).length, 'pin'],
    ['/admin/ziele', 'Ziele', destinations().filter(target => target.active).length, 'door'],
    ['/admin/fotos', 'Fotos', images().length, 'image'],
  ] as const;
  adminPage(res, 'Übersicht', heading('Pflegebereich', '', link('/admin/routen/neu', 'Route anlegen', 'primary', arrow)) +
    `<ul class="dashboard-links">${shortcuts.map(([url, name, count, symbol]) =>
      `<li><a href="${url}"><span class="row-icon">${icon(symbol)}</span><strong>${count}</strong><span>${name}</span>${arrow}</a></li>`).join('')}</ul>` + matrix(), '/admin');
});
adminRouter.use(placeRouter, routeRouter);
adminRouter.use((_req, res) => missing(res));

export function checkHealth(_req: Request, res: Response) {
  if (!read('SELECT 1')) return res.status(503).end();
  res.status(204).end();
}
