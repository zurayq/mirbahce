import { QuoteForm } from '@/components/basket';
import { copy } from '@/lib/copy';
import { loc } from '@/lib/model';
import { Breadcrumbs, localeParam, pageMetadata } from '@/lib/seo';
import { catalogue, publicSite, publicUrl } from '@/lib/store';
import Link from 'next/link';
import { checkoutPrivacyNotice, sales } from '@/lib/commerce';
import { saleText } from '@/lib/checkout-copy';
import { productCoverPhotos, productPhotos } from '@/lib/product-photos';
type Props = { params: Promise<{ locale: string }>; searchParams: Promise<{ product?: string; variant?: string; quantity?: string }> };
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
export default async function QuotePage({ params, searchParams }: Props) {
  const [locale, settings, saleSettings, query] = await Promise.all([localeParam(params), publicSite(), sales(), searchParams]);
  const selected = typeof query.product === 'string'
    ? (await catalogue()).items.find(item => item.slug === query.product && !item.data.placeholder) : undefined;
  const variant = selected?.data.variants.find(item => item.published !== false && item.id === query.variant);
  const requested = selected && (!selected.data.variants.length || variant) ? {
    id: selected.id, slug: selected.slug, name: loc(selected.data.name, locale),
    variant: variant?.id ?? '', variantName: variant ? loc(variant.name, locale) : '',
    quantity: Math.max(1, Math.min(9999, Number.parseInt(query.quantity ?? '', 10) || 1)),
    url: publicUrl('/' + locale + '/urun/' + selected.slug + (variant ? '?variant=' + encodeURIComponent(variant.id) : '')),
    image: (variant ? productPhotos(variant.gallery ?? [], undefined, variant.lifestyle).studio : undefined)?.src
      ?? productCoverPhotos(selected.data).studio?.src,
  } : undefined;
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
          {enabled && !requested ? saleText(locale, 'bag') : loc(copy.requestTitle, locale)}
        </h1>
        <p>{loc(copy.requestInfo, locale)}</p>
        {requested && settings.phone && <a className="text-link" href={'tel:' + settings.phone.replace(/[^\d+]/g, '')}>{saleText(locale, 'call')}</a>}
      </div>
      {enabled && !requested && (
        <p className="checkout-entry">
          <Link className="button button-dark" href={'/' + locale + '/odeme'}>
            {saleText(locale, 'checkout')}
          </Link>
        </p>
      )}
      <QuoteForm
        key={requested ? requested.url + ':' + requested.quantity : 'bag'}
        locale={locale}
        number={settings.whatsapp}
        requestedItem={requested}
        privacy={settings.pages.some(
          (page) => page.slug === 'gizlilik' && page.published,
        )}
      />
    </main>
  );
}
