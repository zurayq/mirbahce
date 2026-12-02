import Link from 'next/link';
import { Card } from '@/components/admin/ui';
import { allMediaUsage } from '@/lib/media';
import { locales, type Locale } from '@/lib/model';
import { adminPage, appOrigin } from '@/lib/security';
import { catalogue, media, site } from '@/lib/store';

type Issue = { href: string; label: string; field: string; languages: Locale[] };

function reviewTranslations(value: unknown, label: string, href: string, result: Issue[], field = '') {
  if (typeof value !== 'object' || !value) return;
  if ('tr' in value && typeof value.tr === 'string') {
    if (!value.tr.trim()) return;
    const fields = value as Partial<Record<Locale, string>>;
    const missing = locales.filter(locale => !fields[locale]?.trim());
    if (missing.length) result.push({ href, label, field, languages: missing });
    return;
  }
  for (const [key, child] of Object.entries(value))
    reviewTranslations(child, label, href, result, field ? field + '.' + key : key);
}

export default async function QualityPage() {
  await adminPage();
  const [{ items, cats }, settings, files, usage] = await Promise.all([catalogue(), site(), media(), allMediaUsage()]);
  const translations: Issue[] = [];
  const seo: { href: string; label: string }[] = [];
  const origin = appOrigin();
  const mediaIds = new Set(files.map(file => file.id));
  reviewTranslations({ nav: settings.nav, footer: settings.footer, slides: settings.slides, seo: settings.seo,
    address: settings.address, about: settings.about, contact: settings.contact, featured: settings.featured,
    categories: settings.categories, campaign: settings.campaign, shopLook: settings.shopLook },
    'Web sitesi', '/admin/ceviriler', translations);
  if (!settings.seo.index || process.env.INDEXING_DISABLED === 'true')
    seo.push({ href: '/admin/seo', label: 'Arama motoru indekslemesi kapalı.' });
  if (!origin.startsWith('https://'))
    seo.push({ href: '/admin/seo', label: 'APP_ORIGIN HTTPS kullanmıyor.' });
  for (const page of settings.pages) {
    reviewTranslations(page, page.content.title.tr || page.slug, '/admin/ceviriler', translations);
    if (page.published && (!page.content.title.tr || !page.content.description.tr))
      seo.push({ href: '/admin/site', label: page.slug + ' · Yayındaki sayfada başlık veya içerik boş.' });
  }
  for (const [records, route] of [[cats, 'kategoriler'], [items, 'urunler']] as const) {
    for (const record of records) {
      const { data } = record;
      const href = '/admin/' + route + '/' + record.id;
      const label = data.name.tr || record.slug;
      reviewTranslations(data, label, href, translations);
      const picture = 'categoryId' in record
        ? record.data.studio?.src ? record.data.studio : record.data.gallery[0]
        : record.data.image;
      if (!picture?.src || !picture.alt.tr)
        seo.push({ href, label: label + ' · Birincil görsel veya alternatif metin eksik.' });
      if (data.seo.canonical && URL.canParse(data.seo.canonical) && new URL(data.seo.canonical).origin !== origin)
        seo.push({ href, label: label + ' · Farklı alan adına yönlendirilen canonical adresi.' });
      if ('gallery' in data && data.seo.index && !(data.short.tr || data.description.tr || data.seo.description.tr))
        seo.push({ href, label: label + ' · Açıklama eksik.' });
    }
  }
  const broken = Object.keys(usage).filter(id => !mediaIds.has(id));
  const disabled = locales.filter(locale => !settings.languages.includes(locale));
  return <section className="admin-stack">
    <div className="admin-heading"><div><h1>İçerik ve SEO sağlığı</h1><p>Yayındaki ürünler ve kategoriler, site içeriği ve politika taslakları</p></div></div>
    <Card>
      <h2>Çeviriler</h2>
      <p>{locales.map(locale => locale.toUpperCase() + ' · ' + translations.filter(issue => issue.languages.includes(locale)).length).join(' / ')}</p>
      {disabled.length > 0 && <p>Kapalı diller {disabled.join(', ').toUpperCase()}</p>}
      {translations.length ? <div className="document-table-wrap"><table className="document-table">
        <thead><tr><th>İçerik</th><th>Alan</th><th>Eksik diller</th></tr></thead>
        <tbody>{translations.map(issue => <tr key={issue.href + issue.label + issue.field}>
          <td><Link href={issue.href}>{issue.label}</Link></td><td>{issue.field}</td>
          <td>{issue.languages.join(', ').toUpperCase()}</td>
        </tr>)}</tbody>
      </table></div> : <p>Kaynak metni olan tüm alanların çevirisi mevcut.</p>}
    </Card>
    <Card>
      <h2>SEO kontrolleri</h2>
      <p className="admin-actions"><Link href="/sitemap.xml">Site haritası</Link><Link href="/robots.txt">Robots.txt</Link><Link href="/admin/google">Google Alışveriş</Link></p>
      {seo.length ? <ul>{seo.map(issue => <li key={issue.href + issue.label}><Link href={issue.href}>{issue.label}</Link></li>)}</ul> : <p>Görsel, açıklama, HTTPS ve canonical kontrolleri tamamlandı.</p>}
    </Card>
    <Card><h2>Medya bağlantıları</h2>
      <p>{broken.length ? 'Kütüphanede karşılığı olmayan bağlantılar: ' + broken.join(', ') : 'Kayıtlı yükleme bağlantılarının tamamı kütüphanede mevcut.'}</p>
      <Link href="/admin/medya">Medya kütüphanesini aç</Link>
    </Card>
  </section>;
}
