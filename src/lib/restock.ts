import { randomUUID } from 'node:crypto';
import nodemailer from 'nodemailer';
import { z } from 'zod';
import { execute, rows, transaction } from './db';
import { checkoutPrivacyNotice, lockCommerce } from './commerce';
import { id, loc, slug, type Locale } from './model';
import { catalogue, categoryTrail, categories, readProduct, site } from './store';
import { HttpError, appOrigin } from './security';
import { dueMail } from './mail-retry';
import { verifiedAvailability, type Inventory } from './stock';

export function normalizeRestockPhone(input: string) {
  const compact = input.replace(/[().\s-]/g, '');
  const normalized = /^05\d{9}$/.test(compact) ? '+90' + compact.slice(1) :
    /^5\d{9}$/.test(compact) ? '+90' + compact : compact;
  return /^\+[1-9]\d{7,14}$/.test(normalized) ? normalized : null;
}

export const restockInput = z.object({
  product: id, variant: slug.or(z.literal('')),
  email: z.email().max(254).transform(value => value.toLowerCase()).optional(),
  phone: z.string().trim().max(35).transform((value, ctx) => {
    const number = normalizeRestockPhone(value);
    if (number) return number;
    ctx.addIssue({ code: 'custom', message: 'Geçerli bir telefon numarası girin.' });
    return z.NEVER;
  }).optional(),
  locale: z.enum(['tr','en','ar','ru']),
}).refine(value => Boolean(value.email) !== Boolean(value.phone), {
  message: 'E-posta veya telefon bilgilerinden yalnızca birini girin.',
});
type Input = z.infer<typeof restockInput>;
type ManualAlert = {
  id: string; product_id: string; variant: string; channel: 'email' | 'phone';
  recipient: string; locale: Locale; created_at: string;
};
type Alert = { id: string; product_id: string; variant: string; email: string; locale: Locale };
const titles = {
  tr: 'Ürün yeniden stokta', en: 'Your item is back in stock',
  ar: 'عاد المنتج إلى المخزون', ru: 'Товар снова в наличии',
};
export function restockConfigured() {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_FROM &&
    (process.env.MAIL_CRON_SECRET?.length ?? 0) >= 32);
}
async function restockTableAvailable(table: 'restock_alerts' | 'restock_manual_alerts') {
  try { await rows('SELECT id FROM ' + table + ' LIMIT 0'); return true; }
  catch (error) {
    if ((error as { code?: string }).code !== 'ER_NO_SUCH_TABLE') throw error;
    return false;
  }
}
export async function restockAvailable() {
  return restockTableAvailable('restock_manual_alerts');
}
export async function pruneManualRestockAlerts() {
  if (await restockAvailable())
    await execute('DELETE FROM restock_manual_alerts WHERE expires_at<=UTC_TIMESTAMP(3) LIMIT 500');
}
export async function subscribeRestock(input: Input) {
  if (!await restockAvailable()) throw new HttpError(503,'Stok bildirimi şu anda kullanılamıyor.');
  return transaction(async cx => {
    await lockCommerce(cx);
    const store = await site(cx);
    if (!store.languages.includes(input.locale) || !checkoutPrivacyNotice(store, input.locale))
      throw new HttpError(503, 'Stok bildirimi şu anda kullanılamıyor.');

    const [row] = await rows<Parameters<typeof readProduct>[0]>(
      'SELECT * FROM products WHERE id=? AND status=\'published\'', [input.product], cx,
    );
    if (!row) throw new HttpError(404,'Ürün bulunamadı.');
    const product = readProduct(row);
    const cats = await categories(cx);
    const category = cats.find(cat => cat.id === product.categoryId);
    const option = product.data.variants.find(item => item.id === input.variant);
    if (product.data.placeholder || categoryTrail(cats, category).some(cat => !cat.published) ||
      (product.data.variants.length ? !option || option.published === false : Boolean(input.variant))) {
      throw new HttpError(404,'Ürün bulunamadı.');
    }
    const [stock] = await rows<Inventory>(
      'SELECT * FROM inventory WHERE product_id=? AND variant=?', [input.product,input.variant], cx,
    );
    if (verifiedAvailability(stock, product.data.availability, option?.availability) !== 'out-of-stock')
      throw new HttpError(409,'Ürün şu anda stokta. Sayfayı yenileyin.');
    const channel = input.email ? 'email' : 'phone';
    const recipient = input.email ?? input.phone!;
    if (input.email && restockConfigured()) {
      await execute(
        "DELETE FROM restock_alerts WHERE product_id=? AND variant=? AND email=? AND expires_at<=UTC_TIMESTAMP(3)",
        [input.product, input.variant, recipient], cx,
      );
      await execute(
        "INSERT INTO restock_alerts (id,product_id,variant,email,locale,expires_at) VALUES (?,?,?,?,?,DATE_ADD(UTC_TIMESTAMP(3),INTERVAL 90 DAY)) ON DUPLICATE KEY UPDATE id=id",
        [randomUUID(), input.product, input.variant, recipient, input.locale], cx,
      );
      await execute("DELETE FROM restock_manual_alerts WHERE product_id=? AND variant=? AND channel='email' AND recipient=?",
        [input.product, input.variant, recipient], cx);
      return 'automatic' as const;
    }
    await execute(
      'DELETE FROM restock_manual_alerts WHERE product_id=? AND variant=? AND channel=? AND recipient=? AND expires_at<=UTC_TIMESTAMP(3)',
      [input.product, input.variant, channel, recipient], cx,
    );
    await execute(
      "INSERT INTO restock_manual_alerts (id,product_id,variant,channel,recipient,locale,expires_at) VALUES (?,?,?,?,?,?,DATE_ADD(UTC_TIMESTAMP(3),INTERVAL 90 DAY)) ON DUPLICATE KEY UPDATE id=id",
      [randomUUID(), input.product, input.variant, channel, recipient, input.locale], cx,
    );
    return 'manual' as const;
  });
}
export async function manualRestockAlerts() {
  if (!(await restockAvailable())) return [];
  await pruneManualRestockAlerts();
  const [alerts, { items }] = await Promise.all([
    rows<ManualAlert & { quantity: number | null; tracking: number | null }>(
      "SELECT a.id,a.product_id,a.variant,a.channel,a.recipient,a.locale,a.created_at,i.quantity,i.tracking FROM restock_manual_alerts a LEFT JOIN inventory i ON i.product_id=a.product_id AND i.variant=a.variant WHERE a.expires_at>UTC_TIMESTAMP(3) ORDER BY CASE WHEN i.tracking=1 AND i.quantity>0 THEN 0 ELSE 1 END,a.created_at LIMIT 100",
    ),
    catalogue(),
  ]);
  const byId = new Map(items.map(item => [item.id, item]));
  return alerts.flatMap(alert => {
    const product = byId.get(alert.product_id);
    if (!product || product.data.placeholder) return [];
    const variant = product.data.variants.find(item => item.id === alert.variant);
    if (product.data.variants.length ? !variant || variant.published === false : Boolean(alert.variant)) return [];
    const ready = Boolean(alert.tracking && (alert.quantity ?? 0) > 0 &&
      product.data.availability !== 'out-of-stock' && variant?.availability !== 'out-of-stock');
    const name = [loc(product.data.name, 'tr'), variant && loc(variant.name, 'tr')].filter(Boolean).join(' · ');
    const translatedName = [loc(product.data.name, alert.locale), variant && loc(variant.name, alert.locale)].filter(Boolean).join(' · ');
    const url = appOrigin() + '/' + alert.locale + '/urun/' + product.slug +
      (alert.variant ? '?variant=' + encodeURIComponent(alert.variant) : '');
    const contact = ready ? alert.recipient : null;
    const message = [titles[alert.locale], translatedName, url].join('\n');
    return [{ id: alert.id, channel: alert.channel, name, contact, message }];
  }).sort((a, b) => Number(Boolean(b.contact)) - Number(Boolean(a.contact)));
}

const due = dueMail('state','updated_at','attempts');
export async function deliverRestockAlerts() {
  if (!restockConfigured() || !await restockTableAvailable('restock_alerts')) return 0;
  await execute('DELETE FROM restock_alerts WHERE expires_at<=UTC_TIMESTAMP(3) LIMIT 200');
  const jobs = await rows<Alert>(
    "SELECT a.id,a.product_id,a.variant,a.email,a.locale FROM restock_alerts a JOIN products p ON p.id=a.product_id JOIN inventory i ON i.product_id=a.product_id AND i.variant=a.variant WHERE p.status='published' AND i.tracking=1 AND i.quantity>0 AND COALESCE(JSON_UNQUOTE(JSON_EXTRACT(p.data,'$.availability')),'') <> 'out-of-stock' AND a.expires_at>UTC_TIMESTAMP(3) AND " +
    due.replace(/\b(state|updated_at|attempts)\b/g,'a.$1') + ' ORDER BY a.updated_at LIMIT 8',
  );
  const cats = await categories();
  const secure = process.env.SMTP_SECURE === 'true';
  const transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST, port: Number(process.env.SMTP_PORT || (secure ? 465 : 587)),
    secure, requireTLS: !secure,
    auth: process.env.SMTP_USER ? {user:process.env.SMTP_USER, pass:process.env.SMTP_PASSWORD} : undefined,
    disableFileAccess: true, disableUrlAccess: true,
    connectionTimeout: 4500, greetingTimeout: 4500, socketTimeout: 6500,
  });
  let sent = 0;
  for (const alert of jobs) {
    const [row] = await rows<Parameters<typeof readProduct>[0]>(
      "SELECT * FROM products WHERE id=? AND status='published'", [alert.product_id],
    );
    const product = row && readProduct(row);
    if (!product || product.data.placeholder || categoryTrail(cats,cats.find(cat => cat.id === product.categoryId)).some(cat => !cat.published)) continue;
    const option = product.data.variants.find(item => item.id === alert.variant);
    if (product.data.variants.length && (!option || option.published === false || option.availability === 'out-of-stock')) continue;
    const claim = await execute(
      "UPDATE restock_alerts SET state='sending',attempts=attempts+1,updated_at=UTC_TIMESTAMP(3) WHERE id=? AND expires_at>UTC_TIMESTAMP(3) AND "+due, [alert.id],
    );
    if (!claim.affectedRows) continue;
    try {
      const origin = appOrigin();
      const title = titles[alert.locale] ?? titles.tr;
      const url = origin+'/'+alert.locale+'/urun/'+product.slug+(alert.variant?'?variant='+encodeURIComponent(alert.variant):'');
      const name = loc(product.data.name,alert.locale);
      const result = await transport.sendMail({
        from: process.env.SMTP_FROM, to: alert.email,
        subject: 'Mirbahçe · '+title,
        messageId:'<restock.'+alert.id+'@'+new URL(origin).hostname+'>',
        text: [title, name, option ? loc(option.name,alert.locale) : '', url].filter(Boolean).join('\n'),
      });
      if (!result.accepted.length) throw new Error('SMTP recipient not accepted');
    } catch {
      await execute("UPDATE restock_alerts SET state='failed',updated_at=UTC_TIMESTAMP(3) WHERE id=?",[alert.id]);
      continue;
    }
    await execute('DELETE FROM restock_alerts WHERE id=?',[alert.id]);
    sent++;
  }
  return sent;
}
