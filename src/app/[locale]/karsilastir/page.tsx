import { publicSpecifications } from '@/lib/public-product';
import { productPhotos } from '@/lib/product-photos';
import Link from 'next/link';
import { Picture } from '@/components/pictures';
import { documentCopy } from '@/lib/document-copy';
import { loc } from '@/lib/model';
import { localeParam } from '@/lib/seo';
import { campaigns, catalogue, formatMoney, publicPrice, publicSite } from '@/lib/store';

type Props = { params: Promise<{ locale: string }>; searchParams: Promise<{ p?: string | string[] }> };
export async function generateMetadata({ params }: Props) {
  const locale = await localeParam(params);
  return { title: documentCopy[locale].compare, robots: { index: false, follow: true } };
}

export default async function Comparison({ params, searchParams }: Props) {
  const [locale, { p }, { items, cats }, site, active] = await Promise.all([localeParam(params), searchParams, catalogue(), publicSite(), campaigns()]);
  const words = documentCopy[locale];
  const available = items.filter(item => !item.data.placeholder);
  const bySlug = new Map(available.map(item => [item.slug, item]));
  const chosen = [...new Set(Array.isArray(p) ? p.slice(0, 4) : p ? [p] : [])]
    .flatMap(slug => bySlug.get(slug) || []);
  const specs = [...new Set(chosen.flatMap(item => publicSpecifications(item.data, locale).map(spec => loc(spec.label, locale))).filter(Boolean))];
  const url = '/' + locale + '/urun/';
  return <main className="shell subpage print-document">
    <h1>{words.compare}</h1>
    <form action={'/' + locale + '/karsilastir'} className="document-picker">
      {Array.from({ length: 4 }, (_, index) => <select aria-label={words.select + ' ' + (index + 1)} key={index} name="p" defaultValue={chosen[index]?.slug || ''}>
        <option value="">{words.select}</option>
        {available.map(item => <option key={item.id} value={item.slug}>{loc(item.data.name, locale)}</option>)}
      </select>)}
      <button className="button button-dark">{words.compare}</button>
    </form>
    {chosen.length > 0 && <div className="document-table-wrap" tabIndex={0} aria-label={words.compare}>
      <table className="document-table comparison">
        <thead><tr><th scope="col">{words.item}</th>{chosen.map(item => <th scope="col" key={item.id}>
          <Link href={url + item.slug}>
            <span className="comparison-photo">
              <Picture image={productPhotos(item.data.gallery, item.data.studio, item.data.lifestyle).all[0]} locale={locale} sizes="(max-width: 600px) 34vw, 180px" decorative />
            </span>
            {loc(item.data.name, locale)}
          </Link>
        </th>)}</tr></thead>
        <tbody>
          <tr><th scope="row">{words.unit}</th>{chosen.map(item => {
            const price = publicPrice(item, site, active, cats);
            return <td key={item.id}>{price ? formatMoney(price.final, site.currency, locale) : words.unavailable}</td>;
          })}</tr>
          <tr><th scope="row">{words.colour}</th>{chosen.map(item => <td key={item.id}>{item.data.variants.filter(option => option.published !== false).map(option => loc(option.name, locale)).join(' · ') || '—'}</td>)}</tr>
          {specs.map(label => <tr key={label}><th scope="row">{label}</th>{chosen.map(item => {
            const values = publicSpecifications(item.data, locale).filter(spec => loc(spec.label, locale) === label).map(spec => loc(spec.value, locale));
            return <td key={item.id}>{values.join(' · ') || '—'}</td>;
          })}</tr>)}
        </tbody>
      </table>
    </div>}
  </main>;
}
