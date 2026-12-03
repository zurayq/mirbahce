import Link from 'next/link';
import { ArrowUpRight } from 'lucide-react';
import { adminPage } from '@/lib/security';
import { rows } from '@/lib/db';
import { LogoutButton } from '@/components/admin/access';
import { DesktopStudioNav, MobileStudioNav, StudioBreadcrumb } from '@/components/admin/studio-nav';

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const account = await adminPage();
  const [orders] = await rows<{ pending: number }>("SELECT COUNT(*) AS pending FROM commerce_orders WHERE status='pending'");
  const pending = Number(orders.pending);
  return (
    <div className="admin-shell studio-shell">
      <a className="sr-only focus:not-sr-only" href="#studio-content">Ana içeriğe geç</a>
      <aside className="admin-sidebar">
        <Link href="/admin" className="admin-wordmark">Mirbahçe <span>YÖNETİM</span></Link>
        <DesktopStudioNav pending={pending} />
        <div className="admin-sidebar-foot"><LogoutButton /></div>
      </aside>
      <div className="admin-main">
        <header className="admin-top">
          <MobileStudioNav pending={pending} />
          <StudioBreadcrumb />
          <small className="studio-account" title={account.email}>{account.email}</small>
          <Link href="/tr" target="_blank" rel="noopener" className="studio-public-link">Siteyi görüntüle <ArrowUpRight size={16} /></Link>
        </header>
        <main className="admin-content" id="studio-content">{children}</main>
      </div>
    </div>
  );
}
