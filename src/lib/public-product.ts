import { loc, type Locale, type Product, type Translated } from './model';

const sourceLabel = /^(source|kaynak|источник|المصدر)(?:\s*[:：])?$|source\s*(photo|image|file)|catalogue?\s+source|katalog\s+kaynağı|kaynak\s*(fotoğraf|görsel|dosya)|исходн|источник каталога|الصورة الأصلية|مصدر الكتالوج/i;
const sourceFile = /\.(pdf|jpe?g|png|webp)(?:$|[,\s])/i;

// Keep the stored values and their published order; grouped sizes are not
// assumed to follow a universal width/depth/height convention.
const dimensionLabels = new Set([
  'dimensions', 'product dimensions', 'table dimensions', 'top dimensions', 'size',
  'height', 'seat height', 'width', 'depth', 'length', 'diameter',
  'boyut', 'boyutlar', 'ölçü', 'ölçüler', 'ürün ölçüsü', 'ürün ölçüleri', 'masa ölçüleri',
  'tabla ölçüleri', 'yükseklik', 'oturma yüksekliği', 'genişlik', 'en', 'derinlik',
  'uzunluk', 'boy', 'çap',
  'الأبعاد', 'أبعاد المنتج', 'أبعاد الطاولة', 'أبعاد السطح', 'الارتفاع', 'العرض',
  'العمق', 'الطول', 'القطر',
  'размеры', 'размеры товара', 'размеры стола', 'размеры столешницы',
  'высота', 'ширина', 'глубина', 'длина', 'диаметр',
]);
export function isDimensionSpec(spec: { label: Translated }) {
  return Object.entries(spec.label).some(([language, label]) =>
    dimensionLabels.has(label.normalize('NFKC').trim().toLocaleLowerCase(language)),
  );
}

// Customer-facing attributes are opt-in by kind. Keep warehouse counts,
// SKUs, shipping capacities, and source material in the admin record only.
const brandLabels = new Set([
  'brand', 'manufacturer', 'manufacturer brand', 'marka', 'üretici', 'üretici markası',
  'الشركة المصنعة', 'العلامة التجارية', 'производитель', 'марка производителя', 'бренд',
]);
const buyerLabels = new Set([
  ...brandLabels,
  'material', 'materials', 'construction', 'tabletop', 'finish', 'weight',
  'colour', 'color', 'available colours', 'available colors', 'canopy and fabric colour',
  'set contents', 'set configuration', 'load capacity', 'chair load capacity', 'seat load capacity',
  'malzeme', 'malzemeler', 'yapı', 'masa tablası', 'yüzey', 'ağırlık', 'renk', 'mevcut renkler',
  'tente ve kumaş rengi', 'takım içeriği', 'taşıma kapasitesi', 'sandalye taşıma kapasitesi', 'oturma kapasitesi',
  'المادة', 'المواد', 'التركيب', 'سطح الطاولة', 'الوزن', 'اللون', 'الألوان المتاحة',
  'لون المظلة والقماش', 'محتويات الطقم', 'تكوين الطقم', 'سعة التحميل', 'سعة تحميل الكرسي', 'قدرة تحميل المقعد',
  'материал', 'материалы', 'конструкция', 'столешница', 'вес', 'цвет', 'доступные цвета',
  'цвет тента и ткани', 'состав комплекта', 'допустимая нагрузка', 'нагрузка на стул', 'нагрузка на сиденье',
]);

const matchesLabel = (label: Translated, allowed: Set<string>) => Object.entries(label)
  .some(([language, value]) => allowed.has(value.normalize('NFKC').trim().toLocaleLowerCase(language)));

export function publicSpecifications(data: Product['data'], locale: Locale) {
  const specs = data.specs.filter((spec) =>
    loc(spec.label, locale)?.trim() && loc(spec.value, locale)?.trim() &&
    (isDimensionSpec(spec) || matchesLabel(spec.label, buyerLabels)) &&
    !Object.values(spec.label).some(label => sourceLabel.test(label?.trim() ?? '')) &&
    !Object.values(spec.value).some(value => sourceFile.test(value?.trim() ?? '')),
  );
  const brand = data.google?.brand?.trim();
  if (brand && !specs.some(spec => matchesLabel(spec.label, brandLabels))) {
    specs.push({
      label: { tr: 'Marka', en: 'Brand', ar: 'العلامة التجارية', ru: 'Бренд' },
      value: { tr: brand, en: brand, ar: brand, ru: brand },
    });
  }
  return specs;
}

export function normalizeSearch(value: string | undefined, locale: Locale) {
  return (value ?? '').toLocaleLowerCase(locale).normalize('NFD')
    .replace(/\p{M}/gu, '').replaceAll('ı', 'i');
}

export function productMatches(data: Product['data'], words: string[], locale: Locale) {
  if (!words.length) return true;
  const searchText = normalizeSearch([
    loc(data.name, locale), data.name.tr, data.sku, loc(data.short, locale),
    ...publicSpecifications(data, locale).flatMap(spec => [loc(spec.label, locale), loc(spec.value, locale)]),
  ].join(' '), locale);
  return words.every(word => searchText.includes(word));
}
