import { productCoverPhotos, productPhotos } from './product-photos';
import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import Decimal from 'decimal.js';
import type { PoolConnection } from 'mysql2/promise';
import { execute, json, rows, transaction } from './db';
import { HttpError } from './security';
import {
  campaigns,
  categoryTrail,
  publicPrice,
  readProduct,
  site,
  categories,
} from './store';
import { loc, type Locale, type Product, type Site } from './model';
import {
  defaultSales,
  type SaleSettings,
  type Selection,
  type OrderInput,
  type OrderStatus,
  type Snapshot,
  type Summary,
} from './commerce-model';

export type { Inventory } from './stock';
import { hasTrackedStock, mayOrderQuantity, type Inventory } from './stock';
export type OrderRow = {
  id: string;
  fingerprint: string;
  email: string;
  locale: Selection['locale'];
  status: OrderStatus;
  paid: number;
  snapshot: unknown;
  notes: string;
  created_at: string;
};
const hash = (value: unknown) =>
  createHash('sha256').update(JSON.stringify(value)).digest('hex');
export function checkoutPrivacyNotice(store: Pick<Site, 'pages'>, locale: Locale) {
  const page = store.pages.find(page => page.slug === 'kvkk' && page.published);
  if (!page) return null;
  const translations = [page.content.title.tr, page.content.description.tr,
    loc(page.content.title, locale), loc(page.content.description, locale)];
  if (translations.some(value => !value?.trim() || /^(taslak|draft|مسودة|проект)(?:\s|[·:.-]|$)/iu.test(value.trim()))) return null;
  return {
    href: '/' + locale + '/kurumsal/' + page.slug,
    version: hash({ locale, slug: page.slug, content: page.content, gallery: page.gallery }),
  };
}
export async function sales(cx?: PoolConnection) {
  const [settings] = await rows<{ data: unknown }>(
    'SELECT data FROM commerce_settings WHERE id=1',
    [],
    cx,
  );
  return settings ? json<SaleSettings>(settings.data) : defaultSales;
}
export const lockCommerce = (cx: PoolConnection) =>
  rows('SELECT id FROM site WHERE id=1 FOR UPDATE', [], cx);
export function trackingToken(id: string) {
  const key = process.env.ORDER_TOKEN_SECRET || process.env.RATE_LIMIT_SECRET;
  if (!key || key.length < 32)
    throw new Error('ORDER_TOKEN_SECRET is required');
  return createHmac('sha256', key)
    .update('mirbahce:order:' + id)
    .digest('hex');
}
export function trackingPath(id: string, locale: Selection['locale']) {
  return '/' + locale + '/siparis/' + id + '/' + trackingToken(id);
}
export async function lookupOrder(id: string, token: string) {
  if (
    !/^[a-f0-9]{64}$/.test(token) ||
    !/^[a-f0-9-]{36}$/.test(id) ||
    !timingSafeEqual(Buffer.from(token), Buffer.from(trackingToken(id)))
  )
    return;
  const [order] = await rows<OrderRow>(
    'SELECT * FROM commerce_orders WHERE id=?',
    [id],
  );
  return order;
}

export async function review(
  selection: Selection,
  cx?: PoolConnection,
): Promise<{ summary: Summary; review: string; noticeVersion: string }> {
  const [settings, store, cats, active] = await Promise.all([
    sales(cx),
    site(cx),
    categories(cx),
    campaigns(false, cx),
  ]);
  if (!settings.enabled || !store.languages.includes(selection.locale))
    throw new HttpError(409, 'Doğrudan sipariş kapalı.');
  const notice = checkoutPrivacyNotice(store, selection.locale);
  if (!notice)
    throw new HttpError(409, 'KVKK Aydınlatma Metni yayınlanana kadar sipariş alınamıyor.');
  const region = settings.regions.find(
    (item) => item.name === selection.region,
  );
  if (
    selection.method === 'pickup'
      ? !settings.pickup
      : !settings.delivery || !region
  )
    throw new HttpError(400, 'Geçerli bir teslimat yöntemi seçin.');
  if (!selection.items.length)
    throw new HttpError(400, 'Sepetiniz boş.');
  const ids = [...new Set(selection.items.map((item) => item.id))].sort();
  const placeholders = ids.map(() => '?').join(',');
  const products = (
    await rows<Parameters<typeof readProduct>[0]>(
      'SELECT * FROM products WHERE id IN (' +
        placeholders +
        ') ORDER BY id' +
        (cx ? ' FOR UPDATE' : ''),
      ids,
      cx,
    )
  ).map(readProduct);
  const stock = await rows<Inventory>(
    'SELECT * FROM inventory WHERE product_id IN (' +
      placeholders +
      ') ORDER BY product_id,variant' +
      (cx ? ' FOR UPDATE' : ''),
    ids,
    cx,
  );
  const seen = new Set<string>();
  const lines = selection.items.map((item) => {
    const key = item.id + ':' + item.variant;
    const product = products.find((row) => row.id === item.id);
    if (
      !product ||
      product.status !== 'published' ||
      product.data.placeholder ||
      seen.has(key) ||
      categoryTrail(
        cats,
        cats.find((cat) => cat.id === product.categoryId),
      ).some((cat) => !cat.published)
    )
      throw new HttpError(409, 'Sepetinizdeki bir ürün artık siparişe açık değil.');
    seen.add(key);
    const variant = product.data.variants.find(
      (option) => option.id === item.variant,
    );
    if (
      product.data.variants.length
        ? !variant || variant.published === false
        : Boolean(item.variant)
    )
      throw new HttpError(409, 'Geçerli bir ürün seçeneği seçin.');
    const inv = stock.find(
      (row) => row.product_id === item.id && row.variant === item.variant,
    );
    if (!mayOrderQuantity(inv, item.quantity, product.data.availability, variant?.availability))
      throw new HttpError(409, 'Seçilen miktar için yeterli stok yok.');
    const wholesale = product.data.wholesale;
    if (
      wholesale &&
      (item.quantity < wholesale.minimum ||
        (item.quantity - wholesale.minimum) % wholesale.increment !== 0)
    )
      throw new HttpError(
        400,
        'Asgari sipariş miktarını ve adet artışını kontrol edin.',
      );
    const price = publicPrice(product, store, active, cats, { variant, quantity: item.quantity });
    if (!price) throw new HttpError(409, 'Bu ürün için teklif isteyin.');
    const tier = wholesale?.tiers
      .filter((tier) => tier.quantity <= item.quantity)
      .sort((a, b) => b.quantity - a.quantity)[0];
    const tierPrice = tier
      ? tier.kind === 'fixed'
        ? new Decimal(tier.amount)
        : new Decimal(price.base).times(
            new Decimal(1).minus(new Decimal(tier.amount).div(100)),
          )
      : null;
    const unit = tierPrice
      ? Decimal.min(tierPrice, price.final).toFixed(2, Decimal.ROUND_HALF_UP)
      : price.final;
    return {
      id: item.id,
      variant: item.variant,
      quantity: item.quantity,
      name: loc(product.data.name, selection.locale),
      option: variant ? loc(variant.name, selection.locale) : '',
      sku: variant?.sku || product.data.sku,
      image:
        productPhotos(variant?.gallery ?? [],undefined,variant?.lifestyle).all[0]?.src ||
        productCoverPhotos(product.data).all[0]?.src ||
        '',
      list: price.base,
      unit,
      total: new Decimal(unit).times(item.quantity).toFixed(2),
      tracked: hasTrackedStock(inv),
    };
  });
  const subtotal = lines.reduce(
    (sum, line) => sum.plus(line.total),
    new Decimal(0),
  );
  if (subtotal.lt(settings.minimum))
    throw new HttpError(409, 'Asgari sipariş tutarına ulaşılmadı.');
  const deliveryFeePending = selection.method === 'delivery' && region?.fee === null;
  const shipping = selection.method === 'pickup' || deliveryFeePending
    ? '0.00' : new Decimal(region!.fee!).toFixed(2);
  const summary: Summary = {
    lines,
    subtotal: subtotal.toFixed(2),
    shipping,
    ...(deliveryFeePending ? { deliveryFeePending: true } : {}),
    total: subtotal.plus(shipping).toFixed(2),
    currency: store.currency,
    fulfilment:
      selection.method === 'pickup' ? settings.pickupAddress : region!.name,
    policies: settings.policies,
  };
  return { summary, noticeVersion: notice.version, review: hash({ summary, method: selection.method, noticeVersion: notice.version }) };
}

export async function submitOrder(input: OrderInput) {
  return transaction(async (cx) => {
    await lockCommerce(cx);
    const fingerprint = hash(input);
    const [existing] = await rows<OrderRow>(
      'SELECT * FROM commerce_orders WHERE id=?',
      [input.id],
      cx,
    );
    if (existing) {
      if (existing.fingerprint !== fingerprint)
        throw new HttpError(409, 'Sipariş bilgileri değişti.');
      return { path: trackingPath(input.id, input.locale) };
    }
    const result = await review(input, cx);
    if (input.noticeVersion !== result.noticeVersion)
      throw new HttpError(409, 'KVKK Aydınlatma Metni değişti. Sayfayı yenileyip metni tekrar okuyun.');
    if (input.review !== result.review)
      throw new HttpError(
        409,
        'Fiyat veya teslimat bilgileri değişti. Siparişi yeniden kontrol edin.',
      );
    if (
      input.method === 'delivery' &&
      (input.district.length < 2 || input.address.length < 8)
    )
      throw new HttpError(400, 'Teslimat adresini tamamlayın.');
    const snapshot: Snapshot = {
      ...result.summary,
      method: input.method,
      name: input.name,
      privacyNotice: { version: result.noticeVersion, acknowledgedAt: new Date().toISOString() },
      phone: input.phone,
      company: input.company,
      ...(input.address.trim() && input.pin ? {pin: input.pin} : {}),
      message: input.message,
      address:
        input.method === 'delivery'
          ? [input.region, input.district, input.address].join(', ')
          : input.address.trim(),
    };
    await execute(
      'INSERT INTO commerce_orders (id,fingerprint,locale,email,snapshot,notes) VALUES (?,?,?,?,?,?)',
      [
        input.id,
        fingerprint,
        input.locale,
        input.email,
        JSON.stringify(snapshot),
        '',
      ],
      cx,
    );
    // Reserve tracked stock at checkout under the same transaction as the order.
    for (const line of snapshot.lines) {
      if (!line.tracked) continue;
      const result = await execute(
        'UPDATE inventory SET quantity=quantity-? WHERE product_id=? AND variant=? AND tracking=1 AND quantity>=?',
        [line.quantity, line.id, line.variant, line.quantity],
        cx,
      );
      if (!result.affectedRows)
        throw new HttpError(409, 'Seçilen miktar için yeterli stok yok.');
      const [inv] = await rows<Inventory>(
        'SELECT * FROM inventory WHERE product_id=? AND variant=?',
        [line.id, line.variant], cx,
      );
      if (inv?.quantity == null) throw new Error('Tracked stock disappeared');
      await execute(
        "INSERT INTO inventory_history (product_id,variant,old_quantity,new_quantity,cause,order_id,admin_id) VALUES (?,?,?,?,'reserved',?,'')",
        [line.id, line.variant, inv.quantity + line.quantity, inv.quantity, input.id], cx,
      );
    }
    await execute(
      "INSERT INTO commerce_order_events (order_id,status) VALUES (?,'pending')",
      [input.id],
      cx,
    );
    if ((await sales(cx)).emails) {
      for (const recipient of ['customer', 'admin'])
        await execute(
          "INSERT INTO commerce_mail (order_id,event,recipient) VALUES (?,'pending',?)",
          [input.id, recipient],
          cx,
        );
    }
    return { path: trackingPath(input.id, input.locale) };
  });
}

export const transitions: Record<OrderStatus, OrderStatus[]> = {
  pending: ['accepted', 'rejected', 'cancelled'],
  accepted: ['preparing', 'cancelled'],
  preparing: ['ready', 'dispatched', 'cancelled'],
  ready: ['completed', 'cancelled'],
  dispatched: ['completed', 'cancelled'],
  completed: [],
  rejected: [],
  cancelled: [],
};
export function withApprovalDeliveryFee(snapshot: Snapshot, fee?: string): Snapshot {
  if (fee === undefined) return snapshot;
  if (snapshot.method !== 'delivery')
    throw new HttpError(409, 'Mağazadan teslim siparişine teslimat ücreti eklenemez.');
  const shipping = new Decimal(fee).toFixed(2);
  if (!snapshot.deliveryFeePending && shipping === new Decimal(snapshot.shipping).toFixed(2)) return snapshot;
  return { ...snapshot, shipping, deliveryFeePending: false,
    ...(snapshot.deliveryFeePending ? {} : { shippingBeforeApproval: snapshot.shipping }),
    total: new Decimal(snapshot.subtotal).plus(shipping).toFixed(2) };
}

export async function updateOrder(
  id: string,
  next: OrderStatus,
  paid: boolean,
  notes: string,
  admin: string,
  approval?: { deliveryFee?: string; increasedFeeAgreed?: boolean },
) {
  await transaction(async (cx) => {
    await lockCommerce(cx);
    const [order] = await rows<OrderRow>(
      'SELECT * FROM commerce_orders WHERE id=? FOR UPDATE',
      [id],
      cx,
    );
    if (!order) throw new HttpError(404, 'Sipariş bulunamadı.');
    if (approval?.deliveryFee !== undefined && (order.status !== 'pending' || next !== 'accepted'))
      throw new HttpError(409, 'Teslimat ücreti yalnızca sipariş onaylanırken değiştirilebilir.');
    if (order.status !== next) {
      const original = json<Snapshot>(order.snapshot);
      const snapshot = withApprovalDeliveryFee(original, approval?.deliveryFee);
      if (next === 'accepted' && snapshot.deliveryFeePending)
        throw new HttpError(400, 'Siparişi onaylamadan önce teslimat ücretini belirleyin.');
      if (new Decimal(snapshot.shipping).gt(original.shipping) && !approval?.increasedFeeAgreed)
        throw new HttpError(400, 'Artan teslimat ücretini müşterinin kabul ettiğini doğrulayın.');
      if (
        !transitions[order.status].includes(next) ||
        (next === 'ready' && snapshot.method !== 'pickup') ||
        (next === 'dispatched' && snapshot.method !== 'delivery')
      )
        throw new HttpError(409, 'Bu sipariş durumu geçerli değil.');
      const restore = next === 'cancelled' || next === 'rejected';
      if (next === 'accepted' || restore) {
        const lines = [...snapshot.lines].sort((a, b) =>
          (a.id + a.variant).localeCompare(b.id + b.variant),
        );
        for (const line of lines) {
          const [reservation] = await rows<{cause: string}>(
            "SELECT cause FROM inventory_history WHERE order_id=? AND product_id=? AND variant=? AND cause IN ('reserved','accepted') LIMIT 1",
            [id, line.id, line.variant], cx,
          );
          // New orders are already reserved; accepting only deducts legacy orders.
          if (restore ? !reservation : reservation?.cause === 'reserved') continue;
          const [inv] = await rows<Inventory>(
            'SELECT * FROM inventory WHERE product_id=? AND variant=? FOR UPDATE',
            [line.id, line.variant],
            cx,
          );
          const [product] = await rows<{ status: string; data: unknown }>(
            'SELECT status,data FROM products WHERE id=? FOR UPDATE',
            [line.id],
            cx,
          );
          const data = product
            ? json<Product['data']>(product.data)
            : undefined;
          const option = data?.variants.find(
            (item) => item.id === line.variant,
          );
          if (
            !restore &&
            (!data ||
              product.status !== 'published' ||
              data.placeholder ||
              (data.variants.length
                ? !option || option.published === false
                : Boolean(line.variant)))
          )
            throw new HttpError(
              409,
              'Ürün veya varyant artık siparişe açık değil.',
            );
          if (!restore && !mayOrderQuantity(inv, line.quantity, data?.availability, option?.availability))
            throw new HttpError(409, 'Ürün siparişe kapalı veya stok yetersiz.');
          if (!restore && !inv?.tracking) continue;
          if (inv?.quantity == null)
            throw new HttpError(
              409,
              'Stok yetersiz veya eski stok kaydı eksik.',
            );
          const quantity =
            inv.quantity + (restore ? line.quantity : -line.quantity);
          await execute(
            'UPDATE inventory SET quantity=? WHERE product_id=? AND variant=?',
            [quantity, line.id, line.variant],
            cx,
          );
          await execute(
            'INSERT INTO inventory_history (product_id,variant,old_quantity,new_quantity,cause,order_id,admin_id) VALUES (?,?,?,?,?,?,?)',
            [line.id, line.variant, inv.quantity, quantity, next, id, admin],
            cx,
          );
        }
      }
      if (snapshot !== original) await execute(
        'UPDATE commerce_orders SET snapshot=? WHERE id=?',
        [JSON.stringify(snapshot), id],
        cx,
      );
      await execute(
        'INSERT INTO commerce_order_events (order_id,status,admin_id) VALUES (?,?,?)',
        [id, next, admin],
        cx,
      );
      if ((await sales(cx)).emails)
        await execute(
          "INSERT INTO commerce_mail (order_id,event,recipient) VALUES (?,?,'customer')",
          [id, next],
          cx,
        );
    }
    await execute(
      'UPDATE commerce_orders SET status=?,paid=?,notes=? WHERE id=?',
      [next, paid, notes, id],
      cx,
    );
  });
}
