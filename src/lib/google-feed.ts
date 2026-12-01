import Decimal from 'decimal.js';
import {
  catalogue,
  campaigns,
  publicPrice,
  publicSite,
  publicUrl,
} from './store';
import { sales, type Inventory } from './commerce';
import { rows } from './db';
import { verifiedAvailability } from './stock';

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
    settings.delivery &&
    settings.regions.length > 0 &&
    site.currency === 'TRY' &&
    site.seo.index &&
    publicUrl('/').startsWith('https:');
  const reports = items.flatMap((product) => {
    const data = product.data;
    const variants = data.variants.filter((item) => item.published !== false);
    return (data.variants.length ? variants : [undefined]).map((variant) => {
      const key = product.id + (variant ? ':' + variant.id : '');
      const price = publicPrice(
        variant?.price
          ? { ...product, price: variant.price, discount: null }
          : product,
        site,
        active,
        cats,
      );
      const inventory = stock.find(
        (item) =>
          item.product_id === product.id &&
          item.variant === (variant?.id || ''),
      );
      const availability = verifiedAvailability(inventory).replaceAll('-', '_');
      const images = (
        variant?.gallery?.some((image) => image.src)
          ? variant.gallery
          : [
              ...(data.studio?.src ? [data.studio] : []),
              ...data.gallery.filter((image) => image.src !== data.studio?.src),
            ]
      ).filter((image) => image.src);
      const google = data.google;
      const reasons = [
        !ready &&
          'Akış ayarları, HTTPS, indeksleme, TRY ve kapıda ödeme bölgelerini kontrol edin.',
        (!google?.include || data.placeholder || !data.seo.index) &&
          'Ürün akış dışında.',
        !price && 'Görünür fiyat gerekli.',
        price && new Decimal(price.final).lte(0) && 'Pozitif fiyat gerekli.',
        !images.length && 'Ürün görseli gerekli.',
        !(data.short.tr || data.description.tr) && 'Türkçe açıklama gerekli.',
        (!['in_stock', 'out_of_stock'].includes(availability) ||
          (availability === 'in_stock' &&
            (variant?.availability || data.availability) === 'out-of-stock')) &&
          'Doğrulanmış stok durumu gerekli.',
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
        gtin: variant ? '' : google?.gtin || '',
        mpn: variant ? '' : google?.mpn || '',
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
