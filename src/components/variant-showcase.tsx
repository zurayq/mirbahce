'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { documentCopy } from '@/lib/document-copy';
import { Check, MessageCircle, Phone, Share2 } from 'lucide-react';
import { Gallery } from './gallery';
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
  sku: string;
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
  phone,
  number,
  floatingWhatsapp,
  category,
  description,
  placeholder,
  wholesale,
}: {
  locale: Locale;
  item: Omit<BasketItem, 'variant' | 'variantName' | 'quantity'>;
  options: DisplayOption[];
  initial: string;
  phone: string;
  number: string;
  floatingWhatsapp: boolean;
  category: string;
  description: string;
  placeholder: boolean;
  wholesale: {
    minimum: number;
    increment: number;
    tiers: { quantity: number; price: string }[];
  } | null;
}) {
  const [selected, setSelected] = useState(initial);
  const [quantity, setQuantity] = useState(wholesale?.minimum || 1);
  const [added, setAdded] = useState(false);
  const [shared, setShared] = useState(false);
  const controls = useRef<HTMLDivElement>(null);
  const [controlsNearBottom, setControlsNearBottom] = useState(true);
  useEffect(() => {
    if (!controls.current) return;
    const observer = new IntersectionObserver(
      ([entry]) => setControlsNearBottom(entry.isIntersecting),
      { rootMargin: '40px 0px 64px' },
    );
    observer.observe(controls.current);
    return () => observer.disconnect();
  }, []);
  const option = options.find((row) => row.id === selected) || options[0];
  const url = option.id
    ? item.url + '?variant=' + encodeURIComponent(option.id)
    : item.url;
  const productLine = item.name + (option.name ? ' / ' + option.name : '');
  const intro = loc(copy.waIntro, locale);
  const message = [intro, quantity + ' × ' + productLine, url].join('\n');
  const quick = whatsApp(number, message);
  const tel = 'tel:' + phone.replace(/[^+\d]/g, '');
  return (
    <div className="product-detail">
      <Gallery
        key={option.id}
        images={option.gallery}
        locale={locale}
        name={item.name}
      />
      <div className="product-info">
        {category && <p className="eyebrow">{category}</p>}
        <h1>{item.name}</h1>
        {option.sku && <p className="sku">{option.sku}</p>}
        {description && <p className="product-lede">{description}</p>}
        {options.some((row) => row.id) && (
          <fieldset className="product-swatches">
            <legend>
              {loc(copy.variant, locale)} · {option.name}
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
            <div className="action-row" ref={controls}>
              <Quantity
                value={quantity}
                onChange={(value) => {
                  setQuantity(value);
                  setAdded(false);
                }}
                label={loc(copy.quantity, locale)}
              />
              <button
                className="button button-dark"
                disabled={option.unavailable}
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
                {added && <Check size={16} />}{' '}
                {saleText(locale, added ? 'added' : 'add')}
              </button>
            </div>
            <div className="direct-links">
              {phone && (
                <a href={tel}>
                  <Phone size={17} />
                  {saleText(locale, 'call')}
                </a>
              )}
              {number && (
                <a href={quick} target="_blank" rel="noreferrer">
                  <MessageCircle size={17} />
                  WhatsApp
                </a>
              )}
              <button
                type="button"
                onClick={() =>
                  void (
                    navigator.share
                      ? navigator.share({ title: item.name, url })
                      : navigator.clipboard
                          .writeText(url)
                          .then(() => setShared(true))
                  ).catch(() => undefined)
                }
              >
                <Share2 size={15} /> {saleText(locale, 'share')}
                {shared
                  ? ' · ' +
                    {
                      tr: 'Kopyalandı',
                      en: 'Copied',
                      ar: 'تم النسخ',
                      ru: 'Скопировано',
                    }[locale]
                  : ''}
              </button>
            </div>
          </div>
        )}
      </div>
      <div className="document-links">
        <Link href={new URL(item.url).pathname + '/qr' + (option.id ? '?variant=' + encodeURIComponent(option.id) : '')}>{documentCopy[locale].qr}</Link>
        <Link href={'/' + locale + '/karsilastir?p=' + encodeURIComponent(item.slug)}>{documentCopy[locale].compare}</Link>
      </div>
      {(phone || number) && !controlsNearBottom && (
        <div className="mobile-commerce-contact">
          {phone && <a href={tel}>{saleText(locale, 'call')}</a>}
          {number && (
            <a href={quick} target="_blank" rel="noreferrer">
              WhatsApp
            </a>
          )}
        </div>
      )}
      {number && floatingWhatsapp && (
        <FloatingWhatsApp number={number} message={[intro, productLine, url].join('\n')} />
      )}
    </div>
  );
}
