import { randomBytes } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { once } from 'node:events';
import mysql from 'mysql2/promise';
import nextEnv from '@next/env';

const root = fileURLToPath(new URL('..', import.meta.url));
nextEnv.loadEnvConfig(root, true);
const host = process.env.DB_HOST || '127.0.0.1';
if (!['127.0.0.1','localhost'].includes(host) || !process.env.DB_USER) {
  throw new Error('Set DB_HOST to loopback and DB_USER to a local MySQL user in .env.local. This preview never touches a remote database.');
}
const port = Number(process.env.MIRBAHCE_PREVIEW_PORT || 3010);
if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error('Choose a local preview port from 1024 to 65535.');
const origin = 'http://127.0.0.1:' + port;
const snapshot = process.argv.includes('--from-snapshot');
const dbName = snapshot ? 'mirbahce_preview_snapshot' : 'mirbahce_preview_commerce';
const folder = resolve(root, snapshot ? '.runtime/snapshot-preview' : '.runtime/commerce-preview');
await mkdir(folder, { recursive: true });
const secretFile = resolve(folder, 'secret');
let secret;
try {
  secret = await readFile(secretFile, 'utf8');
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
  secret = randomBytes(32).toString('hex');
  await writeFile(secretFile, secret, { mode: 0o600, flag: 'wx' });
}
const env = {
  ...process.env, DB_HOST: host, DB_NAME: dbName,
  APP_ORIGIN: origin, INDEXING_DISABLED: 'true', MIRBAHCE_COMMERCE_PREVIEW: '1',
  RATE_LIMIT_SECRET: secret, ORDER_TOKEN_SECRET: secret,
  MEDIA_DIR: resolve(folder, 'media'), SMTP_HOST: '', SMTP_FROM: '', MAIL_CRON_SECRET: '',
};
const connectionOptions = {
  host, port: Number(env.DB_PORT || 3306), user: env.DB_USER, password: env.DB_PASSWORD,
  ssl: env.DB_TLS === 'true' ? { rejectUnauthorized: true } : undefined,
};
const run = async (script, args = [], extras = {}) => {
  const child = spawn(process.execPath, [resolve(root, script), ...args], {
    cwd: root, env: { ...env, ...extras }, stdio: 'inherit',
  });
  const [code] = await once(child, 'exit');
  if (code !== 0) throw new Error(script + ' exited with code ' + code);
};
const cx = await mysql.createConnection(connectionOptions);
try {
  await cx.query('CREATE DATABASE IF NOT EXISTS ?? CHARACTER SET utf8mb4', [dbName]);
} catch (error) {
  if (!['ER_DBACCESS_DENIED_ERROR','ER_ACCESS_DENIED_ERROR','ER_SPECIFIC_ACCESS_DENIED_ERROR'].includes(error.code)) throw error;
  try {
    await cx.query('USE ??', [dbName]);
  } catch {
    throw new Error('Create an empty local database named ' + dbName + ' and grant your local MySQL user access to it, then run this command again.');
  }
} finally {
  await cx.end();
}
await run('scripts/init-db.mjs');
const db = await mysql.createConnection({ ...connectionOptions, database: dbName });
try {
  const [[products]] = await db.query('SELECT COUNT(*) AS total FROM products');
  const existing = Number(products.total) > 0;
  const repair = existing && process.argv.includes('--repair-checkout');
  if (snapshot && !existing) await run('scripts/demo-snapshot.mjs', ['restore', '--disposable']);
  else await run('scripts/seed-preview.mjs', ['--disposable', ...(existing ? ['--refresh-defaults'] : []), ...(repair ? ['--repair-checkout'] : [])]);
  const [[admins]] = await db.query('SELECT COUNT(*) AS total FROM admins');
  const adminEmail = 'preview@example.invalid';
  // This credential is generated only for the separate preview database.
  if (Number(admins.total) === 0) {
    const password = randomBytes(18).toString('base64url');
    await run('scripts/create-admin.mjs', [adminEmail], { MIRBAHCE_ADMIN_PASSWORD: password });
    await writeFile(resolve(folder, 'admin-login.txt'), adminEmail + '\n' + password + '\n', { mode: 0o600 });
  }
  try {
    const [email, password] = (await readFile(resolve(folder, 'admin-login.txt'), 'utf8')).trim().split('\n');
    console.log('Local preview admin: ' + origin + '/admin\n' + email + '\n' + password);
  } catch (error) { if (error.code !== 'ENOENT') throw error; }
} finally {
  await db.end();
}
console.log('Commerce demo: ' + origin + '/en/urun/tokyo-set-spg-t035');
console.log('Demo prices and stock only. Your regular database is unchanged; no live email is sent.');
await run('node_modules/next/dist/bin/next', ['dev', '--hostname', '127.0.0.1', '--port', String(port)]);
