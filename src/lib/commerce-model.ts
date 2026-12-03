import { z } from 'zod';
import { money, quoteSchema, text } from './model';

export const saleSchema = z
  .object({
    enabled: z.boolean(),
    phoneEnabled: z.boolean().optional(),
    whatsappEnabled: z.boolean().optional(),
    pickup: z.boolean(),
    pickupAddress: text(500),
    delivery: z.boolean(),
    regions: z.array(z.object({ name: text(130).min(1), fee: money.nullable() })).max(100),
    minimum: money,
    policies: text(2500),
    emails: z.boolean(),
  })
  .superRefine((value, ctx) => {
    if (
      value.enabled &&
      (!value.policies ||
        (!value.pickup && !value.delivery) ||
        (value.pickup && !value.pickupAddress) ||
        (value.delivery && !value.regions.length))
    )
      ctx.addIssue({
        code: 'custom',
        message:
          'Onaylı teslimat veya mağaza koşullarını ve satış politikasını girin.',
      });
    if (
      new Set(
        value.regions.map((region) => region.name.toLocaleLowerCase('tr')),
      ).size !== value.regions.length
    )
      ctx.addIssue({
        code: 'custom',
        message: 'Teslimat bölgeleri benzersiz olmalıdır.',
      });
  });
export type SaleSettings = z.infer<typeof saleSchema>;
export const defaultSales: SaleSettings = {
  enabled: false,
  pickup: false,
  pickupAddress: '',
  delivery: false,
  regions: [],
  minimum: '0',
  policies: '',
  emails: false,
};

export const checkoutSelection = quoteSchema
  .pick({ locale: true, items: true })
  .extend({
    method: z.enum(['pickup', 'delivery']),
    region: text(130),
  });
export const orderInput = checkoutSelection.extend({
  ...quoteSchema.omit({ locale: true, items: true }).shape,
  district: text(120),
  address: text(600),
  pin: z.object({lat:z.number().min(-85).max(85),lng:z.number().min(-180).max(180)}).nullable().optional(),
  acknowledge: z.literal(true),
  privacyAcknowledged: z.literal(true, { error: 'KVKK Aydınlatma Metni’ni okuduğunuzu onaylayın.' }),
  noticeVersion: z.string().regex(/^[a-f0-9]{64}$/),
  review: z.string().regex(/^[a-f0-9]{64}$/),
});
export type Selection = z.infer<typeof checkoutSelection>;
export type OrderInput = z.infer<typeof orderInput>;
export const status = z.enum([
  'pending',
  'accepted',
  'preparing',
  'ready',
  'dispatched',
  'completed',
  'rejected',
  'cancelled',
]);
export type OrderStatus = z.infer<typeof status>;
export const labels = {
  pending: [
    'Sipariş alındı',
    'Order received',
    'تم استلام الطلب',
    'Заказ получен',
  ],
  accepted: [
    'Sipariş onaylandı',
    'Order accepted',
    'تم قبول الطلب',
    'Заказ подтверждён',
  ],
  preparing: ['Hazırlanıyor', 'Preparing', 'قيد التجهيز', 'Готовится'],
  ready: [
    'Teslime hazır',
    'Ready for collection',
    'جاهز للاستلام',
    'Готов к выдаче',
  ],
  dispatched: ['Gönderildi', 'Dispatched', 'تم الشحن', 'Отправлен'],
  completed: ['Tamamlandı', 'Completed', 'مكتمل', 'Завершён'],
  rejected: ['Reddedildi', 'Declined', 'تم رفض الطلب', 'Отклонён'],
  cancelled: ['İptal edildi', 'Cancelled', 'أُلغي الطلب', 'Отменён'],
} as const;
export const languageIndex = { tr: 0, en: 1, ar: 2, ru: 3 } as const;
export const orderLabel = (
  value: OrderStatus,
  locale: keyof typeof languageIndex,
) => labels[value][languageIndex[locale]];
export type Line = {
  id: string;
  variant: string;
  name: string;
  option: string;
  sku: string;
  quantity: number;
  image: string;
  unit: string;
  list: string;
  total: string;
  tracked: boolean;
};
export type Summary = {
  lines: Line[];
  subtotal: string;
  shipping: string;
  deliveryFeePending?: boolean;
  total: string;
  currency: string;
  fulfilment: string;
  policies: string;
};
export type Snapshot = Summary & {
  method: Selection['method'];
  name: string;
  phone: string;
  company: string;
  message: string;
  address: string;
  pin?: {lat:number;lng:number};
  privacyNotice?: { version: string; acknowledgedAt: string };
  shippingBeforeApproval?: string;
};
