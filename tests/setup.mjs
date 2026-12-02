import { randomBytes } from 'node:crypto';
import { execFileSync, spawn } from 'node:child_process';
import { createServer } from 'node:https';
import { request } from 'node:http';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export default async function setup() {
  const temp = mkdtempSync(join(tmpdir(), 'gym-navi-e2e-'));
  const password = randomBytes(24).toString('hex');
  const env = {
    ...process.env, APP_MODE: 'demo', APP_DATA_DIR: join(temp, 'db'), APP_BIND: '127.0.0.1',
    APP_ORIGIN: 'https://localhost:39314', APP_INSECURE_LOCAL: '0', APP_FINAL_ORIGIN: '0',
    PORT: '39315', XDG_CACHE_HOME: temp,
  };
  Object.assign(process.env, { NAVI_TEST_DIR: env.APP_DATA_DIR, NAVI_TEST_PASS: password });
  const node = (...args) => execFileSync(process.execPath, ['--disable-warning=ExperimentalWarning', ...args], { env, stdio: 'pipe' });
  const apps = [];
  const launch = async appEnv => {
    const app = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', 'dist/server.js'],
      { env: appEnv, stdio: ['ignore', 'pipe', 'inherit'] });
    apps.push(app);
    await new Promise((resolve, reject) => {
      app.once('error', reject);
      app.once('exit', code => reject(new Error(`Fixture server exited: ${code}`)));
      app.stdout.once('data', resolve);
    });
  };
  let proxy;
  const cleanup = async () => {
    if (proxy?.listening) await new Promise(resolve => proxy.close(resolve));
    await Promise.all(apps.filter(app => app.exitCode === null && app.signalCode === null).map(app => new Promise(resolve => {
      app.once('exit', resolve);
      app.kill('SIGTERM');
    })));
    rmSync(temp, { recursive: true, force: true });
  };
  try {
    node('dist/seed.js');
    execFileSync(process.execPath, ['--disable-warning=ExperimentalWarning', '--input-type=module', '-e',
      "import {passwordHash} from './dist/auth.js'; import {write} from './dist/db.js'; const chunks=[]; for await (const chunk of process.stdin) chunks.push(chunk); write('INSERT INTO admins VALUES (?, ?, 1)', 'test.pflege', await passwordHash(Buffer.concat(chunks).toString()));"],
    { env, input: password, stdio: 'pipe' });
    execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '1',
      '-subj', '/CN=localhost', '-addext', 'subjectAltName=DNS:localhost',
      '-keyout', join(temp, 'key.pem'), '-out', join(temp, 'cert.pem')], { stdio: 'pipe' });
    await launch(env);
    await launch({ ...env, APP_MODE: 'school', APP_SCHOOL_MAP: '1', APP_DATA_DIR: join(temp, 'school'),
      APP_ORIGIN: 'https://localhost:39316', APP_INSECURE_LOCAL: '1', PORT: '39316' });
    proxy = createServer({ key: readFileSync(join(temp, 'key.pem')), cert: readFileSync(join(temp, 'cert.pem')) }, (req, res) => {
      const upstream = request({ hostname: '127.0.0.1', port: 39315, path: req.url, method: req.method, headers: req.headers }, response => {
        res.writeHead(response.statusCode, response.headers);
        response.pipe(res);
      });
      upstream.on('error', () => res.destroy());
      req.pipe(upstream);
    });
    await new Promise((resolve, reject) => proxy.once('error', reject).listen(39314, resolve));
    return cleanup;
  } catch (error) {
    await cleanup();
    throw error;
  }
}
