import { id } from '@/lib/model';
import { getMedia } from '@/lib/media';
export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const input = id.safeParse((await params).id);
  if (!input.success) return new Response(null, { status: 404 });
  const width = Number(new URL(request.url).searchParams.get('w')) || 1800;
  const image = await getMedia(input.data, width);
  if (!image) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(image), {
    headers: {
      'Content-Type': 'image/webp',
      'Cache-Control': 'public, max-age=86400, stale-while-revalidate=86400',
    },
  });
}
