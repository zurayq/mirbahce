import { Card } from '@/components/admin/ui';
import { rows } from '@/lib/db';
import { adminPage } from '@/lib/security';
import { dateTr } from '@/lib/admin-labels';

export default async function ActivityPage() {
  await adminPage();
  const history = await rows<{ id: number; email: string | null; action: string; target: string | null; created_at: string }>(
    'SELECT h.id,a.email,h.action,h.target,h.created_at FROM admin_activity h LEFT JOIN admins a ON a.id=h.admin_id ORDER BY h.id DESC LIMIT 150',
  );
  return <section className="admin-stack">
    <div className="admin-heading"><div><h1>Yönetici etkinliği</h1><p>Son 150 yönetim işlemi</p></div></div>
    <Card>{history.length ? <div className="document-table-wrap"><table className="document-table">
      <thead><tr><th>Tarih</th><th>Yönetici</th><th>İşlem</th><th>Kayıt</th></tr></thead>
      <tbody>{history.map(entry => <tr key={entry.id}><td>{dateTr(entry.created_at)}</td><td>{entry.email || '—'}</td><td>{entry.action}</td><td><bdi>{entry.target || '—'}</bdi></td></tr>)}</tbody>
    </table></div> : <p>Henüz işlem kaydı yok.</p>}</Card>
  </section>;
}
