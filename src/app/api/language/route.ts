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
  const path =
    localPath.safeParse(page).success &&
    new RegExp('^/' + selected + '(?:/|[?]|$)').test(page)
      ? page
      : '/' + selected;
  return Response.redirect(
    new URL(path, process.env.APP_ORIGIN || request.url),
    303,
  );
}
