import { catalogue, publicSite, publicUrl } from '@/lib/store';
import { loc } from '@/lib/model';

export const dynamic = 'force-dynamic';

const markdown = (value: string) => value.replace(/\s+/g, ' ').replace(/[\[\]<>]/g, '').trim();
export async function GET() {
  const site = await publicSite();
  if (!site.seo.index) return new Response(null, { status: 404 });
  const { cats, items } = await catalogue();
  const locale = site.languages.includes('tr') ? 'tr' : site.languages[0];
  const base = '/' + locale;
  const title = markdown(site.name) || 'Mirbahçe';
  const link = (label: string, path: string) => '- [' + markdown(label) + '](' + publicUrl(base + path) + ')';
  const list = [
    '# ' + title,
    '',
    '> ' + (locale === 'tr'
      ? 'Mirbahçe ürün kataloğu. Ürün özellikleri, seçenekler, fiyat ve stok bilgileri için ilgili ürün sayfasını inceleyin.'
      : 'Mirbahçe official catalogue. Refer to individual product pages for current specifications, options, prices and stock.'),
    '',
    '## Main pages',
    link(title, ''),
    link(loc(site.nav.products, locale), '/urunler'),
    link(loc(site.nav.contact, locale), '/iletisim'),
    '- [XML sitemap](' + publicUrl('/sitemap.xml') + ')',
    '',
    '## Categories',
    ...cats.filter(cat => !cat.data.placeholder && cat.data.seo.index && !cat.data.seo.canonical)
      .filter(cat => locale === 'tr' || cat.data.name[locale])
      .map(cat => link(loc(cat.data.name, locale), '/kategori/' + cat.slug)),
    '',
    '## Products',
    ...items.filter(item => !item.data.placeholder && item.data.seo.index && !item.data.seo.canonical)
      .filter(item => locale === 'tr' || item.data.name[locale])
      .slice(0, 200)
      .map(item => link(loc(item.data.name, locale), '/urun/' + item.slug)),
  ];
  return new Response(list.join('\n') + '\n', {
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=300' },
  });
}
