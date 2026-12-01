import { adminPage } from '@/lib/security';
import { rows, json } from '@/lib/db';
import type { Site } from '@/lib/model';
import { Card } from '@/components/admin/ui';
export default async function Page() {
  await adminPage();
  const versions = await rows<{
    id: number;
    created_at: string;
    email: string | null;
    data: unknown;
  }>(
    'SELECT v.*,a.email FROM site_versions v LEFT JOIN admins a ON a.id=v.admin_id ORDER BY v.id DESC LIMIT 40',
  );
  return (
    <section className="admin-stack">
      <div className="admin-heading">
        <h1>Yayın geçmişi</h1>
      </div>
      <Card>
        {versions.length ? (
          versions.map((row) => (
            <details key={row.id}>
              <summary>
                {row.created_at} UTC · {row.email || 'Yönetici'}
              </summary>
              <p>
                {json<Site>(row.data)
                  .slides.map((slide) => slide.title.tr)
                  .join(' · ')}
              </p>
            </details>
          ))
        ) : (
          <p>Henüz yayın kaydı yok.</p>
        )}
      </Card>
    </section>
  );
}
