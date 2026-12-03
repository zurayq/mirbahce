import Link from 'next/link';
import { ArrowLeft, ArrowRight, Mail, Phone, Package } from 'lucide-react';
import { OrderForm } from '@/components/admin/commerce';
import { Badge, Card, Button } from '@/components/admin/ui';
import { Picture } from '@/components/pictures';
import { rows, json } from '@/lib/db';
import { transitions, type OrderRow } from '@/lib/commerce';
import { orderLabel, status, type Snapshot } from '@/lib/commerce-model';
import { adminPage } from '@/lib/security';
import { formatMoney } from '@/lib/store';
import { emptyTranslation, type Site } from '@/lib/model';
import { whatsApp } from '@/lib/paths';

const tabs = [
  ['', 'Tümü'], ['new', 'Yeni siparişler'], ['pending', 'Onay bekleyen'], ['accepted', 'Onaylanan'],
  ['preparing', 'Hazırlanıyor'], ['ready', 'Teslime hazır'], ['dispatched', 'Yola çıktı'],
  ['completed', 'Tamamlanan'], ['cancelled', 'İptal edilen'], ['rejected', 'Reddedilen'],
] as const;
const money = (snapshot: Snapshot, value: string) => formatMoney(value, snapshot.currency as Site['currency'], 'tr');
const date = (value: string) => new Intl.DateTimeFormat('tr-TR', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Europe/Istanbul' }).format(new Date(value.replace(' ', 'T') + 'Z'));
const method = (snapshot: Snapshot) => snapshot.method === 'pickup' ? 'Mağazada öde' : 'Kapıda öde';
const totalQuantity = (snapshot: Snapshot) => snapshot.lines.reduce((total, line) => total + line.quantity, 0);
const image = (src: string) => ({ src, alt: emptyTranslation });

export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string; state?: string; id?: string }> }) {
  await adminPage();
  const input = await searchParams;
  const query = typeof input.q === 'string' ? input.q.trim().slice(0, 254) : '';
  const key = typeof input.id === 'string' && /^[\da-f-]{36}$/i.test(input.id) ? input.id : '';
  const parsed = status.safeParse(input.state);
  const state = parsed.success ? parsed.data : input.state === 'new' ? 'new' : '';
  const params: string[] = [];
  const where: string[] = [];
  if (key) { where.push('id=?'); params.push(key); }
  else {
    if (query) {
      const contains = query.replace(/[!%_]/g, '!$&') + '%';
      where.push("(id LIKE ? ESCAPE '!' OR email LIKE ? ESCAPE '!' OR JSON_UNQUOTE(JSON_EXTRACT(snapshot,'$.name')) LIKE ? ESCAPE '!')");
      params.push(contains, contains, contains);
    }
    if (state === 'new') where.push("status='pending' AND created_at>=DATE_SUB(UTC_TIMESTAMP(),INTERVAL 7 DAY)");
    else if (state) { where.push('status=?'); params.push(state); }
  }
  const orders = await rows<OrderRow>(
    'SELECT * FROM commerce_orders' + (where.length ? ' WHERE ' + where.join(' AND ') : '') + ' ORDER BY created_at DESC LIMIT 50', params);
  const selected = key ? orders[0] : undefined;
  const listHref = (nextState: string) => '/admin/siparisler?' + new URLSearchParams({ state: nextState, q: query });
  if (selected) {
    const snapshot = json<Snapshot>(selected.snapshot);
    const jobs = await rows<{ event: string; recipient: string; state: string; attempts: number }>(
      'SELECT event,recipient,state,attempts FROM commerce_mail WHERE order_id=?', [selected.id]);
    const phone = snapshot.phone.replace(/[^\d+]/g, '');
    const contact = phone.startsWith('+') ? phone.slice(1) : /^0\d{10}$/.test(phone) ? '90' + phone.slice(1) : /^5\d{9}$/.test(phone) ? '90' + phone : '';
    return <section className="admin-stack">
      <Link href={listHref(state)} className="admin-back"><ArrowLeft size={17} /> Siparişlere dön</Link>
      <div className="admin-heading"><div><h1>{snapshot.name}</h1><p>{selected.id} · {date(selected.created_at)}</p></div>
        <Badge tone={selected.status === 'pending' ? 'amber' : 'neutral'}>{orderLabel(selected.status, 'tr')}</Badge>
      </div>
      <div className="studio-order-detail">
        <Card><h2>Siparişteki ürünler</h2>
          {snapshot.lines.map(line => <div className="studio-order-line" key={line.id + ':' + line.variant}>
            <span className="studio-order-photo"><Picture image={image(line.image)} locale="tr" sizes="70px" decorative /></span>
            <div><strong>{line.name}</strong><p>{[line.option, line.sku].filter(Boolean).join(' · ')}</p><p>{line.quantity} adet</p></div>
            <strong>{money(snapshot, line.total)}</strong>
          </div>)}
          <dl className="studio-order-totals"><div><dt>Ara toplam</dt><dd>{money(snapshot, snapshot.subtotal)}</dd></div>
            <div><dt>Teslimat</dt><dd>{snapshot.deliveryFeePending ? 'Ücret belirlenecek' : money(snapshot, snapshot.shipping)}</dd></div>
            <div><dt>{snapshot.deliveryFeePending ? 'Teslimat hariç' : 'Toplam'}</dt><dd>{money(snapshot, snapshot.total)}</dd></div></dl>
        </Card>
        <Card><h2>Müşteri ve teslimat</h2><strong>{snapshot.name}</strong>
          {snapshot.company && <p>{snapshot.company}</p>}
          <a className="studio-contact" href={'mailto:' + selected.email}><Mail size={16} />{selected.email}</a>
          {phone && <a className="studio-contact" href={'tel:' + phone}><Phone size={16} />{snapshot.phone}</a>}
          {contact && <a href={whatsApp(contact, 'Mirbahçe siparişiniz hakkında: ' + selected.id)} target="_blank" rel="noopener noreferrer">WhatsApp ile ulaş</a>}
          <h3>{method(snapshot)}</h3>
          <p>{snapshot.method === 'delivery' ? snapshot.address : snapshot.fulfilment}</p>
          {snapshot.method === 'pickup' && snapshot.address && <p><strong>İsteğe bağlı müşteri adresi:</strong> {snapshot.address}</p>}
          {snapshot.pin && <a className="studio-contact" target="_blank" rel="noreferrer" href={'https://www.google.com/maps/search/?api=1&query='+encodeURIComponent(snapshot.pin.lat+','+snapshot.pin.lng)}>{snapshot.method === 'delivery' ? 'Teslimat konumunu aç' : 'Konumu haritada aç'}</a>}
          {snapshot.message && <><h3>Sipariş notu</h3><p>{snapshot.message}</p></>}
        </Card>
      </div>
      <Card><h2>Sipariş işlemleri</h2>
        <OrderForm key={selected.status + selected.paid} id={selected.id} status={selected.status}
          paid={Boolean(selected.paid)} notes={selected.notes}
          method={snapshot.method} shipping={snapshot.shipping} currency={snapshot.currency} deliveryFeePending={snapshot.deliveryFeePending}
          next={transitions[selected.status].filter(item => snapshot.method === 'pickup' ? item !== 'dispatched' : item !== 'ready')}
          retry={jobs.some(job => job.state !== 'sent')} />
        {!!jobs.length && <details className="admin-details"><summary>E-posta durumu</summary>
          {jobs.map(job => <p key={job.event + job.recipient}>{job.event} · {job.recipient} · {job.state} ({job.attempts})</p>)}
        </details>}
      </Card>
    </section>;
  }
  return <section className="admin-stack">
    <div className="admin-heading"><div><h1>Siparişler</h1><p>Gelen siparişleri, hazırlığı ve teslimatı takip edin.</p></div></div>
    <nav className="studio-tabs" aria-label="Sipariş durumları">
      {tabs.map(([value, label]) => <Link key={value} href={listHref(value)} aria-current={value === state ? 'page' : undefined}>{label}</Link>)}
    </nav>
    <Card><form className="admin-search">
      <input name="q" type="search" defaultValue={query} placeholder="Sipariş no, müşteri veya e-posta" aria-label="Sipariş no, müşteri veya e-posta" />
      <input name="state" type="hidden" value={state} /><Button type="submit">Ara</Button>
    </form></Card>
    {!orders.length && <Card className="studio-empty"><Package size={27} /><h2>Sipariş bulunamadı</h2><p>Yeni siparişler burada görünür.</p></Card>}
    {orders.map(order => {
      const snapshot = json<Snapshot>(order.snapshot);
      return <Card key={order.id} className="studio-order">
        <div><strong>{snapshot.name}</strong><small>{date(order.created_at)} · {order.id.slice(0, 8).toUpperCase()}</small>
          <Badge tone={order.status === 'pending' ? 'amber' : 'neutral'}>{orderLabel(order.status, 'tr')}</Badge></div>
        <div className="studio-order-thumbnails">{snapshot.lines.slice(0, 3).map(line => <span key={line.id + ':' + line.variant} className="studio-order-photo">
          <Picture image={image(line.image)} locale="tr" sizes="58px" decorative /></span>)}</div>
        <div><strong>{money(snapshot, snapshot.total)}</strong><small>{totalQuantity(snapshot)} adet · {method(snapshot)}{snapshot.deliveryFeePending ? ' · Teslimat hariç' : ''}</small>
          <small>{snapshot.lines.map(line => line.option).filter(Boolean).join(', ')}</small></div>
        <Button asChild variant="secondary"><Link href={listHref(state) + '&id=' + order.id}>Aç <ArrowRight size={16} /></Link></Button>
      </Card>;
    })}
  </section>;
}
