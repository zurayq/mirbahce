import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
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
        html: message.html, text: message.text, subject: message.subject, attachments: message.attachments,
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
    deliveryPending: 'Onay sırasında belli olacak', orderNumber: 'Sipariş numarası', items: 'Siparişiniz', lineTotal: 'Tutar',
    due: 'Ödenecek tutar', paid: 'Ödenen tutar', track: 'Siparişi görüntüle',
    product: 'Ürünü görüntüle', qr: 'Ürün QR kodları (ekli)', overflow: 'Diğer ürünler yukarıdaki bağlantılardan açılabilir.',
  },
  en: {
    confirmation: 'Your order is confirmed', receipt: 'Payment receipt', completed: 'Your order is complete',
    unit: 'Unit price', subtotal: 'Subtotal', shipping: 'Delivery fee', total: 'Order total',
    deliveryPending: 'To be confirmed', orderNumber: 'Order number', items: 'Your items', lineTotal: 'Amount',
    due: 'Amount to pay', paid: 'Amount paid', track: 'View order',
    product: 'View product', qr: 'Product QR codes (attached)', overflow: 'Open the remaining products using the links above.',
  },
  ar: {
    confirmation: 'تم تأكيد طلبك', receipt: 'إيصال الدفع', completed: 'اكتمل طلبك',
    unit: 'سعر الوحدة', subtotal: 'المجموع الفرعي', shipping: 'رسوم التوصيل', total: 'إجمالي الطلب',
    deliveryPending: 'يُحدد عند تأكيد الطلب', orderNumber: 'رقم الطلب', items: 'المنتجات المطلوبة', lineTotal: 'المبلغ',
    due: 'المبلغ المستحق', paid: 'المبلغ المدفوع', track: 'عرض الطلب',
    product: 'عرض المنتج', qr: 'رموز QR للمنتجات (مرفقة)', overflow: 'يمكن فتح بقية المنتجات من الروابط أعلاه.',
  },
  ru: {
    confirmation: 'Ваш заказ подтверждён', receipt: 'Подтверждение оплаты', completed: 'Ваш заказ выполнен',
    unit: 'Цена за единицу', subtotal: 'Подытог', shipping: 'Стоимость доставки', total: 'Итого по заказу',
    deliveryPending: 'Уточняется при подтверждении', orderNumber: 'Номер заказа', items: 'Ваши товары', lineTotal: 'Сумма',
    due: 'Сумма к оплате', paid: 'Оплачено', track: 'Посмотреть заказ',
    product: 'Посмотреть товар', qr: 'QR-коды товаров (во вложении)', overflow: 'Остальные товары доступны по ссылкам выше.',
  },
} as const;

const hasProductQr = (event: OrderStatus) => event === 'accepted' || event === 'completed';
const MAX_PRODUCT_QR_ATTACHMENTS = 8;
const LOGO_FILENAME = 'mirbahce-email-logo.png';
const LOGO_CID = 'mirbahce-wordmark@mirbahce';
let logoRead: Promise<Buffer | undefined> | undefined;
function readLogo() {
  return logoRead ??= readFile(join(process.cwd(), 'public', 'assets', 'controls', LOGO_FILENAME))
    .catch(() => undefined);
}
const escape = (value: string) => value.replace(/[&<>"']/g, character =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character] || character);

export async function buildOrderMessage({
  id, event, locale, customer, paid, snapshot, products, origin, trackingUrl, preview = false,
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
  preview?: boolean;
}) {
  const copy = emailCopy[locale];
  const title = customer && event === 'accepted' ? copy.confirmation :
    customer && event === 'completed' ? (paid ? copy.receipt : copy.completed) :
    orderLabel(event, locale);
  const totalLabel = customer && event === 'completed' ? (paid ? copy.paid : copy.due) :
    customer && event === 'accepted' && !paid ? copy.due : copy.total;
  const deliveryPending = snapshot.deliveryFeePending === true;
  const formatter = new Intl.NumberFormat(locale, { style: 'currency', currency: snapshot.currency });
  const money = (amount: string) => formatter.format(Number(amount));
  const productById = new Map(products.map(product => [product.id, product]));
  const lines = snapshot.lines.map(line => {
    const name = line.quantity + ' × ' + line.name;
    const label = [name, line.option].filter(Boolean).join(' · ');
    const unit = copy.unit + ': ' + money(line.unit);
    const amount = money(line.total);
    const detail = label + ' · ' + unit + ' · ' + amount;
    const view = { name, label, unit, amount, option: line.option, detail, url: undefined as string | undefined };
    const product = customer && hasProductQr(event) ? productById.get(line.id) : undefined;
    if (!product || product.status !== 'published' || product.data.placeholder) return view;
    const productUrl = new URL('/' + locale + '/urun/' + encodeURIComponent(product.slug), origin);
    if (line.variant && product.data.variants.some(variant => variant.id === line.variant && variant.published !== false))
      productUrl.searchParams.set('variant', line.variant);
    return { ...view, url: productUrl.href };
  });
  const links = [...new Map(lines.flatMap(line => line.url ? [[line.url, line.label] as const] : [])).entries()];
  const attached = links.slice(0, MAX_PRODUCT_QR_ATTACHMENTS);
  const qrAttachments = await Promise.all(attached.map(async ([url], index) => ({
    filename: 'mirbahce-product-' + (index + 1) + '.png',
    content: await QRCode.toBuffer(url, { type: 'png', errorCorrectionLevel: 'M', width: 260, margin: 4 }),
    contentType: 'image/png',
  })));
  const logo = await readLogo();
  const logoSrc = logo && (preview ? 'data:image/png;base64,' + logo.toString('base64') : 'cid:' + LOGO_CID);
  const amounts = [
    { label: copy.subtotal, amount: money(snapshot.subtotal) },
    { label: copy.shipping, amount: deliveryPending ? copy.deliveryPending : money(snapshot.shipping) },
    ...(deliveryPending ? [] : [{ label: totalLabel, amount: money(snapshot.total), emphasis: true }]),
  ];
  const totals = amounts.map(row => row.label + ': ' + row.amount);
  const qrNotes = attached.length ? [
    copy.qr,
    ...attached.map(([, label], index) => qrAttachments[index].filename + ': ' + label),
    ...(links.length > attached.length ? [copy.overflow] : []),
  ] : [];
  const start = locale === 'ar' ? 'right' : 'left';
  const end = locale === 'ar' ? 'left' : 'right';
  const font = 'font-family:Arial,Helvetica,sans-serif;';
  const logoMarkup = logoSrc
    ? '<img src="' + logoSrc + '" width="198" height="40" alt="Mirbahçe" style="display:block;border:0;width:198px;max-width:100%;height:auto;">'
    : '<strong style="letter-spacing:2px;color:#223d32;">MIRBAHÇE</strong>';
  const lineRows = lines.map(line => '<tr><td style="padding:15px 0;border-bottom:1px solid #e9ece8;text-align:' + start +
    ';word-break:break-word;"><strong style="color:#17332a;font-size:15px;line-height:22px;">' + escape(line.name) +
    '</strong><br><span style="font-size:13px;line-height:21px;color:#4d6258;">' +
    escape([line.option, line.unit].filter(Boolean).join(' · ')) + '</span>' +
    (line.url ? '<br><a href="' + escape(line.url) + '" style="font-size:13px;line-height:21px;color:#246647;">' +
      escape(copy.product) + '</a>' : '') +
    '</td><td width="28%" style="padding:15px 0;border-bottom:1px solid #e9ece8;text-align:' + end +
    ';vertical-align:top;font-size:15px;line-height:22px;color:#17332a;"><strong>' + escape(line.amount) + '</strong></td></tr>').join('');
  const amountRows = amounts.map(row => {
    const style = row.emphasis ? 'padding:12px 0 0;border-top:1px solid #c6d5cb;font-size:17px;font-weight:bold;' :
      'padding:4px 0 8px;font-size:14px;';
    return '<tr><td style="' + style + 'text-align:' + start + ';">' + escape(row.label) +
      '</td><td style="' + style + 'text-align:' + end + ';">' + escape(row.amount) + '</td></tr>';
  }).join('');
  return {
    subject: 'Mirbahçe · ' + title + ' · ' + id,
    text: ['Mirbahçe', title, copy.orderNumber + ': ' + id, '', ...lines.map(line => line.detail + (line.url ? '\n' + line.url : '')),
      '', ...totals, '', ...qrNotes, '', copy.track + ': ' + trackingUrl].join('\n'),
    html: '<div lang="' + locale + '" dir="' + (locale === 'ar' ? 'rtl' : 'ltr') + '" style="' + font +
      'background:#f0f3ee;color:#17332a;margin:0;padding:20px 8px;">' +
      '<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="width:100%;max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #dde6df;border-radius:14px;">' +
      '<tr><td align="center" style="padding:25px 16px 22px;">' + logoMarkup + '</td></tr>' +
      '<tr><td bgcolor="#163e32" style="background:#163e32;color:#ffffff;padding:25px 24px;text-align:' + start +
      ';"><h1 style="font-size:26px;line-height:32px;margin:0 0 9px;font-weight:700;color:#ffffff;">' + escape(title) +
      '</h1><p style="margin:0;color:#dfeddf;font-size:13px;line-height:19px;word-break:break-word;">' +
      escape(copy.orderNumber) + ': <bdi>' + escape(id) + '</bdi></p></td></tr>' +
      '<tr><td style="padding:23px 24px 0;"><table width="100%" cellspacing="0" cellpadding="0" style="width:100%;border-collapse:collapse;table-layout:fixed;">' +
      '<tr><th scope="col" style="padding:0 0 8px;border-bottom:1px solid #dde6df;text-align:' + start + ';font-size:14px;">' +
      escape(copy.items) + '</th><th scope="col" width="28%" style="padding:0 0 8px;border-bottom:1px solid #dde6df;text-align:' +
      end + ';font-size:14px;">' + escape(copy.lineTotal) + '</th></tr>' + lineRows + '</table></td></tr>' +
      '<tr><td style="padding:19px 24px 0;"><table role="presentation" width="100%" cellspacing="0" cellpadding="0" ' +
      'style="width:100%;color:#17332a;background:#edf4ef;border:1px solid #e0e9e1;border-radius:10px;padding:13px 14px;">' +
      amountRows + '</table></td></tr>' +
      (qrNotes.length ? '<tr><td style="padding:18px 24px 0;text-align:' + start +
        ';"><p style="margin:0;font-size:12px;line-height:19px;color:#4d6258;">' + qrNotes.map(escape).join('<br>') + '</p></td></tr>' : '') +
      '<tr><td style="padding:22px 24px 26px;text-align:' + start + ';"><a href="' + escape(trackingUrl) +
      '" style="display:inline-block;background:#163e32;border:1px solid #163e32;border-radius:8px;padding:11px 16px;color:#ffffff;font-size:14px;font-weight:bold;text-decoration:none;">' +
      escape(copy.track) + '</a></td></tr></table></div>',
    attachmentNames: qrAttachments.map(attachment => attachment.filename),
    attachments: preview ? [] : [
      ...qrAttachments,
      ...(logo ? [{
        filename: LOGO_FILENAME, content: logo, contentType: 'image/png', cid: LOGO_CID, contentDisposition: 'inline' as const,
      }] : []),
    ],
  };
}
