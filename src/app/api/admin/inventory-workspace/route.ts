import { randomUUID } from 'node:crypto';
import { execute, json, rows, transaction } from '@/lib/db';
import { lockCommerce } from '@/lib/commerce';
import { bodyJson, errorResponse, HttpError, requireAdmin } from '@/lib/security';
import type { Product } from '@/lib/model';
import type { Inventory } from '@/lib/stock';
import { normalizePrice, workspaceAction, type WorkspaceChange } from '@/lib/inventory-workspace';
import { adminActivity } from '@/lib/admin-activity';

type ProductData = Product['data'] & { packageSize?: number };
type PriceRecord = { product_id: string; variant: string; old_price: string | null; new_price: string | null };
const normalized = (value?: string | null) => value == null ? null : normalizePrice(value);

export async function POST(request: Request) {
  try {
    const admin = await requireAdmin(request);
    const input = workspaceAction.parse(await bodyJson(request));
    await transaction(async cx => {
      await lockCommerce(cx);
      let batch: string | null = null;
      let changes: WorkspaceChange[];
      if (input.action === 'restore') {
        const [journal] = await rows<{ restored_at: string | null }>(
          'SELECT restored_at FROM price_batches WHERE id=? FOR UPDATE', [input.id], cx);
        if (!journal || journal.restored_at) throw new HttpError(409, 'Bu kayıt geri alınamıyor.');
        const entries = await rows<PriceRecord>(
          'SELECT * FROM inventory_workspace_prices WHERE batch_id=? ORDER BY product_id,variant', [input.id], cx);
        if (!entries.length) throw new HttpError(404, 'Fiyat kaydı bulunamadı.');
        changes = entries.map(entry => ({
          id: entry.product_id, variant: entry.variant,
          price: { before: entry.new_price, after: entry.old_price },
        }));
      } else {
        changes = input.changes;
        if (changes.some(change => change.price)) {
          batch = randomUUID();
          await execute('INSERT INTO price_batches (id,admin_id) VALUES (?,?)', [batch, admin.id], cx);
        }
      }
      const grouped = new Map<string, WorkspaceChange[]>();
      const seen = new Set<string>();
      for (const change of changes) {
        const key = change.id + ':' + change.variant;
        if (seen.has(key)) throw new HttpError(400, 'Aynı kayıt birden fazla kez gönderildi.');
        seen.add(key);
        const group = grouped.get(change.id) || [];
        group.push(change);
        grouped.set(change.id, group);
      }
      for (const productId of [...grouped.keys()].sort()) {
        const [record] = await rows<{ data: unknown; price: string | null; discount_price: string | null }>(
          'SELECT data,price,discount_price FROM products WHERE id=? FOR UPDATE', [productId], cx);
        if (!record) throw new HttpError(404, 'Ürün bulunamadı.');
        const data = json<ProductData>(record.data);
        const originalBase = normalized(record.price);
        let base = originalBase;
        for (const change of grouped.get(productId)!) {
          const option = data.variants.find(item => item.id === change.variant);
          if ((change.variant && !option) || (!change.variant && data.variants.length && change.stock))
            throw new HttpError(409, 'Varyant artık bu üründe bulunmuyor.');
          if (change.price) {
            const { before, after, inherited } = change.price;
            const current = option ? normalized(option.price) : originalBase;
            if (current !== normalized(before) || (inherited !== undefined && inherited !== originalBase))
              throw new HttpError(409, 'Fiyat değişti. Son fiyatları görmek için sayfayı yenileyin.');
            const price = normalized(after);
            if (option) {
              if (price === null) delete option.price;
              else option.price = price;
            } else {
              if (record.discount_price !== null && (price === null || Number(record.discount_price) >= Number(price)))
                throw new HttpError(409, 'Önce ürünün mevcut indirimli fiyatını güncelleyin.');
              base = price;
            }
            if (batch)
              await execute('INSERT INTO inventory_workspace_prices VALUES (?,?,?,?,?)', [batch, productId, change.variant, current, price], cx);
          }
          if (change.pack) {
            const target = (option ?? data) as { packageSize?: number };
            if ((target.packageSize ?? null) !== change.pack.before)
              throw new HttpError(409, 'Paket adedi değişti. Sayfayı yenileyin.');
            if (change.pack.after === null) delete target.packageSize;
            else target.packageSize = change.pack.after;
          }
          if (change.stock) {
            const stock = change.stock;
            const [current] = await rows<Inventory>(
              'SELECT * FROM inventory WHERE product_id=? AND variant=? FOR UPDATE', [productId, change.variant], cx);
            const quantity = current?.quantity ?? null;
            if (quantity !== stock.before || (current?.threshold ?? 0) !== stock.baseline.threshold
              || Boolean(current?.tracking) !== stock.baseline.tracking || Boolean(current?.exact_public) !== stock.baseline.exact)
              throw new HttpError(409, 'Stok değişti. Son kayıtları görmek için sayfayı yenileyin.');
            if (stock.tracking && stock.after === null) throw new HttpError(400, 'Stok takibi için adet girin.');
            if (quantity !== null && stock.after === null) {
              const [open] = await rows(
                "SELECT h.id FROM inventory_history h JOIN commerce_orders o ON o.id=h.order_id WHERE h.product_id=? AND h.variant=? AND h.cause IN ('accepted','reserved') AND o.status IN ('pending','accepted','preparing','ready','dispatched') LIMIT 1",
                [productId, change.variant], cx);
              if (open) throw new HttpError(409, 'Açık sipariş varken stok adedi temizlenemez.');
            }
            const values = [stock.after, stock.threshold, stock.tracking, stock.exact];
            await execute(
              'INSERT INTO inventory (product_id,variant,quantity,threshold,tracking,exact_public) VALUES (?,?,?,?,?,?) ON DUPLICATE KEY UPDATE quantity=?,threshold=?,tracking=?,exact_public=?',
              [productId, change.variant, ...values, ...values], cx);
            if (quantity !== stock.after)
              await execute(
                "INSERT INTO inventory_history (product_id,variant,old_quantity,new_quantity,cause,admin_id) VALUES (?,?,?,?,'manual',?)",
                [productId, change.variant, quantity, stock.after, admin.id], cx);
          }
        }
        if (grouped.get(productId)!.some(change => change.price || change.pack))
          await execute('UPDATE products SET data=?,price=? WHERE id=?', [JSON.stringify(data), base, productId], cx);
      }
      if (input.action === 'restore')
        await execute('UPDATE price_batches SET restored_at=UTC_TIMESTAMP(3) WHERE id=?', [input.id], cx);
      await adminActivity(admin.id, input.action === 'restore' ? 'inventory-restore' : 'inventory-batch', input.action === 'restore' ? input.id : batch, cx);
    });
    return Response.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}
