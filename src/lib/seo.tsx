import { isLegacyPhotoPath } from './product-photos';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { loc, isLocale, type Locale, type PublicSite, type Seo } from './model';
import { publicSite, publicUrl } from './store';

export async function localeParam(params: Promise<{ locale: string }>) {
  const { locale } = await params;
  if (!isLocale(locale) || !(await publicSite()).languages.includes(locale))
    notFound();
  return locale;
}
export const imageUrl = (src?: string) => (src && !isLegacyPhotoPath(src) ? publicUrl(src) : undefined);
// Old records contain the original seeded terrace picture, not an explicit
// editor override. Replace only that seed while preserving opted-in images.
const customSocialImage = (src?: string) =>
  src === '/seed/terrace.webp' ? undefined : imageUrl(src);
const socialCover = '/assets/social/mirbahce-preview-v1.jpg';
const socialCoverDescription: Record<Locale, string> = {
  tr: 'Mirbahçe bahçe mobilyaları: zeytin ağacının altında yeşil masa ve sandalyeler.',
  en: 'Mirbahçe garden furniture: a green table and chairs under an olive tree.',
  ar: 'أثاث حدائق ميربهتشه: طاولة وكراسٍ خضراء تحت شجرة زيتون.',
  ru: 'Садовая мебель Mirbahçe: зелёные стол и стулья под оливковым деревом.',
};
export function pageMetadata(
  site: PublicSite,
  locale: Locale,
  path: string,
  title: string,
  description: string,
  seo?: Seo,
  translated = site.languages,
  photo?: string,
): Metadata {
  const name = seo?.title[locale] || title;
  const summary = (seo?.description[locale] || description).slice(0, 300);
  const override = seo?.canonical;
  const canonical = override
    ? publicUrl(
        override.startsWith('/')
          ? '/' + locale + (override === '/' ? '' : override)
          : override,
      )
    : publicUrl('/' + locale + path);
  const index =
    site.seo.index && seo?.index !== false && translated.includes(locale);
  const eligible = translated.filter((lang) => site.languages.includes(lang));
  const languages =
    index && eligible.length > 1
      ? Object.fromEntries([
          ...eligible.map((lang) => [lang, publicUrl('/' + lang + path)]),
          ['x-default', publicUrl('/' + (eligible.includes('tr') ? 'tr' : eligible[0]) + path)],
        ])
      : undefined;
  const customCover = customSocialImage(seo?.image) || imageUrl(photo) || customSocialImage(site.seo.image);
  const image = customCover
    ? { url: customCover, alt: name }
    : { url: publicUrl(socialCover), alt: socialCoverDescription[locale], width: 1200, height: 630, type: 'image/jpeg' };
  return {
    title: path && !name.includes(site.name) ? name + ' | ' + site.name : name,
    description: summary || undefined,
    alternates: { canonical, languages },
    robots: { index, follow: true },
    openGraph: {
      type: 'website',
      url: canonical,
      siteName: site.name,
      title: name,
      description: summary,
      locale: { tr: 'tr_TR', en: 'en_US', ar: 'ar', ru: 'ru_RU' }[locale],
      images: [image],
    },
    twitter: {
      card: 'summary_large_image',
      title: name,
      description: summary,
      images: [{ url: image.url, alt: image.alt }],
    },
  };
}
export function JsonLd({ data }: { data: Record<string, unknown> }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(data).replace(/</g, '\\u003c'),
      }}
    />
  );
}
export type Crumb = { label: string; path: string };
export function Breadcrumbs({ trail }: { trail: Crumb[] }) {
  return (
    <>
      <nav aria-label="Breadcrumb" className="breadcrumbs">
        {trail.map((item, n) => (
          <span key={item.path}>
            {n > 0 && (
              <ChevronRight size={13} className="directional" aria-hidden />
            )}
            {n === trail.length - 1 ? (
              <span aria-current="page">{item.label}</span>
            ) : (
              <Link href={item.path}>{item.label}</Link>
            )}
          </span>
        ))}
      </nav>
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'BreadcrumbList',
          itemListElement: trail.map((item, n) => ({
            '@type': 'ListItem',
            position: n + 1,
            name: item.label,
            item: publicUrl(item.path),
          })),
        }}
      />
    </>
  );
}
export const availabilityUri = (value: string) =>
  ({
    'in-stock': 'https://schema.org/InStock',
    'out-of-stock': 'https://schema.org/OutOfStock',
    preorder: 'https://schema.org/PreOrder',
    backorder: 'https://schema.org/BackOrder',
  })[value];
export function translatedLocales(
  value: { tr: string; en: string; ar: string; ru?: string },
  site: PublicSite,
) {
  return site.languages.filter((lang) => lang === 'tr' || Boolean(value[lang]));
}
export function categoryDescription(
  name: string,
  description: { tr: string; en: string; ar: string; ru?: string },
  locale: Locale,
) {
  return (
    loc(description, locale) ||
    {
      tr: name + ' seçeneklerini, ürün özelliklerini ve renkleri Mirbahçe’de inceleyin.',
      ru: 'Каталог Mirbahçe: ' + name,
      en: 'Explore ' + name + ', product details and color options at Mirbahçe.',
      ar: 'تصفح ' + name + ' وتعرّف على مواصفات المنتجات والألوان في ميربهتشه.',
    }[locale]
  );
}
