import Link from 'next/link';
import { Checkout } from '@/components/checkout';
import { localeParam } from '@/lib/seo';
import { checkoutPrivacyNotice, sales } from '@/lib/commerce';
import { site as loadSite } from '@/lib/store';
import { saleText } from '@/lib/checkout-copy';
export const metadata = { robots: { index: false, follow: false } };
export default async function Page({
  params,
}: {
  params: Promise<{ locale: string }>;
}) {
  const [locale, settings, site] = await Promise.all([localeParam(params), sales(), loadSite()]);
  const notice = checkoutPrivacyNotice(site, locale);
  return (
    <main className="shell subpage">
      <div className="subpage-heading">
        <h1>{saleText(locale, 'checkout')}</h1>
      </div>
      {settings.enabled && notice ? (
        <Checkout locale={locale} settings={settings} notice={notice} />
      ) : settings.enabled ? (
        <div className="empty-state">
          <p>{saleText(locale, 'kvkkUnavailable')}</p>
          <Link className="button button-dark" href={'/' + locale + '/iletisim'}>
            {saleText(locale, 'kvkkContact')}
          </Link>
        </div>
      ) : (
        <Link className="button button-dark" href={'/' + locale + '/urunler'}>
          {saleText(locale, 'continue')}
        </Link>
      )}
    </main>
  );
}
