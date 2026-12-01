import { notFound } from 'next/navigation';
import Script from 'next/script';
import { MobileContact } from '@/components/mobile-contact';
import { headers } from 'next/headers';
import { Header, Footer } from '@/components/showroom';
import { activeCategories, publicSite } from '@/lib/store';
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
  const [settings, cats] = await Promise.all([
    publicSite(),
    activeCategories(),
  ]);
  if (!settings.languages.includes(locale)) notFound();
  return (
    <>
      <Header site={settings} cats={cats} locale={locale} />
      {children}
      <Footer site={settings} cats={cats} locale={locale} />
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
