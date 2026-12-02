import { z } from 'zod';
import { execute } from '@/lib/db';
import { bodyJson, errorResponse, limit } from '@/lib/security';
import { slug } from '@/lib/model';
import { cookies } from 'next/headers';
import { analyticsAllowed, consentCookie } from '@/lib/privacy';

const event = z.union([
  z.object({ kind: z.enum(['product', 'category', 'bag-add']), subject: slug }),
  z.object({ kind: z.enum(['phone', 'whatsapp', 'checkout-start', 'quote-start']), subject: z.literal('') }),
]);
export async function POST(request: Request) {
  try {
    if (process.env.INDEXING_DISABLED === 'true' || request.headers.get('sec-fetch-site') !== 'same-origin' ||
      (await cookies()).get(consentCookie)?.value !== analyticsAllowed) return new Response(null, { status: 403 });
    const value = event.parse(await bodyJson(request, 1024));
    await limit(request, 'public-activity', 1200, 60);
    await execute('INSERT INTO storefront_activity (day,kind,subject,hits) VALUES (UTC_DATE(),?,?,1) ON DUPLICATE KEY UPDATE hits=hits+1',
      [value.kind, value.subject]);
    return new Response(null, { status: 204 });
  } catch (error) { return errorResponse(error); }
}
