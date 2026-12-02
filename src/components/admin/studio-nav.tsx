'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ArrowUpRight, BarChart3, Boxes, ClipboardList, Coins, FolderTree, Globe2, Image, Languages, LayoutDashboard, PanelsTopLeft, Settings, Tags } from 'lucide-react';
import { MobileNav } from '@/components/mobile-nav';
import { LogoutButton } from './access';

const groups = [
  ['Genel', [['', 'Genel Bakış', LayoutDashboard]]],
  ['Satış ve Ürünler', [['urunler', 'Ürünler', Boxes], ['kategoriler', 'Kategoriler', FolderTree], ['stok', 'Fiyat ve Stok', Coins],
    ['siparisler', 'Siparişler', ClipboardList], ['talepler', 'Teklif Talepleri', ClipboardList], ['kampanyalar', 'Kampanyalar', Tags]]],
  ['Web Sitesi', [['site', 'Siteyi Düzenle', PanelsTopLeft], ['medya', 'Medya', Image], ['ceviriler', 'Çeviriler', Languages]]],
  ['Büyüme', [['istatistikler', 'İstatistikler', BarChart3], ['seo', 'SEO ve Google Alışveriş', Globe2], ['kalite', 'İçerik ve SEO Sağlığı', Globe2]]],
  ['Sistem', [['ayarlar', 'Ayarlar', Settings], ['etkinlik', 'Yönetici Etkinliği', ClipboardList]]],
] as const;

function Navigation({ pending, grouped = true }: { pending: number; grouped?: boolean }) {
  const current = usePathname().split('/')[2] ?? '';
  return groups.map(([label, links]) => (
    <section className="studio-nav-group" key={label} aria-label={label}>
      {grouped && <h2>{label}</h2>}
      {links.map(([route, title, Icon]) => {
        const active = current === route || (route === 'stok' && current === 'fiyatlar')
          || (route === 'seo' && current === 'google') || (route === 'ayarlar' && current === 'satis');
        return <Link key={route} href={route ? '/admin/' + route : '/admin'} aria-current={active ? 'page' : undefined}>
          <Icon size={17} aria-hidden="true" /><span>{title}</span>
          {route === 'siparisler' && pending > 0 && <b aria-label={pending + ' onay bekleyen sipariş'}>{pending}</b>}
        </Link>;
      })}
    </section>
  ));
}
export function DesktopStudioNav({ pending }: { pending: number }) {
  return <nav aria-label="Yönetim menüsü"><Navigation pending={pending} /></nav>;
}
export function MobileStudioNav({ pending }: { pending: number }) {
  return <div className="studio-mobile"><MobileNav label="Yönetim menüsü" closeLabel="Menüyü kapat">
    <Navigation pending={pending} />
    <Link href="/tr" target="_blank" rel="noopener">Siteyi görüntüle <ArrowUpRight size={16} /></Link>
    <LogoutButton />
  </MobileNav></div>;
}
