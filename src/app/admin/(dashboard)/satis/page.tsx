import { SalesForm } from '@/components/admin/commerce';
import { checkoutPrivacyNotice, sales } from '@/lib/commerce';
import { site } from '@/lib/store';
import Link from 'next/link';
import { adminPage } from '@/lib/security';
export default async function Page() {
  await adminPage();
  const [settings, store] = await Promise.all([sales(), site()]);
  return (
    <section className="admin-stack">
      <div className="admin-heading">
        <h1>Satış Ayarları</h1>
      </div>
      {!checkoutPrivacyNotice(store, 'tr') && (
        <p className="admin-field-note">Online sipariş için onaylı KVKK Aydınlatma Metni yayınlanmalıdır. <Link href="/admin/site">Siteyi Düzenle</Link></p>
      )}
      <SalesForm settings={settings} />
    </section>
  );
}
