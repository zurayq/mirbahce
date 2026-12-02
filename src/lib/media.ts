import { mkdir, readFile, writeFile, rm } from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import sharp from 'sharp';
import { execute, rows, transaction, json } from './db';
import { HttpError } from './security';
import type { Media } from './model';
import type { PoolConnection } from 'mysql2/promise';

// Store image variants separately from the release directory, as in Nero Home.
const root = () => path.resolve(process.env.MEDIA_DIR || '.runtime/media');
export async function upload(
  bytes: Buffer,
  filename: string,
  alt: string,
): Promise<Media> {
  const id = randomUUID();
  const folder = path.join(root(), id);
  const image = sharp(bytes, {
    limitInputPixels: 20_000_000,
    failOn: 'warning',
  });
  const info = await image.metadata().catch(() => {
    throw new HttpError(
      400,
      'Geçerli bir JPEG, PNG, WebP veya AVIF görseli yükleyin.',
    );
  });
  if (
    !info.format ||
    !['jpeg', 'png', 'webp', 'heif'].includes(info.format) ||
    !info.width ||
    !info.height ||
    (info.pages || 1) > 1
  )
    throw new HttpError(
      400,
      'Yalnızca tek kareli JPEG, PNG, WebP ve AVIF görselleri desteklenir.',
    );
  const intrinsic =
    info.orientation && info.orientation >= 5 ? info.height : info.width;
  const widths = [
    ...new Set([
      Math.min(intrinsic, 480),
      Math.min(intrinsic, 960),
      Math.min(intrinsic, 1800),
    ]),
  ];
  try {
    await mkdir(folder, { recursive: true, mode: 0o750 });
    for (const width of widths) {
      const optimized = await image
        .clone()
        .rotate()
        .resize({ width, withoutEnlargement: true })
        .webp({ quality: 84 })
        .toBuffer();
      await writeFile(path.join(folder, width + '.webp'), optimized, {
        flag: 'wx',
        mode: 0o640,
      });
    }
    await execute(
      'INSERT INTO media (id,filename,alt,widths) VALUES (?,?,?,?)',
      [id, filename, alt, JSON.stringify(widths)],
    );
  } catch (error) {
    await rm(folder, { recursive: true, force: true });
    throw error;
  }
  return { id, filename, alt, widths, createdAt: new Date().toISOString() };
}
const referenceTables = [
  ['site', 'id', 'Yayındaki site', '/admin/site'],
  ['site_drafts', 'admin_id', 'Site taslağı', '/admin/site'],
  ['site_versions', 'id', 'Yayın geçmişi', '/admin/surumler'],
  ['categories', 'id', 'Kategori', '/admin/kategoriler'],
  ['products', 'id', 'Ürün', '/admin/urunler'],
  ['campaigns', 'id', 'Kampanya', '/admin/kampanyalar'],
] as const;

export type MediaUse = { label: string; href: string; count: number };

async function mediaUsage(id?: string, cx?: PoolConnection) {
  const result: Record<string, MediaUse[]> = {};
  for (const [table, key, label, href] of referenceTables) {
    const query = id
      ? `SELECT ${key} AS id,data FROM ${table} WHERE data LIKE ? LIMIT 1`
      : `SELECT ${key} AS id,data FROM ${table} WHERE data LIKE ?`;
    const records = await rows<{ id: string; data: unknown }>(query, ['%"/media/' + (id ? id + '"' : '') + '%'], cx);
    for (const record of records) {
      const source = typeof record.data === 'string' ? record.data : JSON.stringify(record.data);
      const ids = new Set([...source.matchAll(/"\/media\/([0-9a-f-]{36})"/gi)].map(match => match[1]));
      for (const reference of ids) {
        const uses = result[reference] ??= [];
        const destination = table === 'categories' || table === 'products' || table === 'campaigns' ? href + '/' + record.id : href;
        const existing = uses.find(item => item.label === label && item.href === destination);
        if (existing) existing.count++;
        else uses.push({ label, href: destination, count: 1 });
      }
    }
  }
  return result;
}

export const allMediaUsage = () => mediaUsage();

export async function deleteMedia(id: string) {
  await transaction(async (cx) => {
    await rows('SELECT id FROM site WHERE id=1 FOR UPDATE', [], cx);
    if ((await mediaUsage(id, cx))[id]?.length)
      throw new HttpError(409, 'Bu görsel içerikte, taslakta veya yayın geçmişinde kullanımda.');
    const result = await execute('DELETE FROM media WHERE id=?', [id], cx);
    if (!result.affectedRows) throw new HttpError(404, 'Görsel bulunamadı.');
  });
  await rm(path.join(root(), id), { recursive: true, force: true }).catch(
    () => undefined,
  );
}
export async function getMedia(id: string, width: number) {
  const [record] = await rows<{ widths: unknown }>(
    'SELECT widths FROM media WHERE id=?',
    [id],
  );
  if (!record) return;
  const widths = json<number[]>(record.widths);
  const selected = widths.find((item) => item >= width) || widths.at(-1);
  if (!selected) return;
  return readFile(path.join(root(), id, selected + '.webp')).catch(
    () => undefined,
  );
}
