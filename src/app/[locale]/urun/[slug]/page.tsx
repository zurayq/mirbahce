import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { CardGrid, SectionTitle } from '@/components/showroom';
import { VariantShowcase } from '@/components/variant-showcase';
import { rows } from '@/lib/db';
import { sales } from '@/lib/commerce';
import {
  hasTrackedStock,
  verifiedAvailability,
  type Inventory,
} from '@/lib/stock';
import { saleText } from '@/lib/checkout-copy';
import { copy } from '@/lib/copy';
import { section } from '@/lib/defaults';
import { loc } from '@/lib/model';
import {
  availabilityUri,
  Breadcrumbs,
  imageUrl,
  JsonLd,
  localeParam,
  pageMetadata,
  translatedLocales,
} from '@/lib/seo';
import {
  catalogue,
  campaigns,
  categoryTrail,
  formatMoney,
  publicPrice,
  publicSite,
  publicUrl,
} from '@/lib/store';
import { toCard } from '@/lib/showroom';
type Props = {
  params: Promise<{ locale: string; slug: string }>;
  searchParams: Promise<{ variant?: string }>;
};
async function load(params: Props['params']) {
  const [locale, settings, { cats, items }, { slug }, active] =
    await Promise.all([
      localeParam(params),
      publicSite(),
      catalogue(),
      params,
      campaigns(),
    ]);
  const product = items.find((item) => item.slug === slug);
  if (!product) notFound();
  return { locale, settings, cats, items, product, active };
}
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale, settings, product } = await load(params);
  const data = product.data;
  const result = pageMetadata(
    settings,
    locale,
    '/urun/' + product.slug,
    loc(data.name, locale),
    loc(data.short, locale) || loc(data.description, locale),
    data.seo,
    translatedLocales(data.name, settings),
    data.studio?.src || data.gallery[0]?.src,
  );
  if (data.placeholder) result.robots = { index: false, follow: true };
  return result;
}
export default async function ProductPage({ params, searchParams }: Props) {
  const { locale, settings, cats, items, product, active } = await load(params);
  const data = product.data;
  const category = cats.find((cat) => cat.id === product.categoryId);
  const ancestry = categoryTrail(cats, category);
  const base = '/' + locale;
  const path = base + '/urun/' + product.slug;
  const name = loc(data.name, locale);
  const price = publicPrice(product, settings, active, cats);
  const [stock, query, saleSettings] = await Promise.all([
    rows<Inventory>('SELECT * FROM inventory'),
    searchParams,
    sales(),
  ]);
  const variants = data.variants.filter((item) => item.published !== false);
  const options = (variants.length ? variants : [undefined]).map((item) => {
    const inv = stock.find(
      (row) =>
        row.product_id === product.id && row.variant === (item?.id || ''),
    );
    const status = verifiedAvailability(
      inv,
      item?.availability || data.availability,
    );
    const optionPrice = publicPrice(product, settings, active, cats, { variant: item });
    return {
      id: item?.id || '',
      name: item ? loc(item.name, locale) : '',
      hex: item?.hex,
      gallery: (() => {
        const studio = item?.gallery?.filter((image) => image.src);
        const photos = studio?.length
          ? studio
          : [data.studio, ...data.gallery].filter(
              (image): image is NonNullable<typeof data.studio> =>
                Boolean(image?.src),
            );
        const lifestyle = item ? item.lifestyle : data.lifestyle;
        return [
          ...new Map(
            [...photos, ...(lifestyle?.src ? [lifestyle] : [])].map((photo) => [
              photo.src,
              photo,
            ]),
          ).values(),
        ];
      })(),
      sku: item?.sku || data.sku,
      price: optionPrice
        ? formatMoney(optionPrice.final, settings.currency, locale)
        : '',
      original:
        optionPrice && optionPrice.base !== optionPrice.final
          ? formatMoney(optionPrice.base, settings.currency, locale)
          : '',
      availability:
        status === 'in-stock' &&
        hasTrackedStock(inv) &&
        inv.quantity > 0 &&
        inv.quantity <= inv.threshold
          ? saleText(locale, 'low')
          : status
            ? loc(copy.stock[status], locale)
            : '',
      unavailable:
        status === 'out-of-stock' ||
        (data.variants.length > 0 && !variants.length),
      exact:
        hasTrackedStock(inv) &&
        inv.exact_public &&
        (status === 'in-stock' || inv.quantity === 0)
          ? inv.quantity
          : undefined,
    };
  });
  const offerAvailability = !data.variants.length
    ? verifiedAvailability(
        stock.find(
          (row) => row.product_id === product.id && row.variant === '',
        ),
        data.availability,
      )
    : '';
  const wholesale =
    price && data.wholesale
      ? {
          ...data.wholesale,
          tiers: data.wholesale.tiers
            .filter((tier) => tier.kind === 'fixed')
            .map((tier) => ({
              quantity: tier.quantity,
              price: formatMoney(tier.amount, settings.currency, locale),
            })),
        }
      : null;
  const url = publicUrl(path);
  const related = items
    .filter(
      (item) =>
        item.id !== product.id && item.categoryId === product.categoryId,
    )
    .slice(0, 4);
  return (
    <main className="shell product-page">
      <Breadcrumbs
        trail={[
          { label: loc(copy.home, locale), path: base },
          { label: loc(copy.all, locale), path: base + '/urunler' },
          ...ancestry.map((item) => ({
            label: loc(item.data.name, locale),
            path: base + '/kategori/' + item.slug,
          })),
          { label: name, path },
        ]}
      />
      {!data.placeholder && (
        <JsonLd
          data={{
            '@context': 'https://schema.org',
            '@type': 'Product',
            name,
            description:
              loc(data.short, locale) ||
              loc(data.description, locale).slice(0, 1000),
            image: [data.studio, ...data.gallery]
              .flatMap((item) => (item?.src ? [item] : []))
              .map((item) => imageUrl(item.src))
              .filter(Boolean),
            sku: data.sku || undefined,
            url,
            category: category ? loc(category.data.name, locale) : undefined,
            additionalProperty: data.specs.map((item) => ({
              '@type': 'PropertyValue',
              name: loc(item.label, locale),
              value: loc(item.value, locale),
            })),
            offers:
              price && offerAvailability
                ? {
                    '@type': 'Offer',
                    url,
                    price: price.final,
                    priceCurrency: settings.currency,
                    availability: availabilityUri(offerAvailability),
                  }
                : undefined,
          }}
        />
      )}
      <VariantShowcase
        key={product.id + ':' + (query.variant ?? '')}
        locale={locale}
        item={{ id: product.id, slug: product.slug, name, url }}
        options={options}
        initial={
          options.some((item) => item.id === query.variant)
            ? query.variant!
            : options[0].id
        }
        phone={settings.phone}
        number={settings.whatsapp}
        floatingWhatsapp={settings.floatingWhatsappEnabled !== false}
        category={category ? loc(category.data.name, locale) : ''}
        description={loc(data.short, locale)}
        placeholder={data.placeholder}
        wholesale={wholesale}
      />
      {
        <div className="product-information">
          {loc(data.description, locale) && (
            <details>
              <summary>{loc(copy.description, locale)}</summary>
              <p className="prose-copy">{loc(data.description, locale)}</p>
            </details>
          )}
          {data.specs.length > 0 && (
            <details>
              <summary>{loc(copy.specs, locale)}</summary>
              <dl className="specifications">
                {data.specs.map((item, index) => (
                  <div key={index}>
                    <dt>{loc(item.label, locale)}</dt>
                    <dd>{loc(item.value, locale)}</dd>
                  </div>
                ))}
              </dl>
            </details>
          )}
          <details>
            <summary>
              {
                {
                  tr: 'Teslimat',
                  en: 'Delivery',
                  ar: 'التوصيل',
                  ru: 'Доставка',
                }[locale]
              }
            </summary>
            {saleSettings.enabled &&
            (saleSettings.pickup || saleSettings.delivery) ? (
              <div className="prose-copy">
                {saleSettings.pickup && (
                  <p>
                    {saleText(locale, 'pickup')} · {saleSettings.pickupAddress}
                  </p>
                )}
                {saleSettings.delivery && (
                  <p>
                    {saleText(locale, 'delivery')} ·{' '}
                    {saleSettings.regions
                      .map((region) => region.name)
                      .join(', ')}
                  </p>
                )}
              </div>
            ) : (
              <a className="text-link" href={base + '/iletisim'}>
                {loc(copy.contact, locale)}
              </a>
            )}
          </details>
        </div>
      }
      {related.length > 0 && (
        <section className="content-section related">
          <SectionTitle value={section(copy.related)} locale={locale} />
          <CardGrid
            cards={related.map((item) =>
              toCard(item, settings, active, cats, locale, stock),
            )}
            cats={cats}
            locale={locale}
          />
        </section>
      )}
    </main>
  );
}
