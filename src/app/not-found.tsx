import Link from 'next/link';
import { headers } from 'next/headers';
import { isLocale, loc } from '@/lib/model';
import { copy } from '@/lib/copy';
export default async function Missing() {
  const value = (await headers()).get('x-mirbahce-locale') || 'tr';
  const locale = isLocale(value) ? value : 'tr';
  return (
    <main className="shell state">
      <p className="eyebrow">404</p>
      <h1>{loc(copy.missing, locale)}</h1>
      <Link href={'/' + locale} className="button button-dark">
        {loc(copy.home, locale)}
      </Link>
    </main>
  );
}
