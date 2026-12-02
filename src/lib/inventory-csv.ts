import { parse } from 'csv-parse/sync';
import { normalizePrice } from './inventory-workspace';

export const columns = ['product_id', 'variant_id', 'product', 'colour', 'sku', 'price', 'quantity', 'package_size'] as const;
type RecordRow = Record<(typeof columns)[number], string>;

export function inventoryCsv(entries: RecordRow[]) {
  const escape = (value: string) => '"' + value.replace(/^[=+\-@\t\r\n]/, match => "'" + match).replaceAll('"', '""') + '"';
  return '\uFEFF' + [columns.join(','), ...entries.map(row => columns.map(name => escape(row[name])).join(','))].join('\r\n');
}

function optionalNumber(value: string, minimum: number, error: Error) {
  if (!value) return undefined;
  if (value === 'CLEAR') return null;
  if (!/^\d{1,9}$/.test(value) || Number(value) < minimum || Number(value) > 100_000_000) throw error;
  return Number(value);
}

export function inventoryCsvChanges(source: string, saved: Map<string, { tracking: boolean; parentOnly?: boolean }>) {
  const lines = parse(source, { bom: true, trim: true, skip_empty_lines: true, max_record_size: 4096 }) as string[][];
  const header = lines.shift();
  if (header?.join(',') !== columns.join(',') || lines.length > 1500)
    throw new Error('Sütun başlıkları veya satır sayısı geçersiz. İndirilen CSV şablonunu kullanın.');
  const seen = new Set<string>();
  return lines.flatMap((line, index) => {
    const [id, variant, , , , priceValue, quantityValue, packageValue] = line;
    const key = variant ? id + ':' + variant : id;
    const original = saved.get(key);
    const error = new Error('CSV satırı ' + (index + 2) + ' geçersiz.');
    if (!original || seen.has(key)) throw error;
    seen.add(key);
    const price = !priceValue ? undefined : priceValue === 'CLEAR' ? null : normalizePrice(priceValue);
    if (price === null && priceValue !== 'CLEAR') throw error;
    const quantity = optionalNumber(quantityValue, 0, error);
    const pack = optionalNumber(packageValue, 1, error);
    if ((original.tracking && quantity === null) || (original.parentOnly && (quantity !== undefined || pack !== undefined))) throw error;
    const data = {
      ...(price !== undefined && { price }),
      ...(quantity !== undefined && { quantity }),
      ...(pack !== undefined && { pack }),
    };
    return Object.keys(data).length ? [{ key, data }] : [];
  });
}
