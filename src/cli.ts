import { createInterface } from 'node:readline';
import { Writable } from 'node:stream';
import { passwordHash, usernamePattern } from './auth.js';
import { all, transaction, write } from './db.js';

const [command, username] = process.argv.slice(2);
if (command === 'list') {
  for (const admin of all<{ username: string; enabled: number }>('SELECT username, enabled FROM admins ORDER BY username')) {
    console.log(`${admin.username}\t${admin.enabled ? 'aktiv' : 'gesperrt'}`);
  }
} else if (username && usernamePattern.test(username) && (command === 'set' || command === 'revoke')) {
  if (command === 'revoke') {
    transaction(() => {
      if (!write('UPDATE admins SET enabled = 0 WHERE username = ?', username)) throw new Error('Das Konto gibt es nicht.');
      write('DELETE FROM sessions WHERE username = ?', username);
    });
    console.log('Konto gesperrt.');
  } else {
    const input = process.stdin;
    if (!input.isTTY) throw new Error('Passwort bitte interaktiv im Terminal eingeben.');
    const mute = new Writable({ write(_chunk, _encoding, done) { done(); } });
    const readline = createInterface({ input, output: mute, terminal: true });
    const password = await new Promise<string>(resolve => {
      process.stderr.write('Neues Passwort (mindestens 14 Zeichen): ');
      readline.once('SIGINT', () => { readline.close(); process.exit(130); });
      readline.question('', answer => { resolve(answer); readline.close(); });
    });
    process.stderr.write('\n');
    if (password.length < 14 || password.length > 256) throw new Error('Passwort muss 14–256 Zeichen haben.');
    const secret = await passwordHash(password);
    transaction(() => {
      write(`INSERT INTO admins VALUES (?, ?, 1)
        ON CONFLICT(username) DO UPDATE SET password_hash = excluded.password_hash, enabled = 1`, username, secret);
      write('DELETE FROM sessions WHERE username = ?', username);
    });
    console.log('Konto eingerichtet. Bestehende Sitzungen wurden beendet.');
  }
} else {
  console.error('Verwendung: npm run admin -- list | set BENUTZER | revoke BENUTZER');
  process.exitCode = 1;
}
