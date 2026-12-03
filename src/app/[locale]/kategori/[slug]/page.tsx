import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import { Catalogue, first, type SearchParams } from '@/components/catalogue';
import { loc } from '@/lib/model';
import {
  localeParam,
  pageMetadata,
  translatedLocales,
  categoryDescription,
} from '@/lib/seo';
import { isLegacyPhotoPath } from '@/lib/product-photos';
import { activeCategories, publicSite } from '@/lib/store';
type Props = {
  params: Promise<{ locale: string; slug: string }>;
  searchParams: Promise<SearchParams>;
};
async function load(params: Props['params']) {
  const [locale, settings, cats, { slug }] = await Promise.all([
    localeParam(params),
    publicSite(),
    activeCategories(),
    params,
  ]);
  const item = cats.find((cat) => cat.slug === slug);
  if (!item) notFound();
  return { locale, settings, item, slug };
}
export async function generateMetadata({
  params,
  searchParams,
}: Props): Promise<Metadata> {
  const [{ locale, settings, item, slug }, query] = await Promise.all([
    load(params),
    searchParams,
  ]);
  const name = loc(item.data.name, locale);
  const result = pageMetadata(
    settings,
    locale,
    '/kategori/' + slug,
    name,
    categoryDescription(name, item.data.description, locale),
    item.data.seo,
    translatedLocales(item.data.name, settings),
    isLegacyPhotoPath(item.data.image.src) ? undefined : item.data.image.src,
  );
  if (
    item.data.placeholder ||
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
export default async function CategoryPage({ params, searchParams }: Props) {
  const [{ locale, settings, item }, query] = await Promise.all([
    load(params),
    searchParams,
  ]);
  return (
    <Catalogue item={item} locale={locale} settings={settings} query={query} />
  );
}
