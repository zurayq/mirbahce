import type { Metadata } from 'next';
import { HomeSections } from '@/components/showroom';
import { homeData } from '@/lib/showroom';
import { publicSite, publicUrl } from '@/lib/store';
import { loc } from '@/lib/model';
import { localeParam, pageMetadata, JsonLd, imageUrl } from '@/lib/seo';
const homeTitle = {
  tr: 'Ankara Bahçe Mobilyaları ve Açık Alan Ürünleri',
  en: 'Garden Furniture and Outdoor Products in Ankara',
  ar: 'أثاث الحدائق ومنتجات المساحات الخارجية في أنقرة',
  ru: 'Садовая мебель и товары для улицы в Анкаре',
};
const homeDescription = {
  tr: 'Ankara’da bahçe masaları, sandalyeler, oturma grupları, pergolalar ve çadırları keşfedin. Mirbahçe’nin plastik palet ve atık konteyneri seçeneklerini inceleyin.',
  en: 'Discover garden tables, chairs, seating sets, pergolas and tents from Mirbahçe in Ankara. Browse plastic pallets and waste containers too.',
  ar: 'اكتشف طاولات الحدائق والكراسي وأطقم الجلوس والبرجولات والخيام من ميربهتشه في أنقرة، وتصفح المنصات البلاستيكية وحاويات النفايات.',
  ru: 'Садовые столы, стулья, комплекты мебели, перголы и шатры Mirbahçe в Анкаре. В каталоге также есть пластиковые поддоны и контейнеры для отходов.',
};
export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const locale = await localeParam(params);
  const settings = await publicSite();
  const codes = [...new Set([settings.googleVerification, settings.merchantVerification].map(code => code.trim()).filter(Boolean))];
  return {
    ...pageMetadata(settings, locale, '', `${settings.name} | ${homeTitle[locale]}`, homeDescription[locale], settings.seo),
    verification: codes.length ? { google: codes } : undefined,
  };
}
export default async function HomePage({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const locale = await localeParam(params);
  const { settings, data } = await homeData(locale);
  return (
    <main>
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'Organization',
          name: settings.name,
          url: publicUrl('/tr'),
          logo: imageUrl(settings.logo.src),
          telephone: settings.phone || undefined,
          email: settings.email || undefined,
          address: loc(settings.address, 'tr')
            ? {
                '@type': 'PostalAddress',
                addressLocality: loc(settings.address, 'tr'),
                addressCountry: 'TR',
              }
            : undefined,
          sameAs: settings.social
            .filter((item) => item.href.startsWith('https:'))
            .map((item) => item.href),
        }}
      />
      {!settings.order.some((item) => item.key === 'hero' && item.visible) && (
        <h1 className="sr-only">{settings.name}</h1>
      )}
      <HomeSections site={settings} locale={locale} data={data} />
    </main>
  );
}
