import { notFound } from 'next/navigation';
import { lookupOrder } from '@/lib/commerce';
import { json, rows } from '@/lib/db';
import {
  orderLabel,
  type Snapshot,
  type OrderStatus,
} from '@/lib/commerce-model';
import { saleText } from '@/lib/checkout-copy';
import { localeParam } from '@/lib/seo';
export const metadata = {
  robots: { index: false, follow: false },
  referrer: 'no-referrer' as const,
};
export default async function Page({
  params,
}: {
  params: Promise<{ locale: string; id: string; token: string }>;
}) {
  const { id, token } = await params;
  const locale = await localeParam(params);
  const order = await lookupOrder(id, token);
  if (!order) notFound();
  const snapshot = json<Snapshot>(order.snapshot);
  const events = await rows<{ status: OrderStatus; created_at: string }>(
    'SELECT status,created_at FROM commerce_order_events WHERE order_id=? ORDER BY created_at',
    [id],
  );
  return (
    <main className="shell subpage">
      <div className="subpage-heading">
        <h1>{orderLabel(order.status, locale)}</h1>
        <p>
          <code>{id}</code>
        </p>
        {order.status === 'pending' && <p>{saleText(locale, 'received')}</p>}
      </div>
      <div className="quote-summary">
        <h2>{saleText(locale, 'bag')}</h2>
        {snapshot.lines.map((line) => (
          <p key={line.id + ':' + line.variant}>
            {line.quantity} × {line.name}
            {line.option && ' · ' + line.option}
          </p>
        ))}
        <p>
          {saleText(locale, snapshot.method)} · {snapshot.fulfilment}
        </p>
        <p>
          {saleText(locale, order.paid ? 'paid' : 'unpaid')} ·{' '}
          {new Intl.NumberFormat(locale, {
            style: 'currency',
            currency: snapshot.currency,
          }).format(Number(snapshot.total))}
        </p>
        <ol>
          {events.map((event) => (
            <li key={event.status}>
              {orderLabel(event.status, locale)} ·{' '}
              {new Intl.DateTimeFormat(locale, {
                dateStyle: 'medium',
                timeStyle: 'short',
                timeZone: 'Europe/Istanbul',
              }).format(new Date(event.created_at.replace(' ', 'T') + 'Z'))}
            </li>
          ))}
        </ol>
      </div>
    </main>
  );
}
