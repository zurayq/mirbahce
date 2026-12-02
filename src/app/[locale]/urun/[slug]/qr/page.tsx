import Link from 'next/link';
import Image from 'next/image';
import { notFound } from 'next/navigation';
import QRCode from 'qrcode';
import { PrintAction } from '@/components/print-document';
import { documentCopy } from '@/lib/document-copy';
import { catalogue, publicUrl } from '@/lib/store';
import { loc } from '@/lib/model';
import { localeParam } from '@/lib/seo';

export const metadata = { robots: { index: false, follow: false } };
export default async function ProductLabel({ params, searchParams }: {
  params: Promise<{ locale: string; slug: string }>; searchParams: Promise<{ variant?: string }>;
}) {
  const [locale, { slug }, { variant }, { items }] = await Promise.all([localeParam(params), params, searchParams, catalogue()]);
  const item = items.find(product => product.slug === slug && !product.data.placeholder);
  if (!item) notFound();
  const option = item.data.variants.find(row => row.id === variant && row.published !== false);
  const href = '/' + locale + '/urun/' + item.slug + (option ? '?variant=' + encodeURIComponent(option.id) : '');
  const url = publicUrl(href);
  const source = await QRCode.toDataURL(url, { width: 360, margin: 4, errorCorrectionLevel: 'M' });
  return <main className="shell subpage print-document document-qr">
    <div className="document-heading"><div><p className="eyebrow">Mirbahçe</p><h1>{documentCopy[locale].qr}</h1></div><PrintAction locale={locale} /></div>
    <article><h2>{loc(item.data.name, locale)}</h2>
      {option && <p>{loc(option.name, locale)}</p>}
      {(option?.sku || item.data.sku) && <p><bdi>{option?.sku || item.data.sku}</bdi></p>}
      <Image src={source} unoptimized width={220} height={220} alt={documentCopy[locale].qr} />
      <Link href={href}><bdi>{url}</bdi></Link>
    </article>
  </main>;
}
