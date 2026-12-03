import Link from 'next/link';
import { Checkout } from '@/components/checkout';
import { localeParam } from '@/lib/seo';
import { sales } from '@/lib/commerce';
import { saleText } from '@/lib/checkout-copy';
export const metadata = { robots: { index: false, follow: false } };
export default async function Page({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const [locale, settings] = await Promise.all([localeParam(params), sales()]);
  return (
    <main className="shell subpage">
      <div className="subpage-heading">
        <h1>{saleText(locale, 'checkout')}</h1>
      </div>
      {settings.enabled ? (
        <Checkout locale={locale} settings={settings} />
      ) : (
        <Link className="button button-dark" href={'/' + locale + '/urunler'}>
          {saleText(locale, 'continue')}
        </Link>
      )}
    </main>
  );
}
