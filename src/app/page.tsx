import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { publicSite } from '@/lib/store';
import { isLocale } from '@/lib/model';
export const dynamic = 'force-dynamic';

export default async function Home() {
  const [settings, jar, requestHeaders] = await Promise.all([
    publicSite(),
    cookies(),
    headers(),
  ]);
  const saved = jar.get('mirbahce-language')?.value;
  if (saved && isLocale(saved) && settings.languages.includes(saved))
    redirect('/' + saved);
  const languages = (requestHeaders.get('accept-language') || '')
    .split(',')
    .map((value) => {
      const [tag, quality] = value.trim().toLowerCase().split(';q=');
      return {
        locale: tag.split('-')[0],
        quality: quality === undefined ? 1 : Number(quality),
      };
    })
    .sort((a, b) => b.quality - a.quality);
  const first = languages.find(
    ({ locale, quality }) =>
      quality > 0 && isLocale(locale) && settings.languages.includes(locale),
  );
  redirect('/' + (first?.locale || 'tr'));
}
