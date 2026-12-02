import { z } from 'zod';
import { upload, deleteMedia } from '@/lib/media';
import {
  bodyBytes,
  bodyJson,
  errorResponse,
  HttpError,
  requireAdmin,
} from '@/lib/security';
import { execute } from '@/lib/db';
import { id, mediaSchema, text } from '@/lib/model';
import { adminActivity } from '@/lib/admin-activity';

export async function POST(request: Request) {
  try {
    const admin = await requireAdmin(request);
    const url = new URL(request.url);
    const filename = text(255)
      .min(1)
      .parse(url.searchParams.get('filename') || 'gorsel');
    const alt = text(250).parse(url.searchParams.get('alt') || '');
    if (
      !/^image\/(jpeg|png|webp|avif)$/.test(
        request.headers.get('content-type') || '',
      )
    )
      throw new HttpError(415, 'JPEG, PNG, WebP veya AVIF seçin.');
    const result = await upload(
      await bodyBytes(request, 8 * 1024 * 1024),
      filename,
      alt,
    );
    await adminActivity(admin.id, 'media-upload', result.id);
    return Response.json(result, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}
export async function PATCH(request: Request) {
  try {
    const admin = await requireAdmin(request);
    const value = mediaSchema.parse(await bodyJson(request, 4000));
    const result = await execute('UPDATE media SET alt=? WHERE id=?', [
      value.alt,
      value.id,
    ]);
    if (!result.affectedRows) throw new HttpError(404, 'Görsel bulunamadı.');
    await adminActivity(admin.id, 'media-edit', value.id);
    return Response.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}
export async function DELETE(request: Request) {
  try {
    const admin = await requireAdmin(request);
    const value = z.object({ id }).parse(await bodyJson(request, 4000));
    await deleteMedia(value.id);
    await adminActivity(admin.id, 'media-delete', value.id);
    return Response.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}
