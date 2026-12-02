import { createHash, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import { config } from './config.js';
import { read, transaction, write } from './db.js';

const hash = (value: string) => createHash('sha256').update(value).digest('hex');
const random = () => randomBytes(32).toString('hex');
const lifetime = 8 * 60 * 60;

export interface Session {
  username: string;
  csrf: string;
  token_hash: string;
}

export const usernamePattern = /^[a-z0-9][a-z0-9._-]{2,63}$/;
export function field(req: Request, name: string) {
  const value: unknown = req.body?.[name];
  return typeof value === 'string' ? value : '';
}

export function sameOrigin(req: Request, res: Response, next: NextFunction) {
  if (req.method === 'POST' && req.get('origin') !== config.formOrigin) {
    res.status(403).send('Die Anfrage wurde abgelehnt. Öffne das Formular erneut.');
    return;
  }
  next();
}

export async function passwordHash(password: string, salt = random()) {
  const key = await new Promise<Buffer>((resolve, reject) => {
    scrypt(password, salt, 64, { N: 32768, r: 8, p: 1, maxmem: 64 * 1024 * 1024 },
      (error, result) => error ? reject(error) : resolve(result));
  });
  return `${salt}:${key.toString('hex')}`;
}
const dummy = `${random()}:${'0'.repeat(128)}`;

export function sessionFor(req: Request) {
  const cookie = (req.get('cookie') ?? '').split(';').map(part => part.trim())
    .find(part => part.startsWith(`${config.cookie}=`))?.slice(config.cookie.length + 1);
  if (!cookie || !/^[a-f0-9]{64}$/.test(cookie)) return;
  return read<Session>(`SELECT sessions.username, csrf, token_hash FROM sessions JOIN admins USING(username)
    WHERE token_hash = ? AND expires > ? AND admins.enabled = 1`, hash(cookie), Date.now());
}

export function csrfValid(req: Request, session: Session) {
  const value = field(req, 'csrf');
  return /^[a-f0-9]{64}$/.test(value) && timingSafeEqual(Buffer.from(value), Buffer.from(session.csrf));
}

export function forget(req: Request, res: Response) {
  const session = sessionFor(req);
  if (session) write('DELETE FROM sessions WHERE token_hash = ?', session.token_hash);
  res.clearCookie(config.cookie, { secure: !config.insecureLocal, httpOnly: true, sameSite: 'strict', path: '/' });
}

let inFlight = 0;
export async function login(req: Request, res: Response): Promise<'ok' | 'failed' | 'limited'> {
  if (inFlight >= 2) return 'limited';
  const user = field(req, 'username').trim().toLowerCase();
  const pass = field(req, 'password');
  const bucket = usernamePattern.test(user) ? hash(user) : 'invalid';
  const now = Date.now();
  const allowed = transaction(() => {
    write('DELETE FROM login_limits WHERE expires <= ?', now);
    const count = (key: string) => read<{ attempts: number }>('SELECT attempts FROM login_limits WHERE bucket = ?', key)?.attempts ?? 0;
    if (count('global') >= 35 || count(bucket) >= 8) return false;
    for (const key of ['global', bucket]) {
      write(`INSERT INTO login_limits VALUES (?, 1, ?) ON CONFLICT(bucket) DO UPDATE SET attempts = attempts + 1`,
        key, now + 15 * 60 * 1000);
    }
    return true;
  });
  if (!allowed) return 'limited';
  const account = usernamePattern.test(user) ?
    read<{ password_hash: string }>('SELECT password_hash FROM admins WHERE username = ? AND enabled = 1', user) : undefined;
  const stored = account?.password_hash ?? dummy;
  const candidate = pass.length <= 256 ? pass : '';
  inFlight++;
  try {
    const actual = await passwordHash(candidate, stored.split(':')[0]);
    if (!timingSafeEqual(Buffer.from(stored), Buffer.from(actual)) || !account || !candidate) return 'failed';
    const token = random();
    const created = transaction(() => {
      // Recheck after the asynchronous password derivation, in case the account was revoked.
      if (!read('SELECT 1 FROM admins WHERE username = ? AND enabled = 1 AND password_hash = ?', user, stored)) return false;
      const previous = sessionFor(req);
      if (previous) write('DELETE FROM sessions WHERE token_hash = ?', previous.token_hash);
      write('DELETE FROM sessions WHERE expires <= ?', now);
      write('DELETE FROM login_limits WHERE bucket = ?', bucket);
      write('INSERT INTO sessions VALUES (?, ?, ?, ?)', hash(token), user, random(), now + lifetime * 1000);
      return true;
    });
    if (!created) return 'failed';
    res.cookie(config.cookie, token, { secure: !config.insecureLocal, httpOnly: true, sameSite: 'strict', path: '/', maxAge: lifetime * 1000 });
    return 'ok';
  } finally {
    inFlight--;
  }
}
