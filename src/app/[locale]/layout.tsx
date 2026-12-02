import { notFound } from 'next/navigation';
import Script from 'next/script';
import { MobileContact } from '@/components/mobile-contact';
import { StorefrontWhatsApp } from '@/components/floating-whatsapp';
import { StorefrontActivity } from '@/components/storefront-activity';
import { headers } from 'next/headers';
import { Header, Footer } from '@/components/showroom';
import { catalogue, publicSite } from '@/lib/store';
import { populatedCategories } from '@/lib/home-catalogue';
import { sales } from '@/lib/commerce';
import { isLocale } from '@/lib/model';
export const dynamic = 'force-dynamic';

export default async function PublicLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ locale: string }>;
}) {
  const { locale } = await params;
  const pathname = (await headers()).get('x-mirbahce-path') || '';
  const privatePage = /^\/(?:tr|en|ar|ru)\/(?:siparis|odeme)(?:\/|$)/.test(
    pathname,
  );
  if (!isLocale(locale)) notFound();
  const [settings, { cats, items }, saleSettings] = await Promise.all([
    publicSite(),
    catalogue(),
    sales(),
  ]);
  const cards = items.map(({ slug, categoryId, data }) => ({
    slug, categoryId, placeholder: data.placeholder, name: data.name,
    gallery: data.studio?.src ? [data.studio] : data.gallery.slice(0, 1),
    lifestyle: data.lifestyle,
  }));
  const navigationCats = populatedCategories(cats, cards);
  if (!settings.languages.includes(locale)) notFound();
  return (
    <>
      <Header site={settings} cats={navigationCats} cards={cards} locale={locale} ordering={saleSettings.enabled} />
      {!privatePage && process.env.INDEXING_DISABLED !== 'true' && <StorefrontActivity />}
      {children}
      <Footer site={settings} cats={navigationCats} locale={locale} />
      {settings.whatsapp && settings.floatingWhatsappEnabled !== false && (
        <StorefrontWhatsApp number={settings.whatsapp} locale={locale} />
      )}
      <MobileContact
        locale={locale}
        phone={settings.phone}
        number={settings.whatsapp}
      />
      {!privatePage &&
        settings.analytics &&
        process.env.NODE_ENV === 'production' &&
        process.env.INDEXING_DISABLED !== 'true' && (
          <>
            <Script
              strategy="afterInteractive"
              src={
                'https://www.googletagmanager.com/gtag/js?id=' +
                settings.analytics
              }
            />
            <Script strategy="afterInteractive" id="mirbahce-analytics">
              {'window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)};gtag("js",new Date());gtag("config",' +
                JSON.stringify(settings.analytics) +
                ');'}
            </Script>
          </>
        )}
    </>
  );
}
