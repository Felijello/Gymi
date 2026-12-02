import { resolve } from 'node:path';

const canonical = new URL(process.env.APP_ORIGIN ?? 'https://localhost:3000');
if (canonical.protocol !== 'https:' || canonical.username || canonical.password ||
    canonical.pathname !== '/' || canonical.search || canonical.hash || canonical.origin.length > 200) {
  throw new Error('APP_ORIGIN muss eine reine HTTPS-Adresse sein.');
}

const mode = process.env.APP_MODE ?? 'school';
if (mode !== 'demo' && mode !== 'school') {
  throw new Error('APP_MODE muss school oder demo sein.');
}
const readOnlyDemo = process.env.APP_READ_ONLY_DEMO === '1';
if (readOnlyDemo && mode !== 'demo') throw new Error('Das schreibgeschützte Hosting benötigt eine Demo.');
const bind = process.env.APP_BIND ?? '127.0.0.1';
const insecureLocal = process.env.APP_INSECURE_LOCAL === '1';
const local = new URL(`http://${canonical.host}`);
if (insecureLocal && (bind !== '127.0.0.1' || !['localhost', '127.0.0.1'].includes(canonical.hostname))) {
  throw new Error('HTTP für Entwicklung ist nur auf Loopback erlaubt.');
}
const port = Number(process.env.PORT ?? 3000);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Ungültiger PORT.');

export const config = {
  origin: canonical.origin,
  formOrigin: insecureLocal ? local.origin : canonical.origin,
  finalOrigin: process.env.APP_FINAL_ORIGIN === '1' &&
    !['localhost', '127.0.0.1', '[::1]'].includes(canonical.hostname),
  demo: mode === 'demo',
  readOnlyDemo,
  schoolMap: mode === 'school' && process.env.APP_SCHOOL_MAP === '1',
  mode,
  bind,
  port,
  insecureLocal,
  dataDir: resolve(process.env.APP_DATA_DIR ?? `data/${mode}`),
  cookie: insecureLocal ? 'gym_local_session' : '__Host-gym_session',
};
