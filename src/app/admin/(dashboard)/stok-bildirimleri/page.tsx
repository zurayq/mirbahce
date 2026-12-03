import { revalidatePath } from 'next/cache';
import { adminPage } from '@/lib/security';
import { execute } from '@/lib/db';
import { id } from '@/lib/model';
import { manualRestockAlerts } from '@/lib/restock';
import { Button, Card } from '@/components/admin/ui';

async function completeAlert(form: FormData) {
  'use server';
  await adminPage();
  const item = id.safeParse(form.get('alert'));
  if (!item.success) return;
  await execute('DELETE FROM restock_manual_alerts WHERE id=?', [item.data]);
  revalidatePath('/admin/stok-bildirimleri');
}

export default async function RestockPage() {
  await adminPage();
  const alerts = await manualRestockAlerts();
  return (
    <section className="admin-stack">
      <div className="admin-heading"><h1>Stok Bildirimleri</h1></div>
      <Card>
        <p>Ürün yeniden stokta olduğunda iletişim bilgisi görünür. Mesajı kendiniz gönderin, ardından talebi tamamlayın. Onaylanan talepler silinir; diğerleri 90 gün sonra sona erer.</p>
      </Card>
      {!alerts.length && <Card><p>Bekleyen manuel stok bildirimi yok.</p></Card>}
      {alerts.map(alert => {
        const href = !alert.contact ? '' : alert.channel === 'phone'
          ? 'sms:' + alert.contact
          : 'mailto:' + encodeURIComponent(alert.contact) + '?subject=' + encodeURIComponent('Mirbahçe · Stok bildirimi') + '&body=' + encodeURIComponent(alert.message);
        return (
          <Card key={alert.id}>
            <h2>{alert.name}</h2>
            {!alert.contact ? <p>Stok bekleniyor</p> : <>
              <p>{alert.contact}</p>
              <p style={{ whiteSpace: 'pre-line' }}>{alert.message}</p>
              <div className="admin-actions">
                <Button asChild variant="secondary"><a href={href}>{alert.channel === 'phone' ? 'Mesaj uygulamasını aç' : 'E-posta taslağını aç'}</a></Button>
                <form action={completeAlert}>
                  <input type="hidden" name="alert" value={alert.id} />
                  <Button type="submit">Bildirildi, talebi tamamla</Button>
                </form>
              </div>
            </>}
          </Card>
        );
      })}
    </section>
  );
}
