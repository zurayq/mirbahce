import type { Card } from '@/components/showroom';
import type { Asset, Category, Locale } from './model';
import { isLegacyPhotoPath } from './product-photos';

export const homeLabels = {
  tr: { gardenSets: 'Bahçe Takımları', viewCategory: 'Tüm ürünleri gör', shortcuts: 'Ürün kategorileri', featured: 'Öne Çıkan Ürünler', explore: 'Tümünü keşfet', previous: 'Önceki ürünler', next: 'Sonraki ürünler', directions: 'Yol tarifi al', map: 'Konum haritası' },
  en: { gardenSets: 'Garden sets', viewCategory: 'View all products', shortcuts: 'Shop by category', featured: 'Featured Products', explore: 'Explore all', previous: 'Previous products', next: 'Next products', directions: 'Get directions', map: 'Location map' },
  ar: { gardenSets: 'أطقم الحدائق', viewCategory: 'عرض جميع المنتجات', shortcuts: 'تسوق حسب الفئة', featured: 'المنتجات المميزة', explore: 'اكتشف الكل', previous: 'المنتجات السابقة', next: 'المنتجات التالية', directions: 'الاتجاهات', map: 'خريطة الموقع' },
  ru: { gardenSets: 'Садовые комплекты', viewCategory: 'Смотреть все товары', shortcuts: 'Категории товаров', featured: 'Избранные товары', explore: 'Смотреть все', previous: 'Предыдущие товары', next: 'Следующие товары', directions: 'Проложить маршрут', map: 'Карта расположения' },
} satisfies Record<Locale, Record<string, string>>;

const order = ['bahce-mobilyalari', 'cadirlar', 'pergolalar', 'plastik-paletler', 'plastik-urunler'];
const illustrated = new Set(['bahce-mobilyalari', 'cadirlar', 'plastik-paletler', 'plastik-urunler', 'sandalye', 'masa', 'setler', 'sezlong', 'tabure']);

export function shortcutIllustration(category: Category): Asset | undefined {
  if (category.data.shortcutImage?.src && !isLegacyPhotoPath(category.data.shortcutImage.src)) return category.data.shortcutImage;
  if (illustrated.has(category.slug)) return {
    src: '/assets/categories/shortcut-' + category.slug + '.webp',
    alt: category.data.name,
  };
}

export function primaryCategories(cats: Category[]) {
  return cats.filter(cat => !cats.some(parent => parent.id === cat.parentId))
    .sort((a, b) => (order.includes(a.slug) ? order.indexOf(a.slug) : order.length)
      - (order.includes(b.slug) ? order.indexOf(b.slug) : order.length));
}

export function populatedCategories(cats: Category[], cards: Pick<Card, 'categoryId' | 'placeholder'>[]) {
  const populated = new Set(cards.filter(card => !card.placeholder).map(card => card.categoryId));
  for (let pass = 0; pass < cats.length; pass++) {
    for (const cat of cats) if (populated.has(cat.id) && cat.parentId) populated.add(cat.parentId);
  }
  return cats.filter(cat => populated.has(cat.id));
}

export type NavigationCard = Pick<Card, 'slug' | 'name' | 'categoryId' | 'placeholder' | 'gallery' | 'lifestyle'>;

export function categoryCards<T extends NavigationCard>(cat: Category, cats: Category[], cards: T[]) {
  const ids = new Set([cat.id]);
  for (let pass = 0; pass < cats.length; pass++) {
    for (const child of cats) if (child.parentId && ids.has(child.parentId)) ids.add(child.id);
  }
  return cards.filter(card => card.categoryId && ids.has(card.categoryId) && !card.placeholder);
}

export function featuredCards(cards: Card[], ids: string[], cats: Category[]) {
  const eligible = cards.filter(card => !card.placeholder && card.gallery[0]?.src);
  const curated = [...new Set(ids)].flatMap(id => eligible.filter(card => card.id === id));
  const selected = curated.length ? curated : eligible.filter(card => card.featured);
  const root = (card: Card) => {
    let cat = cats.find(item => item.id === card.categoryId);
    for (let i = 0; cat?.parentId && i < cats.length; i++) {
      const parent = cats.find(item => item.id === cat?.parentId);
      if (!parent) break;
      cat = parent;
    }
    return cat?.id;
  };
  const remaining = eligible.filter(card => !selected.includes(card));
  const usedCategories = new Set(selected.map(root));
  for (const card of remaining) {
    if (selected.length >= 8) break;
    const id = root(card);
    if (usedCategories.has(id)) continue;
    selected.push(card);
    usedCategories.add(id);
  }
  return [...selected, ...remaining.filter(card => !selected.includes(card)).slice(0, Math.max(0, 8 - selected.length))];
}
