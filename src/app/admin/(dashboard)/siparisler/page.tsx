import { OrderForm } from '@/components/admin/commerce';
import { Card, Button } from '@/components/admin/ui';
import { rows, json } from '@/lib/db';
import { transitions, type OrderRow } from '@/lib/commerce';
import { orderLabel, type Snapshot } from '@/lib/commerce-model';
import { adminPage } from '@/lib/security';
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  await adminPage();
  const { q } = await searchParams;
  const query = typeof q === 'string' ? q.trim().slice(0, 254) : '';
  const orders = await rows<OrderRow>(
    'SELECT * FROM commerce_orders ' +
      (query ? 'WHERE id=? OR email=? ' : '') +
      'ORDER BY created_at DESC LIMIT 50',
    query ? [query, query] : [],
  );
  const mail = orders.length
    ? await rows<{
        order_id: string;
        event: string;
        recipient: string;
        state: string;
        attempts: number;
      }>(
        'SELECT * FROM commerce_mail WHERE order_id IN (' +
          orders.map(() => '?').join(',') +
          ')',
        orders.map((order) => order.id),
      )
    : [];
  return (
    <section className="admin-stack">
      <div className="admin-heading">
        <h1>Siparişler</h1>
      </div>
      <Card>
        <form className="admin-search">
          <input
            name="q"
            defaultValue={query}
            aria-label="Sipariş numarası veya e-posta"
          />
          <Button type="submit">Ara</Button>
        </form>
      </Card>
      {!orders.length && (
        <Card>
          <p>Sipariş bulunamadı.</p>
        </Card>
      )}
      {orders.map((order) => {
        const snapshot = json<Snapshot>(order.snapshot);
        const jobs = mail.filter((item) => item.order_id === order.id);
        return (
          <Card key={order.id}>
            <details className="admin-details">
              <summary>
                {orderLabel(order.status, 'tr')} · {snapshot.name} · {order.id}
              </summary>
              <p>
                {order.locale.toUpperCase()} · {order.email} · {snapshot.phone}{' '}
                · {snapshot.company}
              </p>
              <p>
                {snapshot.method === 'pickup' ? 'Mağazada Öde' : 'Kapıda Öde'} ·{' '}
                {snapshot.address || snapshot.fulfilment}
              </p>
              {snapshot.lines.map((line) => (
                <p key={line.id + ':' + line.variant}>
                  {line.quantity} × {line.name} {line.option} · {line.sku} ·{' '}
                  {line.total} {snapshot.currency}
                </p>
              ))}
              <p>
                Ara toplam {snapshot.subtotal} · Teslimat {snapshot.shipping} ·
                Toplam {snapshot.total} {snapshot.currency}
              </p>
              {snapshot.message && <p>{snapshot.message}</p>}
              {jobs.map((job) => (
                <p key={job.event + job.recipient}>
                  {job.event} · {job.recipient} · {job.state} ({job.attempts})
                </p>
              ))}
              <OrderForm
                key={order.status + order.paid}
                id={order.id}
                status={order.status}
                paid={Boolean(order.paid)}
                notes={order.notes}
                next={transitions[order.status].filter((item) =>
                  snapshot.method === 'pickup'
                    ? item !== 'dispatched'
                    : item !== 'ready',
                )}
                retry={jobs.some((job) => job.state !== 'sent')}
              />
            </details>
          </Card>
        );
      })}
    </section>
  );
}
