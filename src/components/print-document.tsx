'use client';
import { useState } from 'react';
import Decimal from 'decimal.js';
import { documentCopy } from '@/lib/document-copy';
import type { Locale, RequestItem } from '@/lib/model';
import { normalizePrice } from '@/lib/inventory-workspace';

export function PrintAction({ locale }: { locale: Locale }) {
  const [busy, setBusy] = useState(false);
  return <button className="button button-dark print-action" disabled={busy} onClick={async () => {
    setBusy(true);
    try {
      await document.fonts.ready;
      await Promise.allSettled([...document.querySelectorAll<HTMLImageElement>('.print-document img')].map(image => {
        image.loading = 'eager';
        return image.decode();
      }));
      window.print();
    } finally { setBusy(false); }
  }}>{documentCopy[locale].print}</button>;
}

export function QuoteDocumentItems({ items, locale, currency }: { items: RequestItem[]; locale: Locale; currency: string }) {
  const labels = documentCopy[locale];
  const [inputs, setInputs] = useState<Record<number, string>>({});
  const prices = items.map((_, index) => normalizePrice(inputs[index] || ''));
  const complete = items.length > 0 && prices.every(value => value !== null);
  const format = (value: Decimal | string) => new Intl.NumberFormat(locale, { style: 'currency', currency }).format(Number(value));
  return <>
    <table className="document-table"><thead><tr>
      <th>{labels.item}</th><th>{labels.colour}</th><th>{labels.quantity}</th><th>{labels.unit}</th><th>{labels.total}</th>
    </tr></thead>
      <tbody>{items.map((item, index) => {
        const price = prices[index];
        return <tr key={index}>
          <td>{item.name}</td><td>{item.variant || '—'}</td><td>{item.quantity}</td>
          <td><input className="document-unit-input" aria-label={labels.unit + ' ' + item.name} inputMode="decimal"
            value={inputs[index] ?? ''} onChange={event => setInputs(current => ({ ...current, [index]: event.target.value }))} />
            <span className="print-only">{price === null ? '—' : format(price)}</span></td>
          <td>{price === null ? '—' : format(new Decimal(price).times(item.quantity))}</td>
        </tr>;
      })}</tbody>
      {complete && <tfoot><tr><th colSpan={4}>{labels.total}</th><td>{format(items.reduce((sum,item,index) => sum.plus(new Decimal(prices[index]!).times(item.quantity)),new Decimal(0)))}</td></tr></tfoot>}
    </table>
  </>;
}
