import { productPhotos } from "./product-photos";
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
  const price = publicPrice(product, settings, active, cats);
  const cover = productPhotos(product.data.gallery,product.data.studio,product.data.lifestyle);
  const variants = product.data.variants.filter(item => item.published !== false);
  const soldOut = (variants.length ? variants : [undefined]).every(variant =>
    verifiedAvailability(stock.find(row => row.product_id === product.id && row.variant === (variant?.id || '')),
      product.data.availability, variant?.availability) === 'out-of-stock');
  return {
    soldOut,
    id: product.id,
    slug: product.slug,
    categoryId: product.categoryId,
    featured: product.featured,
    name: product.data.name,
    gallery: cover.all.slice(0,1),
    lifestyle: cover.studio ? cover.lifestyle : undefined,
    colours: product.data.variants.flatMap((item) => {
      if (item.published === false || !item.hex) return [];
      const inventory = stock.find(
        (row) => row.product_id === product.id && row.variant === item.id,
      );
      const selectedPrice = publicPrice(product, settings, active, cats, { variant: item });
      const photo=productPhotos(item.gallery??[],undefined,item.lifestyle);
      return [
        {
          price: selectedPrice
            ? formatMoney(selectedPrice.final, settings.currency, locale)
            : '',
          original:
            selectedPrice && selectedPrice.base !== selectedPrice.final
              ? formatMoney(selectedPrice.base, settings.currency, locale)
              : '',
          id: item.id,
          hex: item.hex,
          name: loc(item.name, locale),
          studio: photo.studio,
          lifestyle: photo.lifestyle,
          unavailable:
            verifiedAvailability(
              inventory,
              product.data.availability, item.availability,
            ) === 'out-of-stock',
        },
      ];
    }),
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
