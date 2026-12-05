import { productCoverPhotos, productPhotos } from "@/lib/product-photos";
import Link from "next/link";
import Image from "next/image";
import { restockAvailable } from "@/lib/restock";
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { CardGrid, SectionTitle } from '@/components/showroom';
import { VariantShowcase } from '@/components/variant-showcase';
import { rows } from '@/lib/db';
import { checkoutPrivacyNotice, sales } from '@/lib/commerce';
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
import { isDimensionSpec, publicSpecifications } from '@/lib/public-product';
import { toCard } from '@/lib/showroom';
const dimensionsHeading = {
  tr: 'Ürün ölçüleri', en: 'Product dimensions', ar: 'أبعاد المنتج', ru: 'Размеры товара',
};

const askForDimensions = {
  tr: 'Ölçü bilgisi için bize ulaşın',
  en: 'Contact us for dimensions',
  ar: 'تواصل معنا لمعرفة الأبعاد',
  ru: 'Уточнить размеры у нас',
};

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
    productCoverPhotos(data).all[0]?.src,
  );
  if (data.placeholder) result.robots = { index: false, follow: true };
  return result;
}
export default async function ProductPage({ params, searchParams }: Props) {
  const { locale, settings, cats, items, product, active } = await load(params);
  const data = product.data;
  const category = cats.find((cat) => cat.id === product.categoryId);
  const ancestry = categoryTrail(cats, category);
  const tentSection = ancestry.some((cat) => /(?:^|-)cadir(?:lar|-|$)|(?:^|-)tent(?:s|-|$)/i.test(cat.slug));
  const customTents = { tr: 'Çadırları dilediğiniz tasarım ve renkte üretebiliriz.', en: 'We can make tents in any design and color you choose.', ar: 'يمكننا تصنيع الخيام بأي تصميم ولون تختاره.', ru: 'Изготовим шатры любого дизайна и цвета.' }[locale];
  const specs = publicSpecifications(data, locale);
  const dimensions = specs.filter(isDimensionSpec);
  const otherSpecs = specs.filter((spec) => !dimensions.includes(spec));
  const base = '/' + locale;
  const path = base + '/urun/' + product.slug;
  const name = loc(data.name, locale);
  const price = publicPrice(product, settings, active, cats);
  const [stock, query, saleSettings] = await Promise.all([
    rows<Inventory>('SELECT * FROM inventory'),
    searchParams,
    sales(),
  ]);
  const notice = checkoutPrivacyNotice(settings, locale);
  const returns = settings.pages.find(page => page.slug === 'teslimat-iade' && page.published);
  const fulfillmentCopy = {
    tr: ['Teslimat ve mağazadan teslim', 'Mağazadan teslim alırken ödeyin.', 'Teslimat bölgeleri ve ücretleri'],
    en: ['Delivery and pickup', 'Pay when you pick up in store.', 'Delivery areas and fees'],
    ar: ['التوصيل والاستلام', 'ادفع عند الاستلام من المتجر.', 'مناطق التوصيل ورسومه'],
    ru: ['Доставка и самовывоз', 'Оплата при получении в магазине.', 'Районы и стоимость доставки'],
  }[locale];
  const returnsSummary = {
    tr: 'İnternetten alınan standart ürünlerde teslimattan itibaren 14 gün içinde cayma hakkınız vardır.',
    en: 'Standard products bought online can be returned within 14 days of delivery.',
    ar: 'يمكنك العدول عن شراء المنتجات القياسية عبر الإنترنت خلال 14 يومًا من استلامها.',
    ru: 'От покупки стандартных товаров онлайн можно отказаться в течение 14 дней после получения.',
  }[locale];
  const variants = data.variants.filter((item) => item.published !== false);
  const options = (variants.length ? variants : [undefined]).map((item) => {
    const inv = stock.find(
      (row) =>
        row.product_id === product.id && row.variant === (item?.id || ''),
    );
    const status = verifiedAvailability(
      inv,
      data.availability, item?.availability,
    );
    const optionPrice = publicPrice(product, settings, active, cats, { variant: item });
    const photos = (() => {
      const cover = productCoverPhotos(data);
      if (!item) return cover;
      const variant = productPhotos(item.gallery ?? [], undefined, item.lifestyle);
      if (variant.studio) return variant;
      if (cover.studio) return productPhotos(
        cover.all.filter(photo => photo.src !== cover.lifestyle?.src),
        undefined, variant.lifestyle ?? cover.lifestyle,
      );
      return variant.all.length ? variant : cover;
    })();
    return {
      id: item?.id || '',
      name: item ? loc(item.name, locale) : '',
      hex: item?.hex,
      offerPrice: optionPrice?.final,
      schemaAvailability: availabilityUri(status),
      gallery: photos.all,
      lifestyleSrc: photos.lifestyle?.src,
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
  const onlineOrder = saleSettings.enabled && Boolean(notice);
  const canShowOffer = settings.seo.index && data.seo.index && onlineOrder &&
    translatedLocales(data.name,settings).includes(locale);
  const structuredOverall = {
    '@context': 'https://schema.org',
    name, url, '@id': url + '#product',
    brand: data.google?.brand?.trim() ? { '@type': 'Brand', name: data.google.brand.trim() } : undefined,
    description: loc(data.short, locale) || loc(data.description, locale).slice(0,1000),
    image: productCoverPhotos(data).all.map(asset=>imageUrl(asset.src)).filter(Boolean),
    category: category ? loc(category.data.name, locale) : undefined,
    additionalProperty: specs.map(spec=>({
      '@type':'PropertyValue', name:loc(spec.label,locale), value:loc(spec.value,locale),
    })),
  };
  const publishedColors = options.filter(option=>option.id && option.name && option.hex);
  const variantsForSearch = publishedColors.map(option=>{
    const target = url+'?variant='+encodeURIComponent(option.id);
    return {
      '@type':'Product',
      name: name+' · '+option.name,
      url: target, '@id': target + '#product', color: option.name,
      sku: option.sku && option.sku !== data.sku ? option.sku : undefined,
      image: option.gallery.slice(0,2).map(asset=>imageUrl(asset.src)).filter(Boolean),
      offers: canShowOffer && option.offerPrice && option.schemaAvailability
        ? {'@type':'Offer',url:target,price:option.offerPrice,priceCurrency:settings.currency,availability:option.schemaAvailability}
        : undefined,
    };
  });
  const structured:Record<string,unknown> = variantsForSearch.length > 1 ? {
    ...structuredOverall,
    '@type':'ProductGroup', productGroupID:data.sku || product.id,
    variesBy:['https://schema.org/color'], hasVariant:variantsForSearch,
  } : {
    ...structuredOverall,
    '@type':'Product', sku:data.sku || undefined,
    offers: canShowOffer && price && offerAvailability
      ? {'@type':'Offer',url,price:price.final,priceCurrency:settings.currency,availability:availabilityUri(offerAvailability)}
      : variantsForSearch.length === 1 ? variantsForSearch[0].offers : undefined,
  };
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
      {!data.placeholder && <JsonLd data={structured} />}
      <VariantShowcase
        key={product.id + ':' + (query.variant ?? '')}
        locale={locale}
        item={{ id: product.id, slug: product.slug, name, url }}
        options={options}
        initial={
          options.some((item) => item.id === query.variant)
            ? query.variant!
            : (options.find(item => !item.unavailable && item.offerPrice) ?? options.find(item => !item.unavailable) ?? options[0]).id
        }
        number={settings.whatsapp}
        floatingWhatsapp={settings.floatingWhatsappEnabled !== false}
        category={category ? loc(category.data.name, locale) : ''}
        description={[loc(data.short, locale), tentSection ? customTents : ''].filter(Boolean).join(' ')}
        dimensions={!data.placeholder && (
          <section className="product-dimensions" aria-labelledby="product-dimensions-heading">
            <h2 id="product-dimensions-heading">
              <Image src="/assets/icons/product-dimensions.webp" alt="" width={24} height={24} unoptimized />
              {dimensionsHeading[locale]}
            </h2>
            {dimensions.length ? <dl>
              {dimensions.map((spec, index) => (
                <div key={index}>
                  <dt>{loc(spec.label, locale)}</dt>
                  <dd><bdi>{loc(spec.value, locale)}</bdi></dd>
                </div>
              ))}
            </dl> : <Link className="text-link" href={base + '/iletisim'}>{askForDimensions[locale]}</Link>}
          </section>
        )}
        ordering={saleSettings.enabled && Boolean(notice)}
        noticeHref={notice?.href}
        fulfillment={(saleSettings.enabled || returns) && (
          <section className="product-fulfillment">
            <h2>{fulfillmentCopy[0]}</h2>
            {saleSettings.enabled && saleSettings.pickup && saleSettings.pickupAddress && (
              <p>{fulfillmentCopy[1]} <span>{saleSettings.pickupAddress}</span></p>
            )}
            {saleSettings.enabled && saleSettings.delivery && saleSettings.regions.length > 0 && (
              <details>
                <summary>{fulfillmentCopy[2]}</summary>
                <dl>
                  {saleSettings.regions.map(region => (
                    <div key={region.name}>
                      <dt>{region.name}</dt>
                      <dd>{region.fee === null ? saleText(locale, 'deliveryPending') : formatMoney(region.fee, settings.currency, locale)}</dd>
                    </div>
                  ))}
                </dl>
              </details>
            )}
            {returns && (
              <div>
                <p>{returnsSummary}</p>
                <Link className="text-link" href={base + '/kurumsal/' + returns.slug}>
                  {loc(returns.content.title, locale)}
                </Link>
              </div>
            )}
          </section>
        )}
        placeholder={data.placeholder}
        wholesale={wholesale}
        restockAvailable={Boolean(notice) && (!data.variants.length || variants.length > 0) && options.some(option => option.unavailable) && await restockAvailable()}
      />
      <div className="product-information product-information-clean">
        {loc(data.description, locale) && loc(data.description, locale) !== loc(data.short, locale) && (
          <section>
            <h2>{loc(copy.description, locale)}</h2>
            <p className="prose-copy">{loc(data.description, locale)}</p>
          </section>
        )}
        {otherSpecs.length > 0 && (
          <section>
            <h2>{loc(copy.specs, locale)}</h2>
            <dl className="specifications">
              {otherSpecs.map((spec, index) => (
                <div key={index}><dt>{loc(spec.label, locale)}</dt><dd>{loc(spec.value, locale)}</dd></div>
              ))}
            </dl>
          </section>
        )}
      </div>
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
