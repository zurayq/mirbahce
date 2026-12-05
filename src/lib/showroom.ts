import { productCoverPhotos, productPhotos } from "./product-photos";
import {
  catalogue,
  campaigns,
  formatMoney,
  publicPrice,
  publicSite,
  publicUrl,
} from './store';
import {
  loc,
  type Campaign,
  type Category,
  type Locale,
  type Product,
  type PublicSite,
} from './model';
import { rows } from './db';
import { verifiedAvailability, type Inventory } from './stock';
import type { Card } from '@/components/showroom';

export function toCard(
  product: Product,
  settings: PublicSite,
  active: Campaign[],
  cats: Category[],
  locale: Locale,
  stock: Inventory[] = [],
): Card {
  const cover = productCoverPhotos(product.data);
  const variants = product.data.variants.filter(item => item.published !== false);
  const availability = (variant?: typeof variants[number]) =>
    verifiedAvailability(stock.find(row => row.product_id === product.id && row.variant === (variant?.id || '')),
      product.data.availability, variant?.availability) === 'out-of-stock';
  const options = variants.map(item => {
    const selectedPrice = publicPrice(product, settings, active, cats, { variant: item });
    const photo = productPhotos(item.gallery ?? [], undefined, item.lifestyle);
    return {
      price: selectedPrice ? formatMoney(selectedPrice.final, settings.currency, locale) : '',
      original: selectedPrice && selectedPrice.base !== selectedPrice.final
        ? formatMoney(selectedPrice.base, settings.currency, locale) : '',
      id: item.id,
      hex: item.hex || '',
      name: loc(item.name, locale),
      studio: photo.studio,
      lifestyle: photo.lifestyle,
      unavailable: availability(item),
    };
  });
  const initial = options.find(option => option.price && !option.unavailable)
    ?? options.find(option => option.price);
  const price = variants.length ? null : publicPrice(product, settings, active, cats);
  const soldOut = (variants.length ? variants : [undefined]).every(availability);
  return {
    soldOut,
    id: product.id,
    slug: product.slug,
    categoryId: product.categoryId,
    featured: product.featured,
    name: product.data.name,
    gallery: cover.all.slice(0, 1),
    lifestyle: cover.studio ? cover.lifestyle : undefined,
    colours: options,
    initialVariant: initial?.id,
    placeholder: product.data.placeholder,
    variants: product.data.variants.length > 0,
    original:
      price && price.base !== price.final
        ? formatMoney(price.base, settings.currency, locale)
        : '',
    price: price ? formatMoney(price.final, settings.currency, locale) : '',
    url: publicUrl('/' + locale + '/urun/' + product.slug),
  };
}
export async function homeData(locale: Locale) {
  const [settings, { cats, items }, active, stock] = await Promise.all([
    publicSite(),
    catalogue(),
    campaigns(),
    rows<Inventory>('SELECT * FROM inventory'),
  ]);
  return {
    settings,
    data: {
      cats,
      cards: items.map((product) =>
        toCard(product, settings, active, cats, locale, stock),
      ),
      active,
    },
  };
}
