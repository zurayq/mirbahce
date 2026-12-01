import type { Metadata } from 'next';
import { HomeSections } from '@/components/showroom';
import { homeData } from '@/lib/showroom';
import { publicSite, publicUrl } from '@/lib/store';
import { loc } from '@/lib/model';
import { localeParam, pageMetadata, JsonLd, imageUrl } from '@/lib/seo';
export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>;
}): Promise<Metadata> {
  const locale = await localeParam(params);
  const settings = await publicSite();
  return {
    ...pageMetadata(settings, locale, '', settings.name, '', settings.seo),
    verification: {
      google: settings.googleVerification || undefined,
      other: settings.merchantVerification
        ? { 'google-site-verification': settings.merchantVerification }
        : undefined,
    },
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
