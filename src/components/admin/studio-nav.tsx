'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { ArrowUpRight, BarChart3, Bell, Boxes, ChevronDown, ClipboardList, Coins, FolderTree, Globe2, Image, Languages, LayoutDashboard, PanelsTopLeft, Settings, Tags } from 'lucide-react';
import { MobileNav } from '@/components/mobile-nav';
import { LogoutButton } from './access';

const essential = [
  ['', 'Genel Bakış', LayoutDashboard], ['siparisler', 'Siparişler', ClipboardList],
  ['urunler', 'Ürünler', Boxes], ['kategoriler', 'Kategoriler', FolderTree],
  ['stok', 'Fiyat ve Stok', Coins], ['stok-bildirimleri', 'Stok Bildirimleri', Bell], ['site', 'Siteyi Düzenle', PanelsTopLeft],
  ['ayarlar', 'Ayarlar', Settings],
] as const;
const more = [
  ['talepler', 'Teklifler', ClipboardList], ['kampanyalar', 'Kampanyalar', Tags], ['medya', 'Medya', Image],
  ['ceviriler', 'Çeviriler', Languages], ['istatistikler', 'İstatistikler', BarChart3],
  ['seo', 'SEO ve Google', Globe2], ['kalite', 'İçerik Kontrolü', Globe2],
  ['etkinlik', 'Yönetici Etkinliği', ClipboardList], ['surumler', 'Site Sürümleri', PanelsTopLeft],
] as const;
const alias:Record<string,string> = {fiyatlar:'stok',google:'seo',satis:'ayarlar','teklif-belgesi':'talepler'};
const href=(route:string)=>route ? '/admin/'+route : '/admin';

function NavLinks({items,current,pending}:{items:ReadonlyArray<typeof essential[number]|typeof more[number]>;current:string;pending:number}) {
  return items.map(([route,title,Icon]) =>
    <Link key={route} href={href(route)} aria-current={current===route?'page':undefined}>
      <Icon size={18} aria-hidden="true" /><span>{title}</span>
      {route==='siparisler' && pending>0 && <b aria-label={pending+' onay bekleyen sipariş'}>{pending}</b>}
    </Link>);
}
function Navigation({pending}:{pending:number}) {
  const route=usePathname().split('/')[2]??'';
  const current=alias[route]??route;
  return <>
    <section className="studio-nav-group" aria-label="Mağaza"><NavLinks items={essential} current={current} pending={pending} /></section>
    <details className="studio-nav-more" open={more.some(([key])=>key===current)||undefined}>
      <summary>Diğer araçlar<ChevronDown size={16} aria-hidden="true" /></summary>
      <div className="studio-nav-group"><NavLinks items={more} current={current} pending={pending} /></div>
    </details>
  </>;
}
export function StudioBreadcrumb() {
  const parts=usePathname().split('/');
  const route=parts[2]??'';
  const current=alias[route]??route;
  const label=[...essential,...more].find(([key])=>key===current)?.[1];
  return <span className="studio-breadcrumb">{route ? <><Link href="/admin">Yönetim</Link><span aria-hidden="true">/</span>{parts[3] ? <Link href={href(current)}>{label}</Link> : <strong>{label}</strong>}</> : <strong>Yönetim</strong>}</span>;
}
export function DesktopStudioNav({pending}:{pending:number}) {
  return <nav className="studio-nav" aria-label="Yönetim menüsü"><Navigation pending={pending}/></nav>;
}
export function MobileStudioNav({pending}:{pending:number}) {
  return <div className="studio-mobile"><MobileNav label="Yönetim menüsü" closeLabel="Menüyü kapat">
    <Navigation pending={pending}/>
    <Link href="/tr" target="_blank" rel="noopener">Siteyi görüntüle <ArrowUpRight size={16}/></Link>
    <LogoutButton/>
  </MobileNav></div>;
}
