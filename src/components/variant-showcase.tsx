'use client';

import { useState, type ReactNode } from 'react';
import Link from 'next/link';
import { documentCopy } from '@/lib/document-copy';
import { Gallery } from './gallery';
import { RestockForm } from './restock-form';
import { addBasket, Quantity, type BasketItem } from './basket';
import { copy } from '@/lib/copy';
import { loc, type Asset, type Locale } from '@/lib/model';
import { saleText } from '@/lib/checkout-copy';
import { whatsApp } from '@/lib/paths';
import { FloatingWhatsApp } from './floating-whatsapp';

export type DisplayOption = {
  id: string;
  name: string;
  hex?: string;
  gallery: Asset[];
  lifestyleSrc?: string;
  price: string;
  original: string;
  availability: string;
  unavailable: boolean;
  exact?: number;
};

export function VariantShowcase({
  locale,
  item,
  options,
  initial,
  number,
  floatingWhatsapp,
  category,
  description,
  dimensions,
  fulfillment,
  noticeHref,
  placeholder,
  wholesale,
  restockAvailable,
  ordering,
}: {
  locale: Locale;
  item: Omit<BasketItem, 'variant' | 'variantName' | 'quantity'>;
  options: DisplayOption[];
  initial: string;
  number: string;
  floatingWhatsapp: boolean;
  category: string;
  description: string;
  dimensions?: ReactNode;
  fulfillment?: ReactNode;
  noticeHref?: string;
  placeholder: boolean;
  restockAvailable: boolean;
  ordering: boolean;
  wholesale: {
    minimum: number;
    increment: number;
    tiers: { quantity: number; price: string }[];
  } | null;
}) {
  const [selected, setSelected] = useState(initial);
  const [quantity, setQuantity] = useState(wholesale?.minimum || 1);
  const [added, setAdded] = useState(false);
  const option = options.find((row) => row.id === selected) || options[0];
  const url = option.id
    ? item.url + '?variant=' + encodeURIComponent(option.id)
    : item.url;
  const productLine = item.name + (option.name ? ' / ' + option.name : '');
  const intro = {
    tr: 'Merhaba, bu ürünü sipariş etmek istiyorum.',
    en: 'Hi, I’d like to order this product.',
    ar: 'مرحبًا، أود طلب هذا المنتج.',
    ru: 'Здравствуйте! Хочу заказать этот товар.',
  }[locale];
  const message = [intro, quantity + ' × ' + productLine, url].join('\n');
  const quick = whatsApp(number, message);
  const bulkLabel = { tr: 'Toplu sipariş için iletişime geçin', en: 'Ask about a bulk order', ar: 'استفسر عن طلب كمية كبيرة', ru: 'Узнать об оптовом заказе' }[locale];
  const waOrder = { tr: 'WhatsApp ile sipariş ver', en: 'Order on WhatsApp', ar: 'اطلب عبر واتساب', ru: 'Заказать в WhatsApp' }[locale];
  const canAddToCart = ordering && !option.unavailable && Boolean(option.price);
  const unavailableHelp = { tr: 'Stok durumunu sorun', en: 'Ask about availability', ar: 'استفسر عن التوفر', ru: 'Узнать о наличии' }[locale];
  const quotePath = '/' + locale + '/teklif?' + new URLSearchParams({
    product: item.slug, variant: option.id, quantity: String(quantity),
  });
  return (
    <div className="product-detail">
      <Gallery
        key={option.id}
        images={option.gallery}
        lifestyleSrc={option.lifestyleSrc}
        locale={locale}
        name={item.name}
      />
      <div className="product-info">
        {category && <p className="eyebrow">{category}</p>}
        <h1>{item.name}</h1>
        {description && <p className="product-lede">{description}</p>}
        {dimensions}
        {options.some((row) => row.id) && (
          <fieldset className="product-swatches">
            <legend>
              {options.every(row=>row.hex) ? saleText(locale,'colour') : loc(copy.variant, locale)}: {option.name}
            </legend>
            {options.map((row) => (
              <button
                key={row.id}
                type="button"
                className={
                  'product-swatch' + (row.unavailable ? ' unavailable' : '')
                }
                aria-label={[row.name, row.availability]
                  .filter(Boolean)
                  .join(' · ')}
                aria-pressed={option.id === row.id}
                onClick={() => {
                  const next = new URL(window.location.href);
                  next.searchParams.set('variant', row.id);
                  window.history.replaceState(null, '', next);
                  setSelected(row.id);
                  setAdded(false);
                }}
              >
                {row.hex && (
                  <span
                    aria-hidden="true"
                    style={{ backgroundColor: row.hex }}
                  />
                )}
                {!row.hex && row.name}
              </button>
            ))}
          </fieldset>
        )}
        {option.availability && (
          <p className="availability">
            {option.availability}
            {option.exact !== undefined
              ? ' · ' + saleText(locale, 'count') + ' ' + option.exact
              : ''}
          </p>
        )}
        {option.price && (
          <p className="detail-price price">
            {option.original && <del>{option.original}</del>}
            <strong>{option.price}</strong>
          </p>
        )}
        {wholesale?.tiers.length ? (
          <dl className="specifications">
            {wholesale.tiers.map((tier) => (
              <div key={tier.quantity}>
                <dt>
                  {tier.quantity}+ {loc(copy.quantity, locale)}
                </dt>
                <dd>{tier.price}</dd>
              </div>
            ))}
          </dl>
        ) : null}
        {placeholder ? (
          <p>{loc(copy.placeholder, locale)}</p>
        ) : (
          <div className="product-actions">
            <div className="action-row product-purchase-row">
              {!option.unavailable && <Quantity
                value={quantity}
                onChange={(value) => {
                  setQuantity(value);
                  setAdded(false);
                }}
                label={loc(copy.quantity, locale)}
              />}
              {canAddToCart && <button
                className="button button-dark"
                onClick={() =>
                  setAdded(
                    addBasket({
                      ...item,
                      url,
                      image: option.gallery[0]?.src,
                      priceLabel: option.price,
                      originalPriceLabel: option.original,
                      variant: option.id,
                      variantName: option.name,
                      quantity,
                    }),
                  )
                }
              >
                {saleText(locale, added ? 'added' : 'add')}
              </button>}
              {!canAddToCart && !option.unavailable && (
                <Link className="button button-dark" href={quotePath}>
                  {saleText(locale, 'confirmPrice')}
                </Link>
              )}
              {number && !option.unavailable && (
                <a className="button product-wa-order" href={quick} target="_blank" rel="noopener noreferrer">
                  {waOrder}
                </a>
              )}
            </div>
            {option.unavailable && restockAvailable && noticeHref ? (
              <RestockForm key={option.id} locale={locale} product={item.id} variant={option.id} noticeHref={noticeHref} />
            ) : option.unavailable ? (
              <Link className="button button-outline" href={quotePath}>{unavailableHelp}</Link>
            ) : null}
            {canAddToCart && <Link className="text-link" href={quotePath}>{bulkLabel}</Link>}
            {fulfillment}
          </div>
        )}
      </div>
      <div className="document-links">
        <Link href={new URL(item.url).pathname + '/qr' + (option.id ? '?variant=' + encodeURIComponent(option.id) : '')}>{documentCopy[locale].qr}</Link>
        <Link href={'/' + locale + '/karsilastir?p=' + encodeURIComponent(item.slug)}>{documentCopy[locale].compare}</Link>
      </div>
      {number && floatingWhatsapp && (
        <FloatingWhatsApp number={number} message={[loc(copy.waGeneral, locale), productLine, url].join('\n')} />
      )}
    </div>
  );
}
