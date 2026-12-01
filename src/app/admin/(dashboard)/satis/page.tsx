import { SalesForm } from '@/components/admin/commerce';
import { sales } from '@/lib/commerce';
import { adminPage } from '@/lib/security';
export default async function Page() {
  await adminPage();
  return (
    <section className="admin-stack">
      <div className="admin-heading">
        <h1>Satış Ayarları</h1>
      </div>
      <SalesForm settings={await sales()} />
    </section>
  );
}
