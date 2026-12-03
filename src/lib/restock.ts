import { randomUUID } from 'node:crypto';
import nodemailer from 'nodemailer';
import { z } from 'zod';
import { execute, rows, transaction } from './db';
import { lockCommerce } from './commerce';
import { id, loc, slug, type Locale } from './model';
import { categoryTrail, categories, readProduct } from './store';
import { HttpError, appOrigin } from './security';
import { dueMail } from './mail-retry';
import { verifiedAvailability, type Inventory } from './stock';

export const restockInput = z.object({
  product: id, variant: slug.or(z.literal('')), email: z.email().max(254),
  locale: z.enum(['tr','en','ar','ru']),
});
type Input = z.infer<typeof restockInput>;
type Alert = { id: string; product_id: string; variant: string; email: string; locale: Locale };
const titles = {
  tr: 'Ürün yeniden stokta', en: 'Your item is back in stock',
  ar: 'عاد المنتج إلى المخزون', ru: 'Товар снова в наличии',
};
export function restockConfigured() {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_FROM &&
    (process.env.MAIL_CRON_SECRET?.length ?? 0) >= 32);
}
export async function restockAvailable() {
  if (!restockConfigured()) return false;
  try { await rows('SELECT id FROM restock_alerts LIMIT 0'); return true; }
  catch (error) {
    if ((error as { code?: string }).code !== 'ER_NO_SUCH_TABLE') throw error;
    return false;
  }
}
export async function subscribeRestock(input: Input) {
  if (!await restockAvailable()) throw new HttpError(503,'Stok bildirimi şu anda kullanılamıyor.');
  return transaction(async cx => {
    await lockCommerce(cx);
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
    await execute(
      "INSERT INTO restock_alerts (id,product_id,variant,email,locale,expires_at) VALUES (?,?,?,?,?,DATE_ADD(UTC_TIMESTAMP(3),INTERVAL 90 DAY)) ON DUPLICATE KEY UPDATE id=id",
      [randomUUID(), input.product, input.variant, input.email.trim().toLowerCase(), input.locale], cx,
    );
  });
}

const due = dueMail('state','updated_at','attempts');
export async function deliverRestockAlerts() {
  if (!await restockAvailable()) return 0;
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
