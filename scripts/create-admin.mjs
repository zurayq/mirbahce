import { randomBytes, randomUUID, scryptSync } from 'node:crypto';
import mysql from 'mysql2/promise';
import nextEnv from '@next/env';
nextEnv.loadEnvConfig(process.cwd(), true);
const email = process.argv[2]?.trim().toLowerCase();
const password = process.env.MIRBAHCE_ADMIN_PASSWORD;
if (
  !email ||
  !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
  !password ||
  password.length < 14 ||
  password.length > 128
) {
  console.error(
    'Usage: set MIRBAHCE_ADMIN_PASSWORD (14–128 characters), then npm run db:admin -- you@example.com',
  );
  process.exit(1);
}
const salt = randomBytes(16).toString('hex');
const hash = salt + ':' + scryptSync(password, salt, 64).toString('hex');
const connection = await mysql.createConnection({
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  ssl: process.env.DB_TLS === 'true' ? { rejectUnauthorized: true } : undefined,
});
try {
  await connection.beginTransaction();
  await connection.execute(
    'INSERT INTO admins (id,email,password_hash) VALUES (?,?,?) ON DUPLICATE KEY UPDATE password_hash=?',
    [randomUUID(), email, hash, hash],
  );
  await connection.execute(
    'DELETE s FROM sessions s JOIN admins a ON a.id=s.admin_id WHERE a.email=?',
    [email],
  );
  await connection.commit();
  console.log('Administrator credentials saved. Existing sessions revoked.');
} catch (error) {
  await connection.rollback();
  throw error;
} finally {
  await connection.end();
}
