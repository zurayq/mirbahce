import nodemailer from 'nodemailer';
import QRCode from 'qrcode';
import { execute, json, rows } from './db';
import { trackingPath, type OrderRow } from './commerce';
import { orderLabel, type OrderStatus, type Snapshot } from './commerce-model';
import { appOrigin } from './security';
import { catalogue, site } from './store';
import type { Locale, Product } from './model';
import { dueMail } from './mail-retry';

export const dueOrderMail = dueMail('state', 'updated_at', 'attempts');

export async function deliverOrderMail(id: string, only?: { event: OrderStatus; recipient: string }) {
  const [order] = await rows<OrderRow>(
    'SELECT * FROM commerce_orders WHERE id=?',
    [id],
  );
  if (!order) return;
  const jobs = only ? [only] : await rows<{ event: OrderStatus; recipient: string }>(
    "SELECT event,recipient FROM commerce_mail WHERE order_id=? AND state<>'sent' ORDER BY updated_at",
    [id],
  );
  const adminRecipient =
    (await site()).notificationTo || process.env.NOTIFICATION_TO;
  const snapshot = json<Snapshot>(order.snapshot);
  for (const job of jobs) {
    const claim = await execute(
      "UPDATE commerce_mail SET state='sending',attempts=attempts+1 WHERE order_id=? AND event=? AND recipient=? AND " +
        (only ? dueOrderMail : "(state IN ('pending','failed') OR (state='sending' AND updated_at<DATE_SUB(UTC_TIMESTAMP(3),INTERVAL 15 MINUTE)))"),
      [id, job.event, job.recipient],
    );
    if (!claim.affectedRows) continue;
    let state = 'failed';
    try {
      const to = job.recipient === 'admin' ? adminRecipient : order.email;
      if (!process.env.SMTP_HOST || !process.env.SMTP_FROM || !to)
        throw new Error('SMTP configuration');
      const secure = process.env.SMTP_SECURE === 'true';
      const transport = nodemailer.createTransport({
        host: process.env.SMTP_HOST,
        port: Number(process.env.SMTP_PORT || (secure ? 465 : 587)),
        secure,
        requireTLS: !secure,
        auth: process.env.SMTP_USER
          ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD }
          : undefined,
        disableFileAccess: true,
        disableUrlAccess: true,
        connectionTimeout: 4500,
        greetingTimeout: 4500,
        socketTimeout: 6500,
      });
      const customer = job.recipient === 'customer';
      const products = customer && hasProductQr(job.event) ? (await catalogue()).items : [];
      const origin = appOrigin();
      const message = await buildOrderMessage({
        id, event: job.event, locale: customer ? order.locale : 'tr',
        customer, paid: Boolean(order.paid), snapshot, products, origin,
        trackingUrl: origin + (customer ? trackingPath(id, order.locale) : '/admin/siparisler'),
      });
      const result = await transport.sendMail({
        from: process.env.SMTP_FROM,
        to,
        ...message,
        messageId: '<' + id + '.' + job.event + '.' + job.recipient + '@' + new URL(origin).hostname + '>',
      });
      if (result.accepted.length) state = 'sent';
    } catch (error) {
      console.error(
        'Order email failed',
        id,
        job.event,
        job.recipient,
        (error as { code?: string }).code || 'SMTP',
      );
    }
    await execute(
      'UPDATE commerce_mail SET state=?,updated_at=UTC_TIMESTAMP(3) WHERE order_id=? AND event=? AND recipient=?',
      [state, id, job.event, job.recipient],
    );
  }
  return jobs.length;
}

const emailCopy = {
  tr: {
    confirmation: 'Siparişiniz onaylandı', receipt: 'Ödeme makbuzu', completed: 'Siparişiniz tamamlandı',
    unit: 'Birim fiyat', subtotal: 'Ara toplam', shipping: 'Teslimat ücreti', total: 'Sipariş toplamı',
    due: 'Ödenecek tutar', paid: 'Ödenen tutar', track: 'Siparişi görüntüle',
    product: 'Ürünü görüntüle', qr: 'Ürün QR kodları (ekli)', overflow: 'Diğer ürünler yukarıdaki bağlantılardan açılabilir.',
  },
  en: {
    confirmation: 'Your order is confirmed', receipt: 'Payment receipt', completed: 'Your order is complete',
    unit: 'Unit price', subtotal: 'Subtotal', shipping: 'Delivery fee', total: 'Order total',
    due: 'Amount to pay', paid: 'Amount paid', track: 'View order',
    product: 'View product', qr: 'Product QR codes (attached)', overflow: 'Open the remaining products using the links above.',
  },
  ar: {
    confirmation: 'تم تأكيد طلبك', receipt: 'إيصال الدفع', completed: 'اكتمل طلبك',
    unit: 'سعر الوحدة', subtotal: 'المجموع الفرعي', shipping: 'رسوم التوصيل', total: 'إجمالي الطلب',
    due: 'المبلغ المستحق', paid: 'المبلغ المدفوع', track: 'عرض الطلب',
    product: 'عرض المنتج', qr: 'رموز QR للمنتجات (مرفقة)', overflow: 'يمكن فتح بقية المنتجات من الروابط أعلاه.',
  },
  ru: {
    confirmation: 'Ваш заказ подтверждён', receipt: 'Подтверждение оплаты', completed: 'Ваш заказ выполнен',
    unit: 'Цена за единицу', subtotal: 'Подытог', shipping: 'Стоимость доставки', total: 'Итого по заказу',
    due: 'Сумма к оплате', paid: 'Оплачено', track: 'Посмотреть заказ',
    product: 'Посмотреть товар', qr: 'QR-коды товаров (во вложении)', overflow: 'Остальные товары доступны по ссылкам выше.',
  },
} as const;

const hasProductQr = (event: OrderStatus) => event === 'accepted' || event === 'completed';
const MAX_PRODUCT_QR_ATTACHMENTS = 8;
const escape = (value: string) => value.replace(/[&<>"']/g, character =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character] || character);
const anchor = (href: string, label: string) => '<a href="' + escape(href) + '">' + escape(label) + '</a>';

export async function buildOrderMessage({
  id, event, locale, customer, paid, snapshot, products, origin, trackingUrl,
}: {
  id: string;
  event: OrderStatus;
  locale: Locale;
  customer: boolean;
  paid: boolean;
  snapshot: Snapshot;
  products: Pick<Product, 'id' | 'slug' | 'data' | 'status'>[];
  origin: string;
  trackingUrl: string;
}) {
  const copy = emailCopy[locale];
  const title = customer && event === 'accepted' ? copy.confirmation :
    customer && event === 'completed' ? (paid ? copy.receipt : copy.completed) :
    orderLabel(event, locale);
  const totalLabel = customer && event === 'completed' ? (paid ? copy.paid : copy.due) :
    customer && event === 'accepted' && !paid ? copy.due : copy.total;
  const formatter = new Intl.NumberFormat(locale, { style: 'currency', currency: snapshot.currency });
  const money = (amount: string) => formatter.format(Number(amount));
  const productById = new Map(products.map(product => [product.id, product]));
  const lines = snapshot.lines.map(line => {
    const label = [line.quantity + ' × ' + line.name, line.option].filter(Boolean).join(' · ');
    const detail = label + ' · ' + copy.unit + ': ' + money(line.unit) + ' · ' + money(line.total);
    const product = customer && hasProductQr(event) ? productById.get(line.id) : undefined;
    if (!product || product.status !== 'published' || product.data.placeholder) return { label, detail };
    const productUrl = new URL('/' + locale + '/urun/' + encodeURIComponent(product.slug), origin);
    if (line.variant && product.data.variants.some(variant => variant.id === line.variant && variant.published !== false))
      productUrl.searchParams.set('variant', line.variant);
    return { label, detail, url: productUrl.href };
  });
  const links = [...new Map(lines.flatMap(line => line.url ? [[line.url, line.label] as const] : [])).entries()];
  const attached = links.slice(0, MAX_PRODUCT_QR_ATTACHMENTS);
  const attachments = await Promise.all(attached.map(async ([url], index) => ({
    filename: 'mirbahce-product-' + (index + 1) + '.png',
    content: await QRCode.toBuffer(url, { type: 'png', errorCorrectionLevel: 'M', width: 260, margin: 4 }),
    contentType: 'image/png',
  })));
  const totals = [
    copy.subtotal + ': ' + money(snapshot.subtotal),
    copy.shipping + ': ' + money(snapshot.shipping),
    totalLabel + ': ' + money(snapshot.total),
  ];
  const qrNotes = attached.length ? [
    copy.qr,
    ...attached.map(([, label], index) => attachments[index].filename + ': ' + label),
    ...(links.length > attached.length ? [copy.overflow] : []),
  ] : [];
  return {
    subject: 'Mirbahçe · ' + title + ' · ' + id,
    text: ['Mirbahçe', title, id, '', ...lines.map(line => line.detail + (line.url ? '\n' + line.url : '')),
      '', ...totals, '', ...qrNotes, '', copy.track + ': ' + trackingUrl].join('\n'),
    html:
      '<main lang="' + locale + '" dir="' + (locale === 'ar' ? 'rtl' : 'ltr') +
      '" style="background:#f6f4ee;color:#26382d;padding:32px;font-family:Arial,sans-serif"><strong>Mirbahçe</strong><h1>' +
      escape(title) + '</h1><p>' + escape(id) + '</p><ul>' +
      lines.map(line => '<li>' + escape(line.detail) + (line.url ? '<br>' + anchor(line.url, copy.product) : '') + '</li>').join('') +
      '</ul><p>' + totals.slice(0, 2).map(escape).join('<br>') + '<br><strong>' + escape(totals[2]) + '</strong></p>' +
      (qrNotes.length ? '<p>' + qrNotes.map(escape).join('<br>') + '</p>' : '') +
      '<p>' + anchor(trackingUrl, copy.track) + '</p></main>',
    attachments,
  };
}
