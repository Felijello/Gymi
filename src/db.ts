import { mkdirSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { backup, DatabaseSync, type SQLInputValue } from 'node:sqlite';
import { config } from './config.js';

process.umask(0o077);
if (!config.readOnlyDemo) mkdirSync(config.dataDir, { recursive: true, mode: 0o700 });
const db = new DatabaseSync(join(config.dataDir, 'navi.sqlite'), { readOnly: config.readOnlyDemo });
if (!config.readOnlyDemo) {
  db.exec('PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000; PRAGMA journal_mode = WAL; PRAGMA synchronous = FULL;');
}

export const backupDatabase = (destination: string) => backup(db, destination);

export function read<T>(sql: string, ...args: SQLInputValue[]): T | undefined {
  return db.prepare(sql).get(...args) as T | undefined;
}

export function all<T>(sql: string, ...args: SQLInputValue[]): T[] {
  return db.prepare(sql).all(...args) as T[];
}

export function write(sql: string, ...args: SQLInputValue[]): number {
  return Number(db.prepare(sql).run(...args).changes);
}

export function transaction<T>(change: () => T): T {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = change();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

const migrations = readdirSync('migrations').filter(name => /^\d{3}\.sql$/.test(name)).sort();
if (!config.readOnlyDemo) transaction(() => {
  let version = read<{ user_version: number }>('PRAGMA user_version')?.user_version ?? 0;
  if (version > migrations.length) throw new Error('Die Datenbank benötigt einen neueren Build.');
  for (const migration of migrations.slice(version)) {
    if (Number(migration.slice(0, 3)) !== version + 1) throw new Error('Ungültige Migrationsreihenfolge.');
    db.exec(readFileSync(join('migrations', migration), 'utf8'));
    version++;
    db.exec(`PRAGMA user_version = ${version}`);
  }
  write('INSERT OR IGNORE INTO settings VALUES (?, ?)', 'mode', config.mode);
  checkMode();
});
if (config.readOnlyDemo) checkMode();

function checkMode() {
  if (read<{ value: string }>('SELECT value FROM settings WHERE key = ?', 'mode')?.value !== config.mode) {
    throw new Error('Der Modus dieser Datenbank darf sich nicht ändern.');
  }
}

export interface Start {
  id: string;
  name: string;
  building: string;
  floor: string;
  active: number;
  approved: number;
  revision: number;
}
export interface Destination {
  id: string;
  name: string;
  room: string;
  floor: string;
  keywords: string;
  landmark: string;
  at_start: string | null;
  active: number;
  revision: number;
}
export interface Photo {
  id: string;
  label: string;
}
export interface Step {
  photo_id: string | null;
  alt: string;
  instruction: string;
}
export interface Route {
  id: string;
  start_id: string;
  target_id: string;
  revision: number;
  published_version: number | null;
  step_free: number;
}
export const starts = () => all<Start>('SELECT * FROM start_points ORDER BY rowid');
export const destinations = () => all<Destination>('SELECT * FROM destinations ORDER BY name COLLATE NOCASE');
export const images = () => all<Photo>('SELECT id, label FROM photos ORDER BY created_at DESC, label');
export const startById = (id: string) => read<Start>('SELECT * FROM start_points WHERE id = ?', id);
export const destinationById = (id: string) => read<Destination>('SELECT * FROM destinations WHERE id = ?', id);
export const routeById = (id: string) => read<Route>('SELECT * FROM routes WHERE id = ?', id);
export const routeByPair = (start: string, target: string) =>
  read<Route>('SELECT * FROM routes WHERE start_id = ? AND target_id = ?', start, target);
export const steps = (route: string, stage: 'draft' | 'live') =>
  all<Step>('SELECT photo_id, alt, instruction FROM steps WHERE route_id = ? AND stage = ? ORDER BY position', route, stage);

export function replaceDraft(route: string, values: Step[]) {
  write("DELETE FROM steps WHERE route_id = ? AND stage = 'draft'", route);
  values.forEach((step, index) => {
    write("INSERT INTO steps VALUES (?, 'draft', ?, ?, ?, ?)",
      route, index + 1, step.photo_id, step.alt, step.instruction);
  });
}

export function withdraw(route: string) {
  write("DELETE FROM steps WHERE route_id = ? AND stage = 'live'", route);
  write('UPDATE routes SET published_version = NULL, published_at = NULL, published_by = NULL, step_free = 0, revision = revision + 1 WHERE id = ?', route);
}

export function publish(route: Route, free: boolean, user: string) {
  write("DELETE FROM steps WHERE route_id = ? AND stage = 'live'", route.id);
  write("INSERT INTO steps SELECT route_id, 'live', position, photo_id, alt, instruction FROM steps WHERE route_id = ? AND stage = 'draft'", route.id);
  write('UPDATE routes SET published_version = revision, published_at = ?, published_by = ?, step_free = ?, revision = revision + 1 WHERE id = ?',
    Date.now(), user, Number(free), route.id);
}

export function isPublicPhoto(id: string) {
  return Boolean(read(`SELECT 1 FROM steps
    JOIN routes ON routes.id = steps.route_id
    JOIN start_points ON start_points.id = routes.start_id
    JOIN destinations ON destinations.id = routes.target_id
    WHERE steps.photo_id = ? AND steps.stage = 'live' AND routes.published_version IS NOT NULL
      AND start_points.active = 1 AND start_points.approved = 1 AND destinations.active = 1
      AND destinations.at_start IS NOT start_points.id LIMIT 1`, id));
}
