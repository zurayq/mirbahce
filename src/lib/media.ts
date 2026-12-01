import { mkdir, readFile, writeFile, rm } from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import sharp from 'sharp';
import { execute, rows, transaction, json } from './db';
import { HttpError } from './security';
import type { Media } from './model';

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
export async function deleteMedia(id: string) {
  await transaction(async (cx) => {
    await rows('SELECT id FROM site WHERE id=1 FOR UPDATE', [], cx);
    const pattern = '%' + '"/media/' + id + '"' + '%';
    for (const table of ['site', 'categories', 'products', 'campaigns']) {
      const [found] = await rows(
        'SELECT id FROM ' + table + ' WHERE data LIKE ? LIMIT 1',
        [pattern],
        cx,
      );
      if (found)
        throw new HttpError(
          409,
          'Bu görsel kullanımda. Önce ilgili içerikten kaldırın.',
        );
    }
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
