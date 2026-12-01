import { googleFeed } from '@/lib/google-feed';
import { execute } from '@/lib/db';
export const dynamic = 'force-dynamic';
export async function GET() {
  const result = await googleFeed();
  if (!result.ready)
    return new Response('Feed unavailable', {
      status: 404,
      headers: { 'x-robots-tag': 'noindex' },
    });
  const count = result.reports.filter((item) => !item.reasons.length).length;
  await execute(
    'INSERT INTO commerce_feed_status (id,item_count) VALUES (1,?) ON DUPLICATE KEY UPDATE item_count=?,generated_at=UTC_TIMESTAMP(3)',
    [count, count],
  );
  return new Response(result.document, {
    headers: {
      'content-type': 'application/rss+xml; charset=utf-8',
      'x-robots-tag': 'noindex',
      'cache-control': 'no-store',
    },
  });
}
