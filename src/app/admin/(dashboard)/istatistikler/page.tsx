import Link from 'next/link';
import { Activity, ClipboardList, MessageCircle, Phone, Layers, Package, ShoppingBag } from 'lucide-react';
import { Card } from '@/components/admin/ui';
import { rows } from '@/lib/db';
import { adminPage } from '@/lib/security';
import { catalogue } from '@/lib/store';

export default async function Page() {
  await adminPage();
  const [traffic, [orders], { cats, items }] = await Promise.all([
    rows<{ kind: string; subject: string; hits: number }>("SELECT kind,subject,SUM(hits) AS hits FROM storefront_activity WHERE day >= DATE_SUB(UTC_DATE(),INTERVAL 29 DAY) GROUP BY kind,subject ORDER BY hits DESC"),
    rows<{ received: number; completed: number }>("SELECT COUNT(*) AS received, COALESCE(SUM(status='completed'),0) AS completed FROM commerce_orders WHERE created_at >= DATE_SUB(UTC_TIMESTAMP(),INTERVAL 30 DAY)"),
    catalogue(),
  ]);
  const sum = (kind: string) => traffic.filter(row => row.kind === kind).reduce((total, row) => total + Number(row.hits), 0);
  const cards = [
    ['Ürün görüntüleme', sum('product'), Package], ['Kategori görüntüleme', sum('category'), Layers],
    ['WhatsApp tıklaması', sum('whatsapp'), MessageCircle], ['Telefon tıklaması', sum('phone'), Phone],
    ['Sepete ekleme', sum('bag-add'), ShoppingBag], ['Ödeme başlangıcı', sum('checkout-start'), Activity], ['Teklif başlangıcı', sum('quote-start'), ClipboardList],
    ['Alınan sipariş', orders?.received ?? 0, ClipboardList], ['Tamamlanan sipariş', orders?.completed ?? 0, Activity],
  ] as const;
  return <section className="admin-stack">
    <div className="admin-heading"><div><h1>İstatistikler</h1><p>Son 30 günün ziyaret ve sipariş hareketleri</p></div></div>
    <div className="admin-metrics">{cards.map(([label, value, Icon]) => <Card key={label}><Icon size={20} /><span>{label}</span><strong>{value}</strong></Card>)}</div>
    <div className="studio-order-detail">
      {(['product', 'category', 'bag-add'] as const).map(kind => <Card key={kind}>
        <h2>{kind === 'bag-add' ? 'Sepete en çok eklenenler' : kind === 'product' ? 'İlgi gören ürünler' : 'İlgi gören kategoriler'}</h2>
        {traffic.some(row => row.kind === kind) ? traffic.filter(row => row.kind === kind).slice(0, 8).map(row => {
          const item = (kind === 'category' ? cats : items).find(value => value.slug === row.subject);
          return <div className="admin-between" key={row.subject}><span>{item?.data.name.tr ?? row.subject}</span><strong>{row.hits}</strong></div>;
        }) : <p>Bu dönemde görüntüleme kaydı yok.</p>}
      </Card>)}
    </div>
    <Card><p>Ziyaret ve tıklama toplamları yalnızca izin veren ziyaretçileri kapsar. Sipariş toplamları tüm siparişleri kapsar.</p>
      <Link href="/admin/siparisler">Siparişleri görüntüle</Link></Card>
  </section>;
}
