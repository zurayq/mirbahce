import Link from 'next/link';
import { googleFeed } from '@/lib/google-feed';
import { rows } from '@/lib/db';
import { publicUrl } from '@/lib/store';
import { adminPage } from '@/lib/security';
import { Card } from '@/components/admin/ui';
export default async function Page() {
  await adminPage();
  const [feed, [last]] = await Promise.all([
    googleFeed(),
    rows<{ item_count: number; generated_at: string }>(
      'SELECT item_count,generated_at FROM commerce_feed_status WHERE id=1',
    ),
  ]);
  const ready = feed.reports.filter((item) => !item.reasons.length);
  const missingPrice = feed.reports.filter(item => item.reasons.some(reason => reason.toLocaleLowerCase('tr').includes('fiyat'))).length;
  const missingStock = feed.reports.filter(item => item.reasons.some(reason => /stok|bulunabilir|envanter/i.test(reason))).length;
  const metrics = [['Hazır', ready.length], ['Fiyat eksik', missingPrice], ['Stok doğrulaması eksik', missingStock],
    ['Hariç / eksik bilgi', feed.reports.length - ready.length]] as const;
  return (
    <section className="admin-stack">
      <div className="admin-heading">
        <h1>Google Alışveriş</h1>
      </div>
      <div className="admin-metrics">{metrics.map(([label, count]) => <Card key={label}><span>{label}</span><strong>{count}</strong></Card>)}</div>
      <Card>
        <h2>Türkiye · TRY</h2>
        <p>
          {ready.length} uygun kayıt / {feed.reports.length} incelenen kayıt
        </p>
        <p>
          {last
            ? 'Son oluşturma (UTC): ' +
              last.generated_at +
              ' · ' +
              last.item_count +
              ' kayıt'
            : 'Henüz başarılı akış isteği yok.'}
        </p>
        <p>
          Satış ayarlarında kapıda ödeme koşullarını onaylayın, SEO ayarlarından
          akışı açın ve ürünleri seçin. Hazır akış adresini Merchant Center veri
          kaynağında zamanlanmış alma için kullanabilirsiniz.
        </p>
        <p>
          Bu kontrol site içi veri hazırlığını gösterir. Google onayı ve
          eşitleme durumu Merchant Center üzerinden doğrulanır.
        </p>
        <p>
          <code>{publicUrl('/feeds/google-tr.xml')}</code>
        </p>
        <Link href="/admin/seo">SEO ve Google ayarları</Link>
      </Card>
      <Card>
        <h2>Ürün uygunluğu</h2>
        {feed.reports.map((item) => (
          <details key={item.key}>
            <summary>
              {item.name} · {item.reasons.length ? 'Hariç' : 'Hazır'}
            </summary>
            <ul>
              {item.reasons.map((reason) => (
                <li key={reason}>{reason}</li>
              ))}
            </ul>
          </details>
        ))}
      </Card>
    </section>
  );
}
