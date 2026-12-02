import { cookies } from 'next/headers';
import { z } from 'zod';
import { analyticsAllowed, analyticsDeclined, consentCookie } from '@/lib/privacy';
import { bodyJson, checkOrigin, errorResponse } from '@/lib/security';

export async function POST(request: Request) {
  try {
    checkOrigin(request);
    const { choice } = z.object({ choice: z.enum([analyticsAllowed, analyticsDeclined]) }).parse(await bodyJson(request, 512));
    const jar = await cookies();
    jar.set(consentCookie, choice, {
      httpOnly: true, sameSite: 'lax', secure: process.env.APP_ORIGIN?.startsWith('https:'),
      path: '/', maxAge: 180 * 86400,
    });
    return new Response(null, { status: 204 });
  } catch (error) { return errorResponse(error); }
}
