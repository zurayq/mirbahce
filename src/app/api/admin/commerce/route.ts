import { after } from 'next/server';
import { z } from 'zod';
import {
  bodyJson,
  errorResponse,
  HttpError,
  appOrigin,
  requireAdmin,
} from '@/lib/security';
import { id, money, slug, text, type Product } from '@/lib/model';
import { lockCommerce, sales, trackingPath, updateOrder, withApprovalDeliveryFee, type Inventory, type OrderRow } from '@/lib/commerce';
import { saleSchema, status, type Snapshot } from '@/lib/commerce-model';
import { execute, json, rows, transaction } from '@/lib/db';
import { buildOrderMessage, deliverOrderMail } from '@/lib/order-mail';
import { adminActivity } from '@/lib/admin-activity';
import { catalogue } from '@/lib/store';

const action = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('settings'), value: saleSchema }),
  z.object({
    kind: z.literal('stock'),
    id,
    variant: slug.or(z.literal('')),
    quantity: z.number().int().min(0).max(100000000).nullable(),
    threshold: z.number().int().min(0).max(100000000),
    tracking: z.boolean(),
    exact: z.boolean(),
    baseline: z.number().int().min(0).nullable(),
  }),
  z.object({
    kind: z.literal('order'),
    id,
    status,
    paid: z.boolean(),
    notes: text(7000),
    deliveryFee: money.optional(),
    increasedFeeAgreed: z.boolean().optional(),
  }),
  z.object({ kind: z.literal('order-preview'), id, deliveryFee: money.optional(), paid: z.boolean() }),
  z.object({ kind: z.literal('retry'), id }),
]);
export async function POST(request: Request) {
  try {
    const admin = await requireAdmin(request);
    const input = action.parse(await bodyJson(request));
    if (input.kind === 'order-preview') {
      const [[order], { items }, sale] = await Promise.all([
        rows<OrderRow>('SELECT * FROM commerce_orders WHERE id=?', [input.id]),
        catalogue(), sales(),
      ]);
      if (!order) throw new HttpError(404, 'Sipariş bulunamadı.');
      if (order.status !== 'pending') throw new HttpError(409, 'Bu sipariş artık onay beklemiyor.');
      const snapshot = withApprovalDeliveryFee(json<Snapshot>(order.snapshot), input.deliveryFee);
      if (snapshot.deliveryFeePending) throw new HttpError(400, 'Önizleme için teslimat ücretini belirleyin.');
      const origin = appOrigin();
      const message = await buildOrderMessage({
        id: order.id, event: 'accepted', locale: order.locale, customer: true, preview: true,
        paid: input.paid, snapshot, products: items, origin,
        trackingUrl: origin + trackingPath(order.id, order.locale),
      });
      return Response.json({
        subject: message.subject, html: message.html,
        attachments: message.attachmentNames,
        emailEnabled: sale.emails,
      }, { headers: { 'Cache-Control': 'private, no-store' } });
    } else if (input.kind === 'order') {
      await updateOrder(
        input.id,
        input.status,
        input.paid,
        input.notes,
        admin.id,
        { deliveryFee: input.deliveryFee, increasedFeeAgreed: input.increasedFeeAgreed },
      );
      after(() => deliverOrderMail(input.id).catch(() => undefined));
    } else if (input.kind === 'retry') {
      await deliverOrderMail(input.id);
    } else
      await transaction(async (cx) => {
        await lockCommerce(cx);
        if (input.kind === 'settings') {
          const value = JSON.stringify(input.value);
          await execute(
            'INSERT INTO commerce_settings (id,data) VALUES (1,?) ON DUPLICATE KEY UPDATE data=?',
            [value, value],
            cx,
          );
        } else {
          if (input.tracking && input.quantity === null)
            throw new HttpError(
              400,
              'Stok takibini açmak için doğrulanmış adedi girin.',
            );
          const [product] = await rows<{ data: unknown }>(
            'SELECT data FROM products WHERE id=? FOR UPDATE',
            [input.id],
            cx,
          );
          if (!product) throw new HttpError(404, 'Ürün bulunamadı.');
          const options = json<Product['data']>(product.data).variants;
          if (
            options.length
              ? !options.some((item) => item.id === input.variant)
              : Boolean(input.variant)
          )
            throw new HttpError(400, 'Geçersiz varyant.');
          const [prev] = await rows<Inventory>(
            'SELECT * FROM inventory WHERE product_id=? AND variant=? FOR UPDATE',
            [input.id, input.variant],
            cx,
          );
          if ((prev?.quantity ?? null) !== input.baseline)
            throw new HttpError(409, 'Stok değişti. Sayfayı yenileyin.');
          if (input.quantity === null && prev?.quantity != null) {
            const [open] = await rows(
              'SELECT h.id FROM inventory_history h JOIN commerce_orders o ON o.id=h.order_id WHERE h.product_id=? AND h.variant=? AND h.cause IN (\'accepted\',\'reserved\') AND o.status IN (?,?,?,?,?) LIMIT 1',
              [
                input.id,
                input.variant,
                'pending',
                'accepted',
                'preparing',
                'ready',
                'dispatched',
              ],
              cx,
            );
            if (open)
              throw new HttpError(
                409,
                'Açık siparişler tamamlanmadan veya iptal edilmeden stok adedi temizlenemez.',
              );
          }
          const values = [
            input.quantity,
            input.threshold,
            input.tracking,
            input.exact,
          ];
          await execute(
            'INSERT INTO inventory (product_id,variant,quantity,threshold,tracking,exact_public) VALUES (?,?,?,?,?,?) ON DUPLICATE KEY UPDATE quantity=?,threshold=?,tracking=?,exact_public=?',
            [input.id, input.variant, ...values, ...values],
            cx,
          );
          await execute(
            "INSERT INTO inventory_history (product_id,variant,old_quantity,new_quantity,cause,admin_id) VALUES (?,?,?,?,'manual',?)",
            [
              input.id,
              input.variant,
              prev?.quantity ?? null,
              input.quantity,
              admin.id,
            ],
            cx,
          );
        }
      });
    await adminActivity(admin.id, 'commerce-' + input.kind, 'id' in input ? input.id : null);
    return Response.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}
