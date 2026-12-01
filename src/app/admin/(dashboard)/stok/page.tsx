import { StockForm } from '@/components/admin/commerce';
import { Card, Button } from '@/components/admin/ui';
import { rows } from '@/lib/db';
import { hasTrackedStock, type Inventory } from '@/lib/stock';
import { adminPage } from '@/lib/security';
import { categories, products } from '@/lib/store';
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; category?: string; status?: string }>;
}) {
  await adminPage();
  const [items, cats, stock, query, history] = await Promise.all([
    products(true),
    categories(),
    rows<Inventory>('SELECT * FROM inventory'),
    searchParams,
    rows<{
      id: number;
      product_id: string;
      variant: string;
      old_quantity: number | null;
      new_quantity: number | null;
      cause: string;
      created_at: string;
    }>('SELECT * FROM inventory_history ORDER BY id DESC LIMIT 50'),
  ]);
  const lookup = new Map(
    stock.map((row) => [row.product_id + ':' + row.variant, row]),
  );
  const options = items
    .filter((item) => !query.category || item.categoryId === query.category)
    .flatMap((item) =>
      (item.data.variants.length
        ? item.data.variants
        : [{ id: '', name: { tr: '' } }]
      ).map((option) => ({
        item,
        option,
        stock: lookup.get(item.id + ':' + option.id),
      })),
    )
    .filter(
      (row) =>
        !query.q ||
        (row.item.data.name.tr + ' ' + row.option.name.tr)
          .toLocaleLowerCase('tr')
          .includes(String(query.q).slice(0, 100).toLocaleLowerCase('tr')),
    )
    .filter(
      ({ stock }) =>
        !query.status ||
        (query.status === 'disabled'
          ? !hasTrackedStock(stock)
          : hasTrackedStock(stock) &&
            (query.status === 'out'
              ? stock.quantity === 0
              : query.status === 'low'
                ? stock.quantity > 0 && stock.quantity <= stock.threshold
                : stock.quantity > stock.threshold)),
    );
  return (
    <section className="admin-stack">
      <div className="admin-heading">
        <h1>Stok Yönetimi</h1>
      </div>
      <Card>
        <form className="admin-search">
          <input aria-label="Ürün veya renk" name="q" defaultValue={query.q} />
          <select
            aria-label="Kategori"
            name="category"
            defaultValue={query.category}
          >
            <option value="">Tüm kategoriler</option>
            {cats.map((cat) => (
              <option value={cat.id} key={cat.id}>
                {cat.data.name.tr}
              </option>
            ))}
          </select>
          <select
            aria-label="Stok durumu"
            name="status"
            defaultValue={query.status}
          >
            <option value="">Tüm stok durumları</option>
            <option value="out">Stokta yok</option>
            <option value="low">Az stok</option>
            <option value="in">Stokta</option>
            <option value="disabled">Takip kapalı</option>
          </select>
          <Button type="submit">Filtrele</Button>
        </form>
      </Card>
      {options.map(({ item, option, stock }) => (
        <Card
          key={[
            item.id,
            option.id,
            stock?.quantity,
            stock?.tracking,
            stock?.threshold,
            stock?.exact_public,
          ].join(':')}
        >
          <details>
            <summary>
              <strong>{item.data.name.tr}</strong>
              {option.name.tr && ' · ' + option.name.tr} ·{' '}
              {stock?.quantity == null
                ? 'Stok yapılandırılmamış'
                : stock.tracking
                  ? stock.quantity
                  : 'Takip kapalı · ' + stock.quantity}
            </summary>
            <StockForm id={item.id} variant={option.id} stock={stock} />
          </details>
        </Card>
      ))}
      <Card>
        <h2>Son stok hareketleri</h2>
        {history.map((row) => (
          <p key={row.id}>
            {items.find((item) => item.id === row.product_id)?.data.name.tr ||
              row.product_id}{' '}
            {row.variant} · {row.old_quantity ?? '—'} →{' '}
            {row.new_quantity ?? '—'} · {row.cause}
          </p>
        ))}
      </Card>
    </section>
  );
}
