import { QuoteForm } from '@/components/basket';
import { copy } from '@/lib/copy';
import { loc } from '@/lib/model';
import { Breadcrumbs, localeParam, pageMetadata } from '@/lib/seo';
import { publicSite } from '@/lib/store';
import Link from 'next/link';
import { checkoutPrivacyNotice, sales } from '@/lib/commerce';
import { saleText } from '@/lib/checkout-copy';
type Props = { params: Promise<{ locale: string }> };
export async function generateMetadata({ params }: Props) {
  const [locale, settings] = await Promise.all([
    localeParam(params),
    publicSite(),
  ]);
  return {
    ...pageMetadata(
      settings,
      locale,
      '/teklif',
      loc(copy.requestTitle, locale),
      loc(copy.requestInfo, locale),
    ),
    robots: { index: false, follow: true },
  };
}
export default async function QuotePage({ params }: Props) {
  const [locale, settings, saleSettings] = await Promise.all([localeParam(params), publicSite(), sales()]);
  const enabled = saleSettings.enabled && Boolean(checkoutPrivacyNotice(settings, locale));
  return (
    <main className="shell subpage">
      <Breadcrumbs
        trail={[
          { label: loc(copy.home, locale), path: '/' + locale },
          {
            label: loc(copy.requestTitle, locale),
            path: '/' + locale + '/teklif',
          },
        ]}
      />
      <div className="subpage-heading">
        <h1>
          {enabled ? saleText(locale, 'bag') : loc(copy.requestTitle, locale)}
        </h1>
        <p>{loc(copy.requestInfo, locale)}</p>
      </div>
      {enabled && (
        <p className="checkout-entry">
          <Link className="button button-dark" href={'/' + locale + '/odeme'}>
            {saleText(locale, 'checkout')}
          </Link>
        </p>
      )}
      <QuoteForm
        locale={locale}
        number={settings.whatsapp}
        privacy={settings.pages.some(
          (page) => page.slug === 'gizlilik' && page.published,
        )}
      />
    </main>
  );
}
