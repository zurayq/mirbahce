import {
  createHash,
  createHmac,
  randomBytes,
  scrypt,
  timingSafeEqual,
} from 'node:crypto';
import { promisify } from 'node:util';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { ZodError } from 'zod';
import { execute, rows, transaction } from './db';

export class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message);
  }
}
export const appOrigin = () =>
  new URL(process.env.APP_ORIGIN || 'http://localhost:3000').origin;
export const sessionCookie = () =>
  appOrigin().startsWith('https:') ? '__Host-mirbahce' : 'mirbahce';
const digest = (value: string) =>
  createHash('sha256').update(value).digest('hex');
const derive = promisify(scrypt);
export async function hashPassword(password: string) {
  const salt = randomBytes(16).toString('hex');
  const key = (await derive(password, salt, 64)) as Buffer;
  return `${salt}:${key.toString('hex')}`;
}
export async function verifyPassword(password: string, hash: string) {
  const [salt, value] = hash.split(':');
  if (!salt || !/^[\da-f]{128}$/.test(value || '')) return false;
  return timingSafeEqual(
    (await derive(password, salt, 64)) as Buffer,
    Buffer.from(value, 'hex'),
  );
}
export function checkOrigin(request: Request) {
  if (request.headers.get('origin') !== appOrigin())
    throw new HttpError(403, 'İstek kaynağı doğrulanamadı.');
}
export async function session() {
  const token = (await cookies()).get(sessionCookie())?.value;
  if (!token || !/^[\da-f]{64}$/.test(token)) return;
  const [admin] = await rows<{ id: string; email: string }>(
    'SELECT a.id,a.email FROM sessions s JOIN admins a ON a.id=s.admin_id WHERE s.token=? AND s.expires_at>UTC_TIMESTAMP(3)',
    [digest(token)],
  );
  return admin;
}
export async function requireAdmin(request: Request) {
  checkOrigin(request);
  const admin = await session();
  if (!admin)
    throw new HttpError(401, 'Oturumunuz sona erdi. Tekrar giriş yapın.');
  return admin;
}
export async function adminPage() {
  const admin = await session();
  if (!admin) redirect('/admin/giris');
  return admin;
}
export async function newSession(adminId: string) {
  const token = randomBytes(32).toString('hex');
  await execute('DELETE FROM sessions WHERE expires_at<=UTC_TIMESTAMP(3)');
  await execute(
    'INSERT INTO sessions (token,admin_id,expires_at) VALUES (?,?,DATE_ADD(UTC_TIMESTAMP(3), INTERVAL 12 HOUR))',
    [digest(token), adminId],
  );
  (await cookies()).set(sessionCookie(), token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: appOrigin().startsWith('https:'),
    path: '/',
    maxAge: 43200,
  });
}
export async function logout() {
  const jar = await cookies();
  const token = jar.get(sessionCookie())?.value;
  if (token)
    await execute('DELETE FROM sessions WHERE token=?', [digest(token)]);
  jar.delete(sessionCookie());
}
export async function limit(
  request: Request,
  purpose: string,
  max: number,
  seconds: number,
  key?: string,
) {
  const configuredHeader = process.env.TRUSTED_IP_HEADER;
  const address = configuredHeader
    ? request.headers.get(configuredHeader)?.split(',')[0].trim().slice(0, 100)
    : null;
  const secret = process.env.RATE_LIMIT_SECRET;
  if (!secret || secret.length < 32)
    throw new Error('RATE_LIMIT_SECRET must be at least 32 characters');
  const bucket = createHmac('sha256', secret)
    .update(`${purpose}|${key || address || 'shared'}`)
    .digest('hex');
  const now = Math.floor(Date.now() / 1000);
  const start = Math.floor(now / seconds) * seconds;
  const count = await transaction(async (cx) => {
    await execute(
      'INSERT INTO rate_limits (bucket,window_start,hits) VALUES (?,?,1) ON DUPLICATE KEY UPDATE hits=hits+1',
      [bucket, start],
      cx,
    );
    const [result] = await rows<{ hits: number }>(
      'SELECT hits FROM rate_limits WHERE bucket=? AND window_start=?',
      [bucket, start],
      cx,
    );
    return result.hits;
  });
  if (count > max)
    throw new HttpError(
      429,
      'Çok fazla istek gönderildi. Daha sonra tekrar deneyin.',
    );
  if (count === 1)
    await execute('DELETE FROM rate_limits WHERE window_start<? LIMIT 250', [
      now - 86400,
    ]);
}
export async function bodyBytes(request: Request, max: number) {
  if (!request.body || Number(request.headers.get('content-length')) > max)
    throw new HttpError(413, 'İstek çok büyük veya boş.');
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > max) {
      await reader.cancel();
      throw new HttpError(413, 'İstek çok büyük.');
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks);
}
export async function bodyJson(
  request: Request,
  max = 500_000,
): Promise<unknown> {
  if (!request.headers.get('content-type')?.startsWith('application/json'))
    throw new HttpError(415, 'JSON bekleniyor.');
  const bytes = await bodyBytes(request, max);
  try {
    return JSON.parse(bytes.toString('utf8'));
  } catch {
    throw new HttpError(400, 'Geçersiz istek.');
  }
}
export function errorResponse(error: unknown) {
  if (error instanceof HttpError)
    return Response.json({ error: error.message }, { status: error.status });
  if (error instanceof ZodError) {
    const issue = error.issues[0];
    return Response.json(
      {
        error:
          [issue?.path.join('.'), issue?.message].filter(Boolean).join(' · ') ||
          'Alanları kontrol edin.',
      },
      { status: 400 },
    );
  }
  const code = (error as { code?: string })?.code;
  if (code === 'ER_DUP_ENTRY' || code === 'ER_NO_REFERENCED_ROW_2')
    return Response.json(
      { error: 'Bu kayıt zaten var veya seçilen bağlantı geçersiz.' },
      { status: 409 },
    );
  console.error(
    'Mirbahçe server error',
    code || (error instanceof Error ? error.name : 'unknown'),
  );
  return Response.json(
    { error: 'İşlem tamamlanamadı. Tekrar deneyin.' },
    { status: 500 },
  );
}
