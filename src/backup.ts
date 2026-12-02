import { copyFileSync, constants, mkdirSync, rmSync, realpathSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { config } from './config.js';
import { backupDatabase } from './db.js';
import { photoPath, widths } from './images.js';

const destination = process.argv[2];
if (!destination) throw new Error('Verwendung: npm run backup -- /pfad/zu/neuem-backup');
const requested = resolve(destination);
const target = join(realpathSync(dirname(requested)), requested.split('/').at(-1)!);
const data = realpathSync(config.dataDir);
if (target === data || target.startsWith(data + '/')) throw new Error('Backup außerhalb des Datenordners speichern.');
mkdirSync(target, { mode: 0o700 });
try {
  const snapshot = join(target, 'navi.sqlite');
  await backupDatabase(snapshot);
  const copy = new DatabaseSync(snapshot);
  try {
    copy.exec('PRAGMA journal_mode = DELETE; DELETE FROM sessions; DELETE FROM login_limits;');
    if (copy.prepare('PRAGMA quick_check').get()?.quick_check !== 'ok' || copy.prepare('PRAGMA foreign_key_check').get()) {
      throw new Error('Die Sicherung konnte nicht validiert werden.');
    }
    const photos = copy.prepare('SELECT id FROM photos').all() as { id: string }[];
    const folder = join(target, 'photos');
    mkdirSync(folder, { mode: 0o700 });
    for (const { id } of photos) for (const width of widths) {
      copyFileSync(photoPath(id, width), join(folder, `${id}-${width}.webp`), constants.COPYFILE_EXCL);
    }
  } finally { copy.close(); }
} catch (error) {
  rmSync(target, { recursive: true, force: true });
  throw error;
}
console.log('Sicherung geprüft und erstellt.');
