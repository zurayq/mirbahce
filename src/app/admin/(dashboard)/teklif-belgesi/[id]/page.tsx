import Link from 'next/link';
import { notFound } from 'next/navigation';
import { adminPage } from '@/lib/security';
import { json, rows } from '@/lib/db';
import { id, isLocale, loc, locales, type Product, type RequestItem } from '@/lib/model';
import { documentCopy } from '@/lib/document-copy';
import { PrintAction, QuoteDocumentItems } from '@/components/print-document';
import { site } from '@/lib/store';

export default async function QuoteDocument({ params, searchParams }: {
  params: Promise<{ id: string }>; searchParams: Promise<{ lang?: string }>;
}) {
  await adminPage();
  const [{ id: requestId }, { lang }] = await Promise.all([params, searchParams]);
  if (!id.safeParse(requestId).success) notFound();
  const locale = typeof lang === 'string' && isLocale(lang) ? lang : 'tr';
  const [contacts, items, settings] = await Promise.all([
    rows<{ name: string; company: string; created_at: string }>('SELECT name,company,created_at FROM requests WHERE id=?', [requestId]),
    rows<RequestItem & { variant_id: string; data: unknown }>('SELECT i.name,i.slug,i.variant,i.variant_id,i.quantity,p.data FROM request_items i LEFT JOIN products p ON p.id=i.product_id WHERE i.request_id=? ORDER BY i.position', [requestId]),
    site(),
  ]);
  const contact = contacts[0];
  if (!contact) notFound();
  const localized = items.map(item => {
    if (!item.data) return item;
    const data = json<Product['data']>(item.data);
    const matching = item.variant_id ? data.variants.filter(variant => variant.id === item.variant_id)
      : data.variants.filter(variant => item.variant && locales.some(code => variant.name[code] === item.variant));
    return {
      ...item,
      name: data.name[locale] || item.name,
      variant: matching.length === 1 ? loc(matching[0].name, locale) : item.variant,
    };
  });
  const date = new Intl.DateTimeFormat(locale, { dateStyle: 'medium', timeZone: 'Europe/Istanbul' }).format(new Date(contact.created_at.replace(' ', 'T') + 'Z'));
  return <section className="print-document document-quote" lang={locale} dir={locale === 'ar' ? 'rtl' : 'ltr'}>
    <nav className="document-languages print-hide">{locales.map(code => <Link key={code} aria-current={locale===code ? 'page' : undefined} href={'?lang='+code}>{code.toUpperCase()}</Link>)}</nav>
    <div className="document-heading"><div><p className="eyebrow">{settings.name}</p><h1>{documentCopy[locale].quote}</h1>
      <p><bdi>{requestId.slice(0,8).toUpperCase()} · {date}</bdi></p>
    </div><PrintAction locale={locale} /></div>
    <p><strong>{contact.name}</strong>{contact.company && ' · ' + contact.company}</p>
    <div className="document-table-wrap"><QuoteDocumentItems key={requestId + locale} items={localized} locale={locale} currency={settings.currency} /></div>
  </section>;
}
