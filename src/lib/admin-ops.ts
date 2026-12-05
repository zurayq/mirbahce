import { randomUUID, createHash } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import Decimal from 'decimal.js';
import { z } from 'zod';
import type { PoolConnection } from 'mysql2/promise';
import { execute, rows, transaction, json } from './db';
import {
  campaignSchema,
  categorySchema,
  id,
  priceSchema,
  productSchema,
  redirectSchema,
  requestStatus,
  siteSchema,
  text,
  type PriceBatch,
  type PriceChange,
  type PriceInput,
  type RequestRow,
  type RequestItem,
  type RedirectRule,
} from './model';
import { hashPassword, HttpError, verifyPassword } from './security';
import { notify } from './requests';
import { siteScopes } from './site-update';
import type { Site } from './model';

export async function requests(
  query = '',
  status = '',
  offset = 0,
): Promise<RequestRow[]> {
  const params: (string | number)[] = [];
  const conditions: string[] = [];
  if (query) {
    const search = '%' + query.replace(/[!%_]/g, (match) => '!' + match) + '%';
    conditions.push(
      "(r.id LIKE ? ESCAPE '!' OR r.name LIKE ? ESCAPE '!' OR r.company LIKE ? ESCAPE '!' OR r.phone LIKE ? ESCAPE '!' OR r.email LIKE ? ESCAPE '!')",
    );
    params.push(search, search, search, search, search);
  }
  if (requestStatus.safeParse(status).success) {
    conditions.push('r.status=?');
    params.push(status);
  }
  const list = await rows<Omit<RequestRow, 'items'>>(
    'SELECT r.id,r.name,r.company,r.phone,r.email,r.message,r.status,r.notes,r.notification,r.created_at AS createdAt FROM requests r ' +
      (conditions.length ? 'WHERE ' + conditions.join(' AND ') : '') +
      ' ORDER BY created_at DESC LIMIT 25 OFFSET ?',
    [...params, offset],
  );
  if (!list.length) return [];
  const items = await rows<RequestItem & { requestId: string }>(
    'SELECT request_id AS requestId,name,slug,variant,quantity FROM request_items WHERE request_id IN (' +
      marks(list) +
      ') ORDER BY position',
    list.map((row) => row.id),
  );
  return list.map((row) => ({
    ...row,
    items: items
      .filter((item) => item.requestId === row.id)
      .map(({ name, slug, variant, quantity }) => ({
        name,
        slug,
        variant,
        quantity,
      })),
  }));
}
export async function stats() {
  const [result] = await rows<{
    products: number;
    categories: number;
    requests: number;
    campaigns: number;
  }>(
    'SELECT (SELECT COUNT(*) FROM products) products,(SELECT COUNT(*) FROM categories) categories,(SELECT COUNT(*) FROM requests) requests,' +
      '(SELECT COUNT(*) FROM campaigns WHERE enabled=1 AND starts_at<=UTC_TIMESTAMP() AND ends_at>UTC_TIMESTAMP()) campaigns',
  );
  return result;
}
export const priceBatches = () =>
  rows<PriceBatch>(
    'SELECT b.id,b.created_at AS createdAt,b.restored_at AS restoredAt,(SELECT COUNT(*) FROM price_changes c WHERE c.batch_id=b.id) changes FROM price_batches b WHERE EXISTS (SELECT 1 FROM price_changes c WHERE c.batch_id=b.id) ORDER BY b.created_at DESC LIMIT 50',
  );
const marks = (values: unknown[]) => values.map(() => '?').join(',');
const databaseDate = (iso: string) => iso.slice(0, 19).replace('T', ' ');
const requireOne = (count: number) => {
  if (!count) throw new HttpError(404, 'Kayıt bulunamadı.');
};
const decimal = (value: string | null) =>
  value === null ? null : new Decimal(value).toFixed(2);
const lockSite = (cx: PoolConnection) =>
  rows('SELECT id FROM site WHERE id=1 FOR UPDATE', [], cx);
const priceLimit = new Decimal('9999999999.99');

async function checkMedia(data: unknown, cx: PoolConnection) {
  const matches = [
    ...new Set(
      [...JSON.stringify(data).matchAll(/"\/media\/([a-f0-9-]{36})"/g)].map(
        (match) => match[1],
      ),
    ),
  ];
  if (!matches.length) return;
  const found = await rows(
    'SELECT id FROM media WHERE id IN (' + marks(matches) + ')',
    matches,
    cx,
  );
  if (found.length !== matches.length)
    throw new HttpError(
      409,
      'Bir görsel kütüphaneden kaldırılmış. Görseli yeniden seçin.',
    );
}

async function computeChanges(input: PriceInput, cx?: PoolConnection) {
  const amount = new Decimal(input.amount);
  if (
    amount.lte(0) ||
    (input.kind === 'percentage' &&
      input.direction === 'decrease' &&
      amount.gt(100))
  )
    throw new HttpError(400, 'Geçerli bir değişiklik tutarı girin.');
  if (input.scope !== 'all' && !input.ids.length)
    throw new HttpError(400, 'Ürün veya kategori seçin.');
  const selected = new Set(input.ids);
  if (input.scope === 'categories') {
    const cats = await rows<{ id: string; parent_id: string | null }>(
      'SELECT id,parent_id FROM categories',
      [],
      cx,
    );
    for (let pass = 0; pass < cats.length; pass++) {
      const size = selected.size;
      for (const cat of cats)
        if (cat.parent_id && selected.has(cat.parent_id)) selected.add(cat.id);
      if (size === selected.size) break;
    }
  }
  const ids = [...selected];
  const filter =
    input.scope === 'all'
      ? ''
      : ' AND ' +
        (input.scope === 'categories' ? 'category_id' : 'id') +
        ' IN (' +
        marks(ids) +
        ')';
  const results = await rows<{
    id: string;
    slug: string;
    data: unknown;
    price: string;
    discount_price: string | null;
  }>(
    'SELECT id,slug,data,price,discount_price FROM products WHERE price IS NOT NULL' +
      filter +
      ' ORDER BY id' +
      (cx ? ' FOR UPDATE' : ''),
    input.scope === 'all' ? [] : ids,
    cx,
  );
  const signed = input.direction === 'increase' ? amount : amount.negated();
  const adjust = (value: string) => {
    const old = new Decimal(value);
    const next = Decimal.max(
      0,
      input.kind === 'fixed'
        ? old.plus(signed)
        : old.times(new Decimal(1).plus(signed.div(100))),
    );
    if (next.gt(priceLimit))
      throw new HttpError(400, 'Sonuç izin verilen fiyat aralığını aşıyor.');
    return next.toFixed(2, Decimal.ROUND_HALF_UP);
  };
  const changes = results
    .map((row): PriceChange => {
      const next = adjust(row.price);
      const discount =
        row.discount_price === null ? null : adjust(row.discount_price);
      return {
        id: row.id,
        slug: row.slug,
        name: json<{ name: { tr: string } }>(row.data).name.tr,
        old: row.price,
        next,
        oldDiscount: row.discount_price,
        nextDiscount: discount === next ? null : discount,
      };
    })
    .filter(
      (row) => row.old !== row.next || row.oldDiscount !== row.nextDiscount,
    );
  return {
    changes,
    fingerprint: createHash('sha256')
      .update(JSON.stringify(changes))
      .digest('hex'),
  };
}
async function applyPrices(
  input: PriceInput,
  expected: string,
  adminId: string,
) {
  return transaction(async (cx) => {
    await lockSite(cx);
    const { changes, fingerprint } = await computeChanges(input, cx);
    if (!changes.length || fingerprint !== expected)
      throw new HttpError(
        409,
        'Fiyatlar değişti veya işlem boş. Önizlemeyi yenileyin.',
      );
    const batch = randomUUID();
    await execute(
      'INSERT INTO price_batches (id,admin_id) VALUES (?,?)',
      [batch, adminId],
      cx,
    );
    for (const change of changes) {
      await execute(
        'UPDATE products SET price=?,discount_price=? WHERE id=?',
        [change.next, change.nextDiscount, change.id],
        cx,
      );
      await execute(
        'INSERT INTO price_changes (batch_id,product_id,product_slug,old_price,new_price,old_discount,new_discount) VALUES (?,?,?,?,?,?,?)',
        [
          batch,
          change.id,
          change.slug,
          change.old,
          change.next,
          change.oldDiscount,
          change.nextDiscount,
        ],
        cx,
      );
    }
    return { id: batch, count: changes.length };
  });
}
async function restorePrices(batch: string) {
  return transaction(async (cx) => {
    await lockSite(cx);
    const [record] = await rows<{ restored_at: string | null }>(
      'SELECT restored_at FROM price_batches WHERE id=? FOR UPDATE',
      [batch],
      cx,
    );
    if (!record || record.restored_at)
      throw new HttpError(409, 'Bu değişiklik geri alınamaz.');
    const changes = await rows<{
      product_id: string;
      old_price: string;
      new_price: string;
      old_discount: string | null;
      new_discount: string | null;
      current_price: string | null;
      current_discount: string | null;
    }>(
      'SELECT c.*,p.price AS current_price,p.discount_price AS current_discount FROM price_changes c LEFT JOIN products p ON p.id=c.product_id WHERE c.batch_id=? ORDER BY c.product_id FOR UPDATE',
      [batch],
      cx,
    );
    if (
      changes.some(
        (change) =>
          change.current_price !== change.new_price ||
          change.current_discount !== change.new_discount,
      )
    )
      throw new HttpError(
        409,
        'Bazı ürünler değişmiş. Sonraki fiyat işlemlerini önce geri alın.',
      );
    for (const change of changes)
      await execute(
        'UPDATE products SET price=?,discount_price=? WHERE id=?',
        [change.old_price, change.old_discount, change.product_id],
        cx,
      );
    await execute(
      'UPDATE price_batches SET restored_at=UTC_TIMESTAMP(3) WHERE id=?',
      [batch],
      cx,
    );
    return { count: changes.length };
  });
}
export async function mutate(action: string, raw: unknown, adminId: string) {
  if (action === 'prices-preview')
    return computeChanges(priceSchema.parse(raw));
  if (action === 'prices-apply') {
    const data = z
      .object({
        adjustment: priceSchema,
        fingerprint: z.string().regex(/^[a-f0-9]{64}$/),
      })
      .parse(raw);
    return applyPrices(data.adjustment, data.fingerprint, adminId);
  }
  if (action === 'prices-restore')
    return restorePrices(z.object({ id }).parse(raw).id);
  if (action === 'request-retry') return notify(z.object({ id }).parse(raw).id);
  return transaction(async (cx) => {
    await lockSite(cx);
    switch (action) {
      case 'price-visibility': {
        const value = z
          .object({ id: id.optional(), showPrices: z.boolean() })
          .parse(raw);
        if (value.id)
          requireOne(
            (
              await execute(
                'UPDATE products SET price_visible=? WHERE id=?',
                [value.showPrices, value.id],
                cx,
              )
            ).affectedRows,
          );
        else
          await execute(
            "UPDATE site SET data=JSON_SET(data,'$.showPrices',JSON_EXTRACT(?,'$')) WHERE id=1",
            [JSON.stringify(value.showPrices)],
            cx,
          );
        break;
      }
      case 'site': {
        const payload = z
          .object({
            scope: z.enum(['editor', 'settings', 'seo']),
            draft: z.boolean().optional(),
            baseline: z.record(z.string(), z.unknown()),
            changes: z.record(z.string(), z.unknown()),
          })
          .parse(raw);
        const keys = Object.keys(payload.changes);
        const permitted: readonly string[] = siteScopes[payload.scope];
        if (
          keys.some(
            (key) =>
              !permitted.includes(key) || !Object.hasOwn(payload.baseline, key),
          )
        )
          throw new HttpError(400, 'Geçersiz ayar alanı.');
        const [row] = await rows<{ data: unknown }>(
          'SELECT data FROM site WHERE id=1',
          [],
          cx,
        );
        const previous = json<Site>(row.data);
        if (
          keys.some(
            (key) =>
              !isDeepStrictEqual(
                previous[key as keyof Site] ?? null,
                payload.baseline[key],
              ),
          )
        )
          throw new HttpError(
            409,
            'Aynı alan başka bir oturumda değişti. Sayfayı yenileyin.',
          );
        const value = siteSchema.parse({ ...previous, ...payload.changes });
        await checkMedia(payload.changes, cx);
        if (payload.scope === 'editor' && payload.draft) {
          const draft = JSON.stringify({
            changes: payload.changes,
            baseline: payload.baseline,
          });
          await execute(
            'INSERT INTO site_drafts (admin_id,data) VALUES (?,?) ON DUPLICATE KEY UPDATE data=?',
            [adminId, draft, draft],
            cx,
          );
          break;
        }
        if (payload.scope === 'editor') {
          await execute(
            'INSERT INTO site_versions (admin_id,data) VALUES (?,?)',
            [adminId, JSON.stringify(value)],
            cx,
          );
          await execute(
            'DELETE FROM site_drafts WHERE admin_id=?',
            [adminId],
            cx,
          );
        }
        await execute(
          'UPDATE site SET data=? WHERE id=1',
          [JSON.stringify(value)],
          cx,
        );
        break;
      }
      case 'product': {
        const value = productSchema.parse(raw);
        value.data.gallery = value.data.gallery.filter((image) => image.src);
        await checkMedia(value.data, cx);
        if (value.id) {
          const existing = await rows<{ variant: string }>(
            'SELECT variant FROM inventory WHERE product_id=? AND (tracking=1 OR quantity>0)',
            [value.id],
            cx,
          );
          if (
            existing.some((row) =>
              value.data.variants.length
                ? !value.data.variants.some(
                    (option) => option.id === row.variant,
                  )
                : Boolean(row.variant),
            )
          )
            throw new HttpError(
              409,
              'Stoklu seçenek kodunu değiştirmeden önce stok takibini kapatın ve adedi sıfırlayın.',
            );
        }
        if (value.id && value.updatedAt) {
          const [record] = await rows<{ updated_at: string }>(
            'SELECT updated_at FROM products WHERE id=? FOR UPDATE',
            [value.id],
            cx,
          );
          if (
            !record ||
            new Date(
              record.updated_at.replace(' ', 'T') + 'Z',
            ).toISOString() !== value.updatedAt
          )
            throw new HttpError(
              409,
              'Ürün başka bir oturumda değişti. Sayfayı yenileyin.',
            );
        }
        const price = decimal(value.price);
        const discount = decimal(value.discount);
        if (
          discount !== null &&
          (price === null || new Decimal(discount).gte(price))
        )
          throw new HttpError(
            400,
            'İndirimli fiyat normal fiyattan düşük olmalıdır.',
          );
        const values = [
          value.slug,
          value.categoryId,
          value.status,
          value.featured,
          price,
          discount,
          value.priceVisible,
          JSON.stringify(value.data),
        ];
        if (value.id)
          requireOne(
            (
              await execute(
                'UPDATE products SET slug=?,category_id=?,status=?,featured=?,price=?,discount_price=?,price_visible=?,data=? WHERE id=?',
                [...values, value.id],
                cx,
              )
            ).affectedRows,
          );
        else {
          const productId = randomUUID();
          await execute(
            'INSERT INTO products (slug,category_id,status,featured,price,discount_price,price_visible,data,id) VALUES (?,?,?,?,?,?,?,?,?)',
            [...values, productId],
            cx,
          );
          return { id: productId };
        }
        const [record] = await rows<{ updated_at: string }>(
          'SELECT updated_at FROM products WHERE id=?',
          [value.id],
          cx,
        );
        return {
          id: value.id,
          updatedAt: new Date(
            record.updated_at.replace(' ', 'T') + 'Z',
          ).toISOString(),
        };
      }
      case 'product-delete': {
        const { id: productId } = z.object({ id }).parse(raw);
        const [used] = await rows(
          'SELECT h.id FROM inventory_history h JOIN commerce_orders o ON o.id=h.order_id WHERE h.product_id=? AND h.cause IN (\'accepted\',\'reserved\') AND o.status IN (?,?,?,?,?) LIMIT 1',
          [
            productId,
            'pending',
            'accepted',
            'preparing',
            'ready',
            'dispatched',
          ],
          cx,
        );
        if (used)
          throw new HttpError(
            409,
            'Bu ürün açık bir siparişe bağlı. Siparişi tamamlayın veya iptal edin.',
          );
        requireOne(
          (
            await execute(
              'DELETE FROM products WHERE id=?',
              [z.object({ id }).parse(raw).id],
              cx,
            )
          ).affectedRows,
        );
        break;
      }
      case 'category': {
        const value = categorySchema.parse(raw);
        await checkMedia(value.data, cx);
        if (value.id && value.parentId) {
          const map = new Map(
            (
              await rows<{ id: string; parent_id: string | null }>(
                'SELECT id,parent_id FROM categories',
                [],
                cx,
              )
            ).map((row) => [row.id, row.parent_id]),
          );
          for (
            let parent: string | null = value.parentId;
            parent;
            parent = map.get(parent) || null
          )
            if (parent === value.id)
              throw new HttpError(
                400,
                'Kategori kendi alt kategorisine bağlanamaz.',
              );
        }
        const values = [
          value.slug,
          value.parentId,
          value.position,
          value.published,
          JSON.stringify(value.data),
        ];
        if (value.id)
          requireOne(
            (
              await execute(
                'UPDATE categories SET slug=?,parent_id=?,position=?,published=?,data=? WHERE id=?',
                [...values, value.id],
                cx,
              )
            ).affectedRows,
          );
        else {
          const categoryId = randomUUID();
          await execute(
            'INSERT INTO categories (slug,parent_id,position,published,data,id) VALUES (?,?,?,?,?,?)',
            [...values, categoryId],
            cx,
          );
          return { id: categoryId };
        }
        return { id: value.id };
      }
      case 'category-delete': {
        const selected = z.object({ id }).parse(raw).id;
        const [usage] = await rows<{ total: number }>(
          'SELECT (SELECT COUNT(*) FROM products WHERE category_id=?)+(SELECT COUNT(*) FROM categories WHERE parent_id=?) AS total',
          [selected, selected],
          cx,
        );
        if (Number(usage.total))
          throw new HttpError(
            409,
            'Önce bağlı ürünleri ve alt kategorileri taşıyın.',
          );
        requireOne(
          (await execute('DELETE FROM categories WHERE id=?', [selected], cx))
            .affectedRows,
        );
        break;
      }
      case 'campaign': {
        const value = campaignSchema.parse(raw);
        await checkMedia(value.data, cx);
        const amount = new Decimal(value.amount);
        if (
          amount.lte(0) ||
          (value.kind === 'percent' && amount.gt(100)) ||
          databaseDate(value.startsAt) >= databaseDate(value.endsAt)
        )
          throw new HttpError(
            400,
            'İndirim tutarı ve tarih aralığını kontrol edin.',
          );
        const values = [
          value.enabled,
          value.kind,
          amount.toFixed(2),
          databaseDate(value.startsAt),
          databaseDate(value.endsAt),
          JSON.stringify(value.data),
        ];
        if (value.id)
          requireOne(
            (
              await execute(
                'UPDATE campaigns SET enabled=?,kind=?,amount=?,starts_at=?,ends_at=?,data=? WHERE id=?',
                [...values, value.id],
                cx,
              )
            ).affectedRows,
          );
        else {
          const campaignId = randomUUID();
          await execute(
            'INSERT INTO campaigns (enabled,kind,amount,starts_at,ends_at,data,id) VALUES (?,?,?,?,?,?,?)',
            [...values, campaignId],
            cx,
          );
          return { id: campaignId };
        }
        return { id: value.id };
      }
      case 'campaign-delete':
        requireOne(
          (
            await execute(
              'DELETE FROM campaigns WHERE id=?',
              [z.object({ id }).parse(raw).id],
              cx,
            )
          ).affectedRows,
        );
        break;
      case 'request': {
        const value = z
          .object({ id, status: requestStatus, notes: text(7000) })
          .parse(raw);
        requireOne(
          (
            await execute(
              'UPDATE requests SET status=?,notes=? WHERE id=?',
              [value.status, value.notes, value.id],
              cx,
            )
          ).affectedRows,
        );
        break;
      }
      case 'request-delete': {
        const value = z.object({ id }).parse(raw);
        requireOne(
          (await execute('DELETE FROM requests WHERE id=?', [value.id], cx))
            .affectedRows,
        );
        return { id: value.id };
      }
      case 'redirect': {
        const value = redirectSchema.parse(raw);
        const source = value.source.replace(/\/$/, '') || '/';
        if (
          source === '/' ||
          /^\/(?:admin|api|media|seed|_next)(?:\/|$)/.test(source) ||
          source.includes('?') ||
          source.includes('#')
        )
          throw new HttpError(
            400,
            'Yönlendirme kaynağı olarak bir genel sayfa yolu girin.',
          );
        const all = new Map(
          (
            await rows<RedirectRule>(
              'SELECT source,target,permanent FROM redirects',
              [],
              cx,
            )
          ).map((rule) => [rule.source, rule.target]),
        );
        const visited = new Set([source]);
        for (
          let target: string | undefined = value.target;
          target;
          target = all.get(target.split(/[?#]/)[0].replace(/\/$/, ''))
        ) {
          const path = target.split(/[?#]/)[0].replace(/\/$/, '');
          if (visited.has(path))
            throw new HttpError(400, 'Yönlendirme döngüsüne izin verilmez.');
          visited.add(path);
        }
        await execute(
          'INSERT INTO redirects (source,target,permanent) VALUES (?,?,?) ON DUPLICATE KEY UPDATE target=?,permanent=?',
          [
            source,
            value.target,
            value.permanent,
            value.target,
            value.permanent,
          ],
          cx,
        );
        break;
      }
      case 'redirect-delete': {
        const value = redirectSchema.pick({ source: true }).parse(raw);
        requireOne(
          (
            await execute(
              'DELETE FROM redirects WHERE source=?',
              [value.source],
              cx,
            )
          ).affectedRows,
        );
        break;
      }
      case 'account': {
        const value = z
          .object({
            email: z.email().max(254),
            current: z.string().min(1).max(128),
            password: z
              .string()
              .max(128)
              .refine((value) => !value || value.length >= 14),
          })
          .parse(raw);
        const [account] = await rows<{ password_hash: string }>(
          'SELECT password_hash FROM admins WHERE id=? FOR UPDATE',
          [adminId],
          cx,
        );
        if (
          !account ||
          !(await verifyPassword(value.current, account.password_hash))
        )
          throw new HttpError(403, 'Geçerli parola yanlış.');
        await execute(
          'UPDATE admins SET email=?,password_hash=? WHERE id=?',
          [
            value.email.toLowerCase(),
            value.password
              ? await hashPassword(value.password)
              : account.password_hash,
            adminId,
          ],
          cx,
        );
        await execute('DELETE FROM sessions WHERE admin_id=?', [adminId], cx);
        break;
      }
      default:
        throw new HttpError(404, 'İşlem bulunamadı.');
    }
    return { ok: true };
  });
}
