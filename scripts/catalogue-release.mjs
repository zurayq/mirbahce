import { access, readFile } from 'node:fs/promises';

const oldPm307 = '/assets/catalogue-staging/pm307-premium-table/dark-green/';
const verifiedPm307 = '/assets/catalogue-staging/pm307-premium-table/dark-green-verified/';
export const categoryNamesRu = {
  'bahce-mobilyalari': 'Садовая мебель', 'plastik-paletler': 'Пластиковые поддоны',
  'cop-konteynerleri': 'Контейнеры для отходов', pergolalar: 'Перголы', cadirlar: 'Тенты',
  'plastik-urunler': 'Пластиковые изделия', masa: 'Столы', 'pedalli-cop-kovalari': 'Контейнеры с педалью',
  sandalye: 'Стулья', setler: 'Комплекты мебели', sezlong: 'Шезлонги',
  'standart-plastik-paletler': 'Стандартные пластиковые поддоны', tabure: 'Табуреты',
  'tekerlekli-konteynerler': 'Контейнеры на колёсах', 'tekyon-paletler': 'Однооборотные поддоны',
};
const descriptionsRu = {
  'bahce-mobilyalari': 'Комплекты мебели, столы и стулья для садов, балконов и террас в Анкаре.',
  'plastik-paletler': 'Пластиковые поддоны для хранения и перевозки.',
  'cop-konteynerleri': 'Контейнеры на колёсах и мусорные контейнеры с педалью.',
};
const languageCodes = ['tr', 'en', 'ar', 'ru'];
function completeMatching(target, source) {
  if (target?.tr && target.tr === source.tr) {
    for (const code of languageCodes) if (source[code]) target[code] ||= source[code];
  }
}
const populatedCopy = {
  cadirlar: {
    tr: 'Açık alanlar, etkinlikler ve geçici kullanım için çadır ve tente seçenekleri.',
    en: 'Tents and canopies for outdoor spaces, events and temporary use.',
    ar: 'خيام ومظلات للمساحات الخارجية والفعاليات والاستخدام المؤقت.',
    ru: 'Шатры и тенты для открытых площадок, мероприятий и временного использования.',
  },
  'plastik-urunler': {
    tr: 'Depolama ve taşıma için delikli plastik kasa seçenekleri.',
    en: 'Perforated plastic crates for storage and transport.',
    ar: 'صناديق بلاستيكية مثقبة للتخزين والنقل.',
    ru: 'Перфорированные пластиковые ящики для хранения и перевозки.',
  },
};

export function correctCategory(slug, data, populated) {
  if (!Object.hasOwn(categoryNamesRu, slug)) return data;
  const next = structuredClone(data);
  const name = categoryNamesRu[slug];
  next.name.ru ||= name;
  if (populated && populatedCopy[slug] && next.placeholder &&
    next.description.tr === 'Kategori hazırlık aşamasında.') {
    next.description = { ...populatedCopy[slug] };
    next.placeholder = false;
  }
  if (descriptionsRu[slug] && next.description.tr) next.description.ru ||= descriptionsRu[slug];
  if (next.image?.alt?.tr) next.image.alt.ru ||= name;
  if (next.navImage?.alt?.tr) next.navImage.alt.ru ||= name;
  if (next.shortcutImage?.alt?.tr) next.shortcutImage.alt.ru ||= name;
  if (next.seo?.title && next.name.ru) next.seo.title.ru ||= next.name.ru;
  if (next.seo?.description && next.description.ru) next.seo.description.ru ||= next.description.ru;
  for (const image of [next.image, next.navImage, next.shortcutImage]) completeMatching(image?.alt, next.name);
  completeMatching(next.seo?.title, next.name);
  completeMatching(next.seo?.description, next.description);
  return next;
}

export function correctProduct(slug, data) {
  if (slug !== 'pm307-premium-table') return data;
  return JSON.parse(JSON.stringify(data).replaceAll(oldPm307, verifiedPm307));
}
const json = value => typeof value === 'string' ? JSON.parse(value) : value;
export async function applyCatalogueRelease(connection) {
  const [stocked] = await connection.query("SELECT DISTINCT category_id FROM products WHERE status='published' AND category_id IS NOT NULL");
  const populated = new Set(stocked.map(row => row.category_id));
  const [categories] = await connection.query('SELECT id,slug,data FROM categories ORDER BY id FOR UPDATE');
  for (const category of categories) {
    const old = json(category.data);
    const data = correctCategory(category.slug, old, populated.has(category.id));
    if (JSON.stringify(old) !== JSON.stringify(data))
      await connection.execute('UPDATE categories SET data=? WHERE id=?', [JSON.stringify(data), category.id]);
  }
  const [[product]] = await connection.query("SELECT id,slug,data FROM products WHERE slug='pm307-premium-table' FOR UPDATE");
  if (product) {
    const old = json(product.data);
    const data = correctProduct(product.slug, old);
    if (JSON.stringify(data) !== JSON.stringify(old))
      await connection.execute('UPDATE products SET data=? WHERE id=?', [JSON.stringify(data), product.id]);
  }
}

export async function auditCatalogueAssets(categories, products) {
  const photos = new Map();
  function visit(value, context) {
    if (typeof value === 'string' && /^\/(assets|seed|media)\//.test(value)) {
      if (!/^\/(assets|seed)\/[\w./-]+$/.test(value) || value.includes('..'))
        throw new Error('Non-portable catalogue image ' + context + ': ' + value);
      photos.set(value, context);
    } else if (value && typeof value === 'object') {
      for (const [key, child] of Object.entries(value)) visit(child, context + '.' + key);
    }
  }
  for (const row of [...categories, ...products]) visit(row.data, row.slug);
  for (const row of products) {
    for (const variant of row.data.variants || []) {
      for (const src of [variant.gallery?.[0]?.src, variant.lifestyle?.src]) {
        if (!/^\/assets\/catalogue-staging\/[a-z0-9-]+\/[a-z0-9-]+\/(studio|lifestyle)\.webp$/.test(src ?? ''))
          throw new Error('Invalid curated variant photo ' + row.slug + '/' + variant.id);
      }
    }
  }
  const missing = [];
  await Promise.all([...photos].map(async ([src, context]) => {
    try { await access(new URL('../public' + src, import.meta.url)); }
    catch { missing.push(context + ': ' + src); }
  }));
  if (missing.length) throw new Error('Missing catalogue files:\n' + missing.sort().join('\n'));
  return photos.size;
}

export async function checkReleaseCatalogue() {
  const load = async path => JSON.parse(await readFile(new URL('../data/catalogue/' + path, import.meta.url), 'utf8'));
  const [categories, products] = await Promise.all([load('categories.json'), load('products.json')]);
  return { categories: categories.length, products: products.length, paths: await auditCatalogueAssets(categories, products) };
}
