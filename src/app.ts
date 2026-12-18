import { resolve } from 'node:path';
import express, { type Request, type Response, type NextFunction } from 'express';
import { config } from './config.js';
import { adminRouter, checkHealth } from './admin.js';
import { publicRouter } from './public.js';
import { schoolRouter } from './school-map.js';
import { heading, link, page } from './views.js';

const app = express();
app.disable('x-powered-by');
app.disable('etag');
app.use((_req, res, next) => {
  res.set({
    'Cache-Control': 'private, no-store',
    'Content-Security-Policy': "default-src 'none'; script-src 'self' 'sha256-pS0GXEk1u7oW7Lv7nPqel+B+W3NbGDWGFFD+QRgcH/Q=' https://eu-assets.i.posthog.com; connect-src 'self' https://eu.i.posthog.com https://eu-assets.i.posthog.com; style-src 'self'; img-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
    'Referrer-Policy': 'same-origin',
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=(), payment=()',
    'Cross-Origin-Resource-Policy': 'same-origin',
    'X-Robots-Tag': 'noindex, nofollow',
  });
  next();
});
app.use((req, res, next) => {
  if (req.originalUrl.length > 2048) return res.status(414).end();
  const methods = config.readOnlyDemo ? ['GET', 'HEAD'] : ['GET', 'HEAD', 'POST'];
  if (!methods.includes(req.method)) return res.set('Allow', methods.join(', ')).status(405).end();
  next();
});
app.use('/assets', express.static(resolve('public'), { index: false, redirect: false, dotfiles: 'deny', maxAge: 0 }));
if (!config.readOnlyDemo) {
  if (config.insecureLocal) app.get('/_gesund', checkHealth);
  app.use('/admin', adminRouter);
}
if (config.schoolMap) app.use(schoolRouter);
app.get('/impressum', (_req, res) => res.send(page('Impressum', `
  <article class="legal-page">
    ${heading('Impressum')}
    <section><h2>Projekt der 7D</h2>
    <p>Gym ND Navi ist ein Schulprojekt der 7D im Fach Informatik und Projektmanagement am Gymnasium Neusiedl am See.</p>
    <p>Der Raumplan hilft Besucherinnen und Besuchern, sich im Schulgebäude zu orientieren. Vor Ort gelten die Beschilderung und die Hinweise der Schule.</p></section>
    <section><h2>Schule und Kontakt</h2>
    <p>Bundesgymnasium und Bundesrealgymnasium Neusiedl am See<br>Bundesschulstraße 3<br>7100 Neusiedl am See, Österreich</p>
    <p><a href="mailto:office@gymnasium-neusiedl.at">office@gymnasium-neusiedl.at</a><br>
    <a href="https://www.gymnasium-neusiedl.at/impressum/">Impressum der Schulwebsite</a></p></section>
  </article>`)));
app.use(publicRouter);
app.use((_req, res) => res.status(404).send(page('Seite nicht gefunden',
  heading('Dieser Link ist nicht verfügbar', 'Wählen Sie Ihren Startpunkt aus der Liste.') + link('/', 'Zu den Startpunkten', 'primary'))));

app.use((error: { status?: number; code?: string; name?: string }, req: Request, res: Response, next: NextFunction) => {
  if (res.headersSent) return next(error);
  const status = error.status && [400, 403, 404, 413, 415].includes(error.status) ? error.status : 500;
  if (status === 500) console.error({ kind: 'request_error', method: req.method, name: error.name, code: error.code });
  if (req.path.startsWith('/bild/') || req.path.startsWith('/admin/bild/')) return res.status(status).end();
  const title = status === 413 ? 'Die Anfrage ist zu groß' : 'Die Seite konnte nicht geladen werden';
  res.status(status).send(page(title, heading(title, 'Versuchen Sie es noch einmal oder öffnen Sie die Startseite.') + link('/', 'Zur Startseite', 'primary')));
});

export default app;
