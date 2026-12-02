import { cookies } from 'next/headers';
import { publicSite } from '@/lib/store';
import { isLocale, localPath } from '@/lib/model';
export async function GET(request: Request) {
  const url = new URL(request.url);
  const lang = url.searchParams.get('lang') || 'tr';
  const page = url.searchParams.get('back') || '';
  const settings = await publicSite();
  const selected =
    isLocale(lang) && settings.languages.includes(lang) ? lang : 'tr';
  (await cookies()).set('mirbahce-language', selected, {
    path: '/',
    maxAge: 31536000,
    sameSite: 'lax',
    secure: process.env.APP_ORIGIN?.startsWith('https:'),
  });
  const pathname = page.split(/[?#]/, 1)[0];
  const path =
    page.length <= 4096 && !/[\u0000-\u001f]/.test(page) &&
    localPath.safeParse(pathname).success &&
    new RegExp('^/' + selected + '(?:/|$)').test(pathname) &&
    new RegExp('^/' + selected + '(?:/|$)').test(new URL(pathname, url.origin).pathname)
      ? page
      : '/' + selected;
  return Response.redirect(
    new URL(path, process.env.APP_ORIGIN || request.url),
    303,
  );
}
