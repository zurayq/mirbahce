import { createHash, timingSafeEqual } from 'node:crypto';
import { rows } from '@/lib/db';
import { deliverOrderMail, dueOrderMail } from '@/lib/order-mail';
import { dueQuoteMail, notify } from '@/lib/requests';
import { deliverRestockAlerts, pruneManualRestockAlerts } from '@/lib/restock';
import type { OrderStatus } from '@/lib/commerce-model';

const hash = (value: string) => createHash('sha256').update(value).digest();

export async function POST(request: Request) {
  const key = process.env.MAIL_CRON_SECRET;
  if (!key || key.length < 32) return new Response(null, { status: 404 });
  if (!timingSafeEqual(hash(request.headers.get('authorization') || ''), hash('Bearer ' + key)))
    return new Response(null, { status: 401 });
  await pruneManualRestockAlerts();
  if (!process.env.SMTP_HOST || !process.env.SMTP_FROM)
    return Response.json({ orders: 0, quotations: 0, restock: 0, failures: 0 });

  const [orders, quotes] = await Promise.all([
    rows<{ order_id: string; event: OrderStatus; recipient: string }>(
      'SELECT order_id,event,recipient FROM commerce_mail WHERE ' + dueOrderMail + ' ORDER BY updated_at LIMIT 4',
    ),
    rows<{ id: string }>('SELECT id FROM requests WHERE ' + dueQuoteMail + ' ORDER BY notification_at LIMIT 4'),
  ]);
  const results = await Promise.allSettled([
    ...orders.map(job => deliverOrderMail(job.order_id, job)),
    ...quotes.map(job => notify(job.id, true)),
    deliverRestockAlerts(),
  ]);
  const failures = results.filter(result => result.status === 'rejected').length;
  if (failures) console.error('Mail maintenance failures', failures);
  const restock = results.at(-1);
  return Response.json({ orders: orders.length, quotations: quotes.length, restock: restock?.status === 'fulfilled' ? restock.value : undefined, failures }, { status: failures ? 500 : 200 });
}
