import type { Metadata } from 'next';
import { Catalogue, first, type SearchParams } from '@/components/catalogue';
import { copy } from '@/lib/copy';
import { loc } from '@/lib/model';
import { localeParam, pageMetadata } from '@/lib/seo';
import { publicSite } from '@/lib/store';
type Props = {
  params: Promise<{ locale: string }>;
  searchParams: Promise<SearchParams>;
};
export async function generateMetadata({
  params,
  searchParams,
}: Props): Promise<Metadata> {
  const [locale, settings, query] = await Promise.all([
    localeParam(params),
    publicSite(),
    searchParams,
  ]);
  const result = pageMetadata(
    settings,
    locale,
    '/urunler',
    loc(copy.all, locale),
    loc(settings.seo.description, locale),
  );
  if (
    [
      'q',
      'sort',
      'category',
      'attribute',
      'value',
      'page',
      'colour',
      'availability',
      'maxPrice',
    ].some((key) => first(query, key))
  )
    result.robots = { index: false, follow: true };
  return result;
}
export default async function Items({ params, searchParams }: Props) {
  const [locale, settings, query] = await Promise.all([
    localeParam(params),
    publicSite(),
    searchParams,
  ]);
  return <Catalogue locale={locale} settings={settings} query={query} />;
}
