import { productCoverPhotos, productPhotos } from './product-photos';
import Decimal from 'decimal.js';
import {
  catalogue,
  campaigns,
  publicPrice,
  publicSite,
  publicUrl,
} from './store';
import { checkoutPrivacyNotice, sales, type Inventory } from './commerce';
import { rows } from './db';
import { hasTrackedStock, verifiedAvailability } from './stock';
import { validGtin } from './identifiers';

const xml = (value: string) =>
  value.replace(
    /[<>&"']/g,
    (char) =>
      ({
        '<': '&lt;',
        '>': '&gt;',
        '&': '&amp;',
        '"': '&quot;',
        "'": '&apos;',
      })[char] || char,
  );
const element = (name: string, value: string) =>
  value ? '<' + name + '>' + xml(value) + '</' + name + '>' : '';
export async function googleFeed() {
  const [{ items, cats }, active, site, settings, stock] = await Promise.all([
    catalogue(),
    campaigns(),
    publicSite(),
    sales(),
    rows<Inventory>('SELECT * FROM inventory'),
  ]);
  const ready =
    site.merchantFeed &&
    settings.enabled &&
    Boolean(checkoutPrivacyNotice(site, 'tr')) &&
    settings.delivery &&
    settings.regions.length > 0 &&
    settings.regions.every(region => region.fee !== null) &&
    site.currency === 'TRY' &&
    site.seo.index &&
    publicUrl('/').startsWith('https:');
  const gtinCounts = new Map<string, number>();
  for (const { data } of items) {
    if (!data.google?.include || data.placeholder) continue;
    const values = data.variants.length
      ? data.variants.filter(variant => variant.published !== false).map(variant => variant.gtin)
      : [data.google.gtin];
    for (const value of values) {
      if (!value || !validGtin(value)) continue;
      const normalized = value.padStart(14, '0');
      gtinCounts.set(normalized, (gtinCounts.get(normalized) ?? 0) + 1);
    }
  }
  const reports = items.flatMap((product) => {
    const data = product.data;
    const variants = data.variants.filter((item) => item.published !== false);
    return (data.variants.length ? variants : [undefined]).map((variant) => {
      const key = product.id + (variant ? ':' + variant.id : '');
      const price = publicPrice(
        product,
        site,
        active,
        cats,
        { variant },
      );
      const inventory = stock.find(
        (item) =>
          item.product_id === product.id &&
          item.variant === (variant?.id || ''),
      );
      const availability = hasTrackedStock(inventory)
        ? verifiedAvailability(inventory, data.availability, variant?.availability).replaceAll('-', '_')
        : '';
      const variantImages = variant ? productPhotos(variant.gallery ?? [], undefined, variant.lifestyle).all : [];
      const images = variantImages.length ? variantImages : productCoverPhotos(data).all;
      const google = data.google;
      const gtin = variant ? variant.gtin || '' : google?.gtin || '';
      const mpn = variant ? variant.mpn || '' : google?.mpn || '';
      const reasons = [
        !ready &&
          'Akış ayarları, HTTPS, indeksleme, TRY ve kapıda ödeme bölgelerini kontrol edin.',
        (!google?.include || data.placeholder || !data.seo.index) &&
          'Ürün akış dışında.',
        !price && 'Görünür fiyat gerekli.',
        price && new Decimal(price.final).lte(0) && 'Pozitif fiyat gerekli.',
        !images.length && 'Ürün görseli gerekli.',
        !(data.short.tr || data.description.tr) && 'Türkçe açıklama gerekli.',
        !availability && 'Doğrulanmış stok durumu gerekli.',
        gtin && !validGtin(gtin) && 'GTIN kontrol basamağı geçersiz.',
        gtin && (gtinCounts.get(gtin.padStart(14, '0')) ?? 0) > 1 && 'GTIN birden fazla kayıt için kullanılıyor.',
        !google?.brand && 'Doğrulanmış marka gerekli.',
        variant && !variant.hex && 'Renk bilgisi gerekli.',
        (data.wholesale?.minimum || 1) > 1 &&
          'Toptan asgari adet nedeniyle hariç.',
        price &&
          new Decimal(price.final).lt(settings.minimum) &&
          'Ürün tek başına sipariş alt limitine ulaşmıyor.',
      ].filter(Boolean) as string[];
      const path =
        '/tr/urun/' +
        product.slug +
        (variant ? '?variant=' + encodeURIComponent(variant.id) : '');
      const name = data.name.tr + (variant ? ' · ' + variant.name.tr : '');
      const fields: Record<string, string> = {
        id: key,
        item_group_id: variant ? product.id : '',
        title: name.slice(0, 150),
        description: (data.short.tr || data.description.tr).slice(0, 5000),
        link: publicUrl(path),
        image_link: images.length ? publicUrl(images[0].src) : '',
        price: price ? price.base + ' TRY' : '',
        sale_price:
          price && price.final !== price.base ? price.final + ' TRY' : '',
        availability,
        condition: google?.condition || '',
        brand: google?.brand || '',
        color: variant?.name.tr || '',
        material: google?.material || '',
        google_product_category: google?.category || '',
        gtin,
        mpn,
      };
      return {
        key,
        name,
        reasons,
        entry: reasons.length
          ? ''
          : '<item>' +
            Object.entries(fields)
              .map(([field, value]) => element('g:' + field, value))
              .join('') +
            images
              .slice(1, 11)
              .map((image) =>
                element('g:additional_image_link', publicUrl(image.src)),
              )
              .join('') +
            '</item>',
      };
    });
  });
  const document =
    '<?xml version="1.0" encoding="UTF-8"?><rss version="2.0" xmlns:g="http://base.google.com/ns/1.0"><channel>' +
    element('title', site.name) +
    element('link', publicUrl('/tr')) +
    element('description', site.seo.description.tr) +
    reports.map((item) => item.entry).join('') +
    '</channel></rss>';
  return { ready, enabled: site.merchantFeed, reports, document };
}
