import { productPhotos } from "@/lib/product-photos";
import { notFound } from 'next/navigation';
import { MobileContact } from '@/components/mobile-contact';
import { StorefrontWhatsApp } from '@/components/floating-whatsapp';
import { cookies } from 'next/headers';
import { StorefrontMetrics } from '@/components/storefront-metrics';
import { consentCookie } from '@/lib/privacy';
import { Header, Footer } from '@/components/showroom';
import { catalogue, publicSite } from '@/lib/store';
import { populatedCategories } from '@/lib/home-catalogue';
import { checkoutPrivacyNotice, sales } from '@/lib/commerce';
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
  const choice = (await cookies()).get(consentCookie)?.value;
  if (!isLocale(locale)) notFound();
  const [settings, { cats, items }, saleSettings] = await Promise.all([
    publicSite(),
    catalogue(),
    sales(),
  ]);
  const cards = items.map(({ slug, categoryId, data }) => {
    const cover=productPhotos(data.gallery,data.studio,data.lifestyle);
    return {slug,categoryId,placeholder:data.placeholder,name:data.name,
      gallery:cover.all.slice(0,1),lifestyle:cover.studio?cover.lifestyle:undefined};
  });
  const navigationCats = populatedCategories(cats, cards);
  if (!settings.languages.includes(locale)) notFound();
  return (
    <>
      <Header site={settings} cats={navigationCats} cards={cards} locale={locale} ordering={saleSettings.enabled && Boolean(checkoutPrivacyNotice(settings, locale))} />
      {children}
      <Footer site={settings} cats={navigationCats} locale={locale} />
      {process.env.INDEXING_DISABLED !== 'true' && <StorefrontMetrics locale={locale} choice={choice}
        analyticsId={settings.analytics} googleEnabled={process.env.NODE_ENV === 'production'} />}
      {settings.whatsapp && settings.floatingWhatsappEnabled !== false && (
        <StorefrontWhatsApp number={settings.whatsapp} locale={locale} />
      )}
      <MobileContact
        locale={locale}
        phone={settings.phone}
      />
    </>
  );
}
