import { loc, type Category, type Locale, type Product } from './model';
import { normalizeSearch, publicSpecifications } from './public-product';

const aliases: Record<string, string> = {
  'bahce-mobilyalari': 'bahce mobilyasi dis mekan outdoor patio garden furniture',
  masa: 'masalar table tables',
  sandalye: 'sandalyeler chair chairs',
  setler: 'takim takimlar oturma grubu sofa set sets seating lounge',
  sezlong: 'sezlonglar sunbed lounger loungers',
  cadirlar: 'cadir cadirlar tente brandali tent tents gazebo canopy',
  pergolalar: 'pergola pergolas golgelik canopy',
  tabure: 'tabureler stool stools',
  'plastik-paletler': 'palet paletler pallet pallets',
  'cop-konteynerleri': 'cop kovasi atik konteyner dustbin waste bin bins',
};
const tokens = (value: string, locale: Locale) =>
  normalizeSearch(value, locale).match(/[\p{L}\p{N}]+/gu) ?? [];
const phrase = (value: string, locale: Locale) => tokens(value, locale).join(' ');
const queryWords = (value: string, locale: Locale) =>
  [...new Set(tokens(value.slice(0, 90), locale))].slice(0, 12);

function oneEdit(one: string, two: string) {
  if (Math.abs(one.length - two.length) > 1) return false;
  if (one.length > two.length) [one, two] = [two, one];
  let i = 0;
  while (i < one.length && one[i] === two[i]) i++;
  if (i === one.length) return two.length > i;
  if (one.length < two.length) return one.slice(i) === two.slice(i + 1);
  return one.slice(i + 1) === two.slice(i + 1) ||
    (one[i] === two[i + 1] && one[i + 1] === two[i] && one.slice(i + 2) === two.slice(i + 2));
}

type Field = { value: string; weight: number; typo?: boolean };
function rank(query: string, locale: Locale, fields: Field[]) {
  const words = queryWords(query, locale);
  if (!words.length) return 0;
  const compiled = fields.filter(row => row.value).map(row => ({
    ...row, words: tokens(row.value, locale),
  }));
  if (words.join('').length < 2) return 0;
  const needle = words.join(' ');
  let score = 0;
  for (const word of words) {
    let highest = 0;
    for (const row of compiled) {
      for (const term of row.words) {
        const hit = term === word ? row.weight :
          word.length >= 2 && term.startsWith(word) ? row.weight * 0.72 :
          word.length >= 4 && !/^\d+$/.test(word) && row.typo && !/\d/.test(word) &&
          !/\d/.test(term) && oneEdit(word, term) ? row.weight * 0.27 : 0;
        highest = Math.max(highest, hit);
      }
    }
    if (!highest) return null;
    score += highest;
  }
  // Reward deliberately typed model names above incidental matches in copy.
  for (const row of compiled) {
    const hay = row.words.join(' ');
    if (hay === needle) score += row.weight * 0.6;
    else if (words.length > 1 && (' ' + hay + ' ').includes(' ' + needle + ' ')) score += row.weight * 0.25;
  }
  return score;
}

export function catalogueSearch(query: string, locale: Locale, products: Product[], cats: Category[]) {
  const byId = new Map(cats.map(cat => [cat.id, cat]));
  const words = queryWords(query, locale);
  if (!words.length || words.join('').length < 2) return { products, categories: [] };
  const categoryFields = (cat: Category, weight: number): Field[] => [
    { value: loc(cat.data.name, locale), weight, typo: true },
    { value: cat.data.name.tr, weight: weight * 0.86, typo: true },
    { value: (aliases[cat.slug] ?? '') + ' ' + cat.slug, weight: weight * 0.72, typo: true },
  ];
  const sorted = <T extends { slug: string }>(rows: T[], scoreFor: (row: T) => number | null) =>
    rows.flatMap(row => {
      const score = scoreFor(row);
      return score === null ? [] : [{ row, score }];
    }).sort((a, b) => b.score - a.score).map(hit => hit.row);
  return {
    products: sorted(products.filter(product => !product.data.placeholder), item => {
      const data = item.data;
      const sku = phrase(data.sku, locale).replaceAll(' ', '');
      if (sku && sku === phrase(query, locale).replaceAll(' ', '')) return 2000;
      const fields: Field[] = [
        { value: loc(data.name, locale), weight: 100, typo: true },
        { value: data.name.tr, weight: 86, typo: true },
        { value: data.sku, weight: 110 },
        { value: item.slug, weight: 55 },
        { value: loc(data.short, locale), weight: 20 },
        ...publicSpecifications(data, locale).map(spec => ({ value: loc(spec.value, locale), weight: 34 })),
        ...data.variants.filter(v => v.published !== false).flatMap(v => [
          { value: loc(v.name, locale), weight: 65, typo: true },
          { value: v.name.tr, weight: 55, typo: true },
        ]),
      ];
      const category = item.categoryId ? byId.get(item.categoryId) : undefined;
      if (category) {
        fields.push(...categoryFields(category, 68));
        const parent = category.parentId ? byId.get(category.parentId) : undefined;
        if (parent) fields.push(...categoryFields(parent, 35));
      }
      return rank(query, locale, fields);
    }),
    categories: sorted(cats.filter(cat => !cat.data.placeholder), cat => rank(query, locale, categoryFields(cat, 100))),
  };
}
