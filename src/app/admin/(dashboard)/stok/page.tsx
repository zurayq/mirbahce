import { InventoryWorkspace, type Tile } from '@/components/admin/inventory-workspace';
import { rows } from '@/lib/db';
import type { Inventory } from '@/lib/stock';
import { adminPage } from '@/lib/security';
import { campaigns, categories, categoryTrail, products, publicPrice, publicSite } from '@/lib/store';

const packageCount = (value: string) => {
  const match = value.trim().match(/^(\d+)(?:\s+(?:adet|pcs|pieces?))?$/i);
  const size = match ? Number(match[1]) : 0;
  return size > 0 && size <= 100_000_000 ? size : null;
};

export default async function Page({ searchParams }: {
  searchParams: Promise<{ q?: string; category?: string; status?: string }>;
}) {
  await adminPage();
  const [items, cats, stock, query, settings, active, history, moves] = await Promise.all([
    products(true), categories(), rows<Inventory>('SELECT * FROM inventory'),
    searchParams, publicSite(), campaigns(),
    rows<{ id: string; created_at: string; restored_at: string | null; changes: number }>(
      'SELECT b.id,b.created_at,b.restored_at,COUNT(*) AS changes FROM price_batches b JOIN inventory_workspace_prices p ON p.batch_id=b.id GROUP BY b.id,b.created_at,b.restored_at ORDER BY b.created_at DESC LIMIT 30'),
    rows<{ id: number; product_id: string; variant: string; old_quantity: number | null; new_quantity: number | null; cause: string; created_at: string }>(
      'SELECT id,product_id,variant,old_quantity,new_quantity,cause,created_at FROM inventory_history ORDER BY id DESC LIMIT 30'),
  ]);
  const stockByKey = new Map(stock.map(item => [item.product_id + ':' + item.variant, item]));
  const tiles: Tile[] = items.filter(item => item.status !== 'archived' && !item.data.placeholder).flatMap(item => {
    const category = cats.find(cat => cat.id === item.categoryId);
    const ancestry = categoryTrail(cats, category).map(cat => cat.id);
    const variants = item.data.variants.length ? item.data.variants : [undefined];
    const data = item.data as typeof item.data & { packageSize?: number };
    const declaredPack = data.specs.find(spec => /^(paket adedi|paketteki adet)$/i.test(spec.label.tr));
    return variants.map(option => {
      const variant = option?.id ?? '';
      const key = variant ? item.id + ':' + variant : item.id;
      const inventory = stockByKey.get(item.id + ':' + variant);
      const price = option?.price ?? (variant ? null : item.price);
      const effective = publicPrice({ ...item, priceVisible: true }, { ...settings, showPrices: true }, active, cats, { variant: option });
      const pack = (option ?? data) as { packageSize?: number };
      return {
        key, id: item.id, variant, ancestry, category: category?.data.name.tr ?? '',
        name: data.name.tr, colour: option?.name.tr ?? '', sku: option?.sku || data.sku,
        image: option ? option.gallery?.find(photo => photo.src) : data.studio?.src ? data.studio : data.gallery.find(photo => photo.src),
        price, base: variant ? item.price : null,
        quantity: inventory?.quantity ?? null, tracking: Boolean(inventory?.tracking), exact: Boolean(inventory?.exact_public),
        threshold: inventory?.threshold ?? 0, pack: pack.packageSize ?? null,
        documentedPack: (option && data.packageSize) || (declaredPack ? packageCount(declaredPack.value.tr) : null),
        discount: effective && effective.final !== effective.base ? effective.final : null,
      };
    });
  });
  return <InventoryWorkspace tiles={tiles} categories={cats.map(cat => ({ id: cat.id, name: categoryTrail(cats, cat).map(item => item.data.name.tr).join(' / ') }))}
    currency={settings.currency} history={history} stockHistory={moves.map(move => {
      const tile = tiles.find(item => item.id === move.product_id && item.variant === move.variant);
      return { id: move.id, name: tile?.name ?? items.find(item => item.id === move.product_id)?.data.name.tr ?? 'Ürün',
        colour: tile?.colour ?? '', date: move.created_at, before: move.old_quantity, after: move.new_quantity, cause: move.cause };
    })} initial={{
      q: typeof query.q === 'string' ? query.q : '',
      category: typeof query.category === 'string' ? query.category : '',
      stock: typeof query.status === 'string' && ['unknown', 'configured', 'out', 'low', 'in'].includes(query.status) ? query.status : '',
    }} />;
}
