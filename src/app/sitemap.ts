import type { MetadataRoute } from 'next';
import { catalogue, publicSite, publicUrl } from '@/lib/store';
import { translatedLocales } from '@/lib/seo';
export const dynamic = 'force-dynamic';
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [settings, { cats, items }] = await Promise.all([
    publicSite(),
    catalogue(),
  ]);
  if (!settings.seo.index) return [];
  const add = (
    path: string,
    languages = settings.languages,
    lastModified?: string,
  ) =>
    languages.map((locale) => ({
      url: publicUrl('/' + locale + path),
      lastModified,
      alternates:
        languages.length > 1
          ? {
              languages: Object.fromEntries(
                [...languages.map((lang) => [lang, publicUrl('/' + lang + path)]),
                  ['x-default', publicUrl('/' + (languages.includes('tr') ? 'tr' : languages[0]) + path)]],
              ),
            }
          : undefined,
    }));
  return [
    ...add(''),
    ...add('/urunler'),
    ...add('/iletisim'),
    ...cats
      .filter(
        (cat) =>
          cat.data.seo.index &&
          !cat.data.placeholder &&
          !cat.data.seo.canonical,
      )
      .flatMap((cat) =>
        add(
          '/kategori/' + cat.slug,
          translatedLocales(cat.data.name, settings),
        ),
      ),
    ...items
      .filter(
        (item) =>
          item.data.seo.index &&
          !item.data.placeholder &&
          !item.data.seo.canonical,
      )
      .flatMap((item) =>
        add(
          '/urun/' + item.slug,
          translatedLocales(item.data.name, settings),
          item.updatedAt,
        ),
      ),
    ...settings.pages
      .filter((page) => page.published && page.seo.index && !page.seo.canonical)
      .flatMap((page) =>
        add(
          '/kurumsal/' + page.slug,
          translatedLocales(page.content.title, settings),
        ),
      ),
  ];
}
