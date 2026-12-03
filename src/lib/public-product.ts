import { loc, type Locale, type Product } from './model';

const sourceLabel = /^(source|kaynak|источник|المصدر)(?:\s*[:：])?$|source\s*(photo|image|file)|catalogue?\s+source|katalog\s+kaynağı|kaynak\s*(fotoğraf|görsel|dosya)|исходн|источник каталога|الصورة الأصلية|مصدر الكتالوج/i;
const sourceFile = /\.(pdf|jpe?g|png|webp)(?:$|[,\s])/i;

export function publicSpecifications(data: Product['data'], locale: Locale) {
  return data.specs.filter((spec) =>
    loc(spec.label, locale)?.trim() && loc(spec.value, locale)?.trim() &&
    !Object.values(spec.label).some(label => sourceLabel.test(label?.trim() ?? '')) &&
    !Object.values(spec.value).some(value => sourceFile.test(value?.trim() ?? '')),
  );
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
