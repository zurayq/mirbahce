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
  return {
    id: product.id,
    slug: product.slug,
    categoryId: product.categoryId,
    featured: product.featured,
    name: product.data.name,
    gallery: product.data.studio?.src
      ? [product.data.studio]
      : product.data.gallery.slice(0, 1),
    lifestyle: product.data.lifestyle?.src ? product.data.lifestyle : undefined,
    colours: product.data.variants.flatMap((item) => {
      if (item.published === false || !item.hex) return [];
      const inventory = stock.find(
        (row) => row.product_id === product.id && row.variant === item.id,
      );
      const selectedPrice = item.price
        ? publicPrice(
            { ...product, price: item.price, discount: null },
            settings,
            active,
            cats,
          )
        : price;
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
          studio: item.gallery?.find((image) => image.src),
          lifestyle: item.lifestyle?.src ? item.lifestyle : undefined,
          unavailable:
            verifiedAvailability(
              inventory,
              item.availability || product.data.availability,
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
export async function homeData(locale: Locale, preview = false) {
  const [settings, { cats, items }, active, stock] = await Promise.all([
    publicSite(),
    catalogue(),
    campaigns(),
    rows<Inventory>('SELECT * FROM inventory'),
  ]);
  const shown = preview
    ? items
    : settings.featuredIds.length
      ? items.filter((item) => settings.featuredIds.includes(item.id))
      : items.filter((item) => item.featured).slice(0, 4);
  return {
    settings,
    data: {
      cats,
      cards: [
        ...new Map(
          [
            ...shown,
            ...items.filter((item) =>
              settings.shopLook?.hotspots.some(
                (point) => point.product === item.id,
              ),
            ),
          ].map((item) => [item.id, item]),
        ).values(),
      ].map((product) =>
        toCard(product, settings, active, cats, locale, stock),
      ),
      active,
    },
  };
}
