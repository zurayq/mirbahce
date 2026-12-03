import { productPhotos } from '@/lib/product-photos';
import Link from 'next/link';
import { Picture } from '@/components/pictures';
import { PrintAction } from '@/components/print-document';
import { documentCopy } from '@/lib/document-copy';
import { loc } from '@/lib/model';
import { localeParam } from '@/lib/seo';
import { catalogue, publicSite } from '@/lib/store';

type Props = { params: Promise<{ locale: string }> };
export async function generateMetadata({ params }: Props) {
  const locale = await localeParam(params);
  return { title: 'Mirbahçe · ' + documentCopy[locale].catalogue, robots: { index: false, follow: true } };
}
export default async function CatalogueDocument({ params }: Props) {
  const [locale, { items, cats }, site] = await Promise.all([localeParam(params), catalogue(), publicSite()]);
  return <main className="shell subpage print-document">
    <div className="document-heading"><div><p className="eyebrow">{site.name}</p><h1>{documentCopy[locale].catalogue}</h1></div><PrintAction locale={locale} /></div>
    {cats.map(cat => {
      const products = items.filter(item => item.categoryId === cat.id && !item.data.placeholder);
      if (!products.length) return null;
      return <section className="document-category" key={cat.id}>
        <h2>{loc(cat.data.name, locale)}</h2>
        <div className="document-catalogue-grid">{products.map(item => {
          const { data } = item;
          const colours = data.variants.filter(variant => variant.published !== false);
          return <article key={item.id}>
            <div className="document-photo"><Picture image={productPhotos(data.gallery, data.studio, data.lifestyle).all[0]} locale={locale} sizes="200px" /></div>
            <div><h3><Link href={'/' + locale + '/urun/' + item.slug}>{loc(data.name, locale)}</Link></h3>
              {data.sku && <bdi>{data.sku}</bdi>}
              <p>{loc(data.short, locale)}</p>
              {colours.length > 0 && <small>{colours.map(item => loc(item.name, locale)).join(' · ')}</small>}
            </div>
          </article>;
        })}</div>
      </section>;
    })}
  </main>;
}
