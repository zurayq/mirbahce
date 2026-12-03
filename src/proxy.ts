import { NextResponse, type NextRequest } from 'next/server';
import { isLocale, localPath } from '@/lib/model';
import { rows } from '@/lib/db';
import { sessionCookie } from '@/lib/security';

let memo:
  | {
      expires: number;
      rules: Map<string, { target: string; permanent: number }>;
    }
  | undefined;
export async function proxy(request: NextRequest) {
  const incoming = request.nextUrl.pathname;
  const path = incoming.replace(/\/$/, '') || '/';
  const admin = /^\/admin(?:\/|$)/.test(path);
  if (
    admin &&
    path !== '/admin/giris' &&
    !/^[a-f0-9]{64}$/.test(request.cookies.get(sessionCookie())?.value || '')
  ) {
    return NextResponse.redirect(new URL('/admin/giris', request.url));
  }
  if (path !== '/' && !admin) {
    try {
      if (!memo || memo.expires < Date.now()) {
        const data = await rows<{
          source: string;
          target: string;
          permanent: number;
        }>('SELECT source,target,permanent FROM redirects');
        memo = {
          expires: Date.now() + 10_000,
          rules: new Map(data.map((rule) => [rule.source, rule])),
        };
      }
      const hit = memo.rules.get(path);
      if (hit && localPath.safeParse(hit.target).success) {
        const url = new URL(hit.target, request.url);
        for (const [key, value] of request.nextUrl.searchParams)
          if (!url.searchParams.has(key)) url.searchParams.append(key, value);
        return NextResponse.redirect(url, hit.permanent ? 308 : 307);
      }
    } catch {
      // Continue to the destination so the page can render its normal error state.
    }
  }
  if (incoming !== path) {
    const destination = new URL(request.url);
    destination.pathname = path;
    return NextResponse.redirect(destination, 308);
  }
  const headers = new Headers(request.headers);
  const wanted = path.split('/')[1];
  headers.set('x-mirbahce-path', path);
  headers.set('x-mirbahce-locale', isLocale(wanted) ? wanted : 'tr');
  return NextResponse.next({ request: { headers } });
}
export const config = {
  matcher: [
    '/((?!api/|_next/|media/|seed/|assets/|favicon.ico|robots.txt|sitemap.xml|merchant.xml|llms.txt).*)',
  ],
};
