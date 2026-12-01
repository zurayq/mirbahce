import Link from 'next/link';
import {
  ArrowUpRight,
  Boxes,
  ClipboardList,
  Coins,
  FolderTree,
  Globe2,
  Image,
  Languages,
  LayoutDashboard,
  Menu,
  Settings,
  Tags,
  PanelsTopLeft,
} from 'lucide-react';
import { adminPage } from '@/lib/security';
import { LogoutButton } from '@/components/admin/access';
import { Disclosure } from '@/components/disclosure';

const links = [
  ['', 'Genel Bakış', LayoutDashboard],
  ['urunler', 'Ürünler', Boxes],
  ['kategoriler', 'Kategoriler', FolderTree],
  ['fiyatlar', 'Fiyat Yönetimi', Coins],
  ['kampanyalar', 'Kampanyalar', Tags],
  ['siparisler', 'Siparişler', ClipboardList],
  ['stok', 'Stok Yönetimi', ClipboardList],
  ['satis', 'Satış Ayarları', ClipboardList],
  ['google', 'Google Alışveriş', ClipboardList],
  ['talepler', 'Teklif Talepleri', ClipboardList],
  ['site', 'Siteyi Düzenle', PanelsTopLeft],
  ['medya', 'Medya', Image],
  ['ceviriler', 'Çeviriler', Languages],
  ['seo', 'SEO ve Google', Globe2],
  ['ayarlar', 'Ayarlar', Settings],
] as const;
function Navigation() {
  return (
    <nav aria-label="Yönetim menüsü">
      {links.map(([part, label, Icon]) => (
        <Link key={part} href={'/admin' + (part ? '/' + part : '')}>
          <Icon size={18} />
          <span>{label}</span>
        </Link>
      ))}
    </nav>
  );
}
export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const account = await adminPage();
  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <Link href="/admin" className="admin-wordmark">
          Mirbahçe<span>YÖNETİM</span>
        </Link>
        <Navigation />
        <div className="admin-sidebar-foot">
          <Link href="/tr" target="_blank">
            <ArrowUpRight size={16} />
            Siteyi aç
          </Link>
          <LogoutButton />
        </div>
      </aside>
      <div className="admin-main">
        <header className="admin-top">
          <Disclosure className="admin-mobile-nav">
            <summary aria-label="Yönetim menüsü">
              <Menu size={21} /> Mirbahçe
            </summary>
            <Navigation />
            <LogoutButton />
          </Disclosure>
          <span>Yönetim paneli</span>
          <small>{account.email}</small>
        </header>
        <main className="admin-content">{children}</main>
      </div>
    </div>
  );
}
