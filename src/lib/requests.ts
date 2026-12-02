import nodemailer from 'nodemailer';
import { dueMail } from './mail-retry';
import { execute, rows, transaction, json } from './db';
import { HttpError, appOrigin } from './security';
import { loc, type Product, type QuoteInput } from './model';
import { site } from './store';

const smtpEnabled = (recipient: string) =>
  Boolean(recipient && process.env.SMTP_HOST && process.env.SMTP_FROM);

export async function saveRequest(input: QuoteInput) {
  const settings = await site();
  if (!settings.languages.includes(input.locale))
    throw new HttpError(400, 'Dil kullanılamıyor.');
  const enabled = smtpEnabled(
    settings.notificationTo || process.env.NOTIFICATION_TO || '',
  );
  const result = await transaction(async (cx) => {
    try {
      await execute(
        'INSERT INTO requests (id,name,company,phone,email,message,notes,notification) VALUES (?,?,?,?,?,?,?,?)',
        [
          input.id,
          input.name,
          input.company,
          input.phone,
          input.email,
          input.message,
          '',
          enabled ? 'pending' : 'disabled',
        ],
        cx,
      );
    } catch (error) {
      if ((error as { code?: string }).code !== 'ER_DUP_ENTRY') throw error;
      const [previous] = await rows<
        Pick<QuoteInput, 'email' | 'name' | 'phone' | 'company' | 'message'>
      >(
        'SELECT email,name,phone,company,message FROM requests WHERE id=?',
        [input.id],
        cx,
      );
      if (
        !previous ||
        (['email', 'name', 'phone', 'company', 'message'] as const).some(
          (key) => previous[key] !== input[key],
        )
      )
        throw new HttpError(409, 'Talep numarası zaten kullanılıyor.');
      return enabled;
    }
    const productIds = [...new Set(input.items.map((item) => item.id))];
    const known = new Map<
      string,
      { slug: string; data: Product['data']; category_id: string | null }
    >();
    if (productIds.length) {
      const result = await rows<{
        id: string;
        slug: string;
        data: unknown;
        category_id: string | null;
      }>(
        "SELECT id,slug,data,category_id FROM products WHERE status='published' AND id IN (" +
          productIds.map(() => '?').join(',') +
          ') FOR UPDATE',
        productIds,
        cx,
      );
      for (const row of result)
        known.set(row.id, {
          slug: row.slug,
          data: json(row.data),
          category_id: row.category_id,
        });
    }
    const categoryStatuses = new Map(
      (
        await rows<{ id: string; parent_id: string | null; published: number }>(
          'SELECT id,parent_id,published FROM categories',
          [],
          cx,
        )
      ).map((category) => [category.id, category]),
    );
    const lines = new Map<string, number>();
    for (const [position, item] of input.items.entries()) {
      const product = known.get(item.id);
      const variation = product?.data.variants.find(
        (variant) => variant.id === item.variant && variant.published !== false,
      );
      const key = item.id + ':' + item.variant;
      if (
        !product ||
        product.data.placeholder ||
        (product.data.variants.length > 0 && !variation) ||
        (item.variant && !variation) ||
        lines.has(key)
      )
        throw new HttpError(
          400,
          'Bazı ürünler veya seçenekler güncellendi. Teklif listenizi kontrol edin.',
        );
      const trail = new Set<string>();
      for (let catId = product.category_id; catId;) {
        const category = categoryStatuses.get(catId);
        if (!category?.published || trail.has(catId))
          throw new HttpError(400, 'Bazı ürünler artık listelenmiyor.');
        trail.add(catId);
        catId = category.parent_id;
      }
      lines.set(key, item.quantity);
      await execute(
        'INSERT INTO request_items (request_id,position,product_id,name,slug,variant,variant_id,quantity) VALUES (?,?,?,?,?,?,?,?)',
        [
          input.id,
          position,
          item.id,
          loc(product.data.name, input.locale),
          product.slug,
          variation ? loc(variation.name, input.locale) : '',
          variation?.id || '',
          item.quantity,
        ],
        cx,
      );
    }
    return enabled;
  });
  return result;
}

// Adapted from Nero Home's database-backed SMTP claim and plain-text notification.
export const dueQuoteMail = dueMail('notification', 'notification_at', 'notification_attempts');

export async function notify(id: string, automatic = false) {
  const recipient =
    (await site()).notificationTo || process.env.NOTIFICATION_TO || '';
  if (!smtpEnabled(recipient)) return { sent: false, disabled: true };
  const claim = await execute(
    "UPDATE requests SET notification='sending',notification_attempts=notification_attempts+1,notification_at=UTC_TIMESTAMP(3) WHERE id=? AND " +
      (automatic ? dueQuoteMail : "(notification IN ('disabled','pending','failed') OR (notification='sending' AND notification_at<DATE_SUB(UTC_TIMESTAMP(3),INTERVAL 15 MINUTE)))"),
    [id],
  );
  if (!claim.affectedRows) return { sent: false, disabled: false };
  try {
    const [request] = await rows<QuoteInput>(
      'SELECT name,company,phone,email,message FROM requests WHERE id=?',
      [id],
    );
    const items = await rows<{
      name: string;
      variant: string;
      quantity: number;
    }>(
      'SELECT name,variant,quantity FROM request_items WHERE request_id=? ORDER BY position',
      [id],
    );
    const transport = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT || 587),
      secure: process.env.SMTP_SECURE === 'true',
      requireTLS: process.env.SMTP_SECURE !== 'true',
      auth: process.env.SMTP_USER
        ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD }
        : undefined,
      connectionTimeout: 5000,
      greetingTimeout: 5000,
      socketTimeout: 8000,
      disableFileAccess: true,
      disableUrlAccess: true,
    });
    const result = await transport.sendMail({
      from: process.env.SMTP_FROM,
      to: recipient,
      replyTo: request.email,
      subject: 'Mirbahçe · Yeni talep · ' + id,
      text: [
        request.name,
        request.company,
        request.phone,
        request.email,
        '',
        ...items.map(
          (item) =>
            item.quantity +
            ' × ' +
            item.name +
            (item.variant ? ' / ' + item.variant : ''),
        ),
        '',
        request.message,
        '',
        appOrigin() + '/admin/talepler?q=' + id,
      ].join('\n'),
      messageId: '<' + id + '@' + new URL(appOrigin()).hostname + '>',
    });
    if (!result.accepted.length) throw new Error('SMTP rejected');
    await execute("UPDATE requests SET notification='sent',notification_at=UTC_TIMESTAMP(3) WHERE id=?", [id]);
    return { sent: true, disabled: false };
  } catch (error) {
    console.error(
      'Mirbahçe SMTP failure',
      (error as { code?: string })?.code || 'SMTP',
    );
    await execute("UPDATE requests SET notification='failed',notification_at=UTC_TIMESTAMP(3) WHERE id=?", [id]);
    return { sent: false, disabled: false };
  }
}
