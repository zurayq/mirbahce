import { notFound } from 'next/navigation';
import Script from 'next/script';
import { MobileContact } from '@/components/mobile-contact';
import { StorefrontWhatsApp } from '@/components/floating-whatsapp';
import { StorefrontActivity } from '@/components/storefront-activity';
import { headers, cookies } from 'next/headers';
import { PrivacyPreferences } from '@/components/privacy-preferences';
import { analyticsAllowed, consentCookie } from '@/lib/privacy';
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
  const choice = (await cookies()).get(consentCookie)?.value;
  const metricsEnabled = !privatePage && process.env.INDEXING_DISABLED !== 'true';
  const analytics = metricsEnabled && choice === analyticsAllowed;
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
      {analytics && <StorefrontActivity />}
      {children}
      <Footer site={settings} cats={navigationCats} locale={locale} />
      {metricsEnabled && <PrivacyPreferences locale={locale} choice={choice} analyticsId={settings.analytics} />}
      {settings.whatsapp && settings.floatingWhatsappEnabled !== false && (
        <StorefrontWhatsApp number={settings.whatsapp} locale={locale} />
      )}
      <MobileContact
        locale={locale}
        phone={settings.phone}
        number={settings.whatsapp}
      />
      {analytics &&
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
              {'window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments)};gtag("consent","default",{analytics_storage:"granted",ad_storage:"denied",ad_user_data:"denied",ad_personalization:"denied"});gtag("js",new Date());gtag("config",' +
                JSON.stringify(settings.analytics) +
                ',{allow_google_signals:false,allow_ad_personalization_signals:false});'}
            </Script>
          </>
        )}
    </>
  );
}
