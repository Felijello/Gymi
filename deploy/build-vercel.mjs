import { execFileSync } from 'node:child_process';
import { mkdtempSync, renameSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';

const scratch = mkdtempSync(resolve('.vercel-seed-'));
const env = { ...process.env, APP_MODE: 'demo', APP_READ_ONLY_DEMO: '0',
  APP_INSECURE_LOCAL: '0', APP_DATA_DIR: join(scratch, 'source'), XDG_CACHE_HOME: scratch };
try {
  const snapshot = join(scratch, 'snapshot');
  for (const args of [['dist/seed.js'], ['dist/backup.js', snapshot]]) {
    execFileSync(process.execPath, args, { stdio: 'inherit', env });
  }
  const exportDir = join(scratch, 'output');
  execFileSync(process.execPath, ['dist/vercel-export.js', exportDir], {
    stdio: 'inherit', env: { ...env, APP_READ_ONLY_DEMO: '1', APP_DATA_DIR: snapshot },
  });
  rmSync('vercel-output', { recursive: true, force: true });
  renameSync(exportDir, 'vercel-output');
} finally {
  rmSync(scratch, { recursive: true, force: true });
}
