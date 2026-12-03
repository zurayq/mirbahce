'use client';
import { useRef, useState, useSyncExternalStore } from 'react';
import {
  ShoppingBag,
  Check,
  MessageCircle,
  Minus,
  Phone,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { copy } from '@/lib/copy';
import { loc, type Locale } from '@/lib/model';
import { whatsApp } from '@/lib/paths';
import { Picture } from './pictures';
import { useDialogMotion } from './dialog-motion';
import { saleText } from '@/lib/checkout-copy';

export type BasketItem = {
  id: string;
  slug: string;
  name: string;
  variant: string;
  variantName: string;
  quantity: number;
  url: string;
  image?: string;
  priceLabel?: string;
  originalPriceLabel?: string;
};
const key = 'mirbahce:quote:v1';
const empty: BasketItem[] = [];
let raw = '';
let cached: BasketItem[] = empty;
function read() {
  try {
    const value = localStorage.getItem(key) || '';
    if (raw !== value) {
      raw = value;
      const decoded: unknown = value ? JSON.parse(value) : [];
      cached = Array.isArray(decoded)
        ? decoded
            .filter(
              (item): item is BasketItem =>
                item &&
                typeof item.id === 'string' &&
                typeof item.name === 'string' &&
                typeof item.slug === 'string' &&
                typeof item.variant === 'string' &&
                typeof item.variantName === 'string' &&
                typeof item.url === 'string' &&
                Number.isInteger(item.quantity) &&
                item.quantity > 0 &&
                item.quantity <= 9999,
            )
            .slice(0, 50)
        : empty;
    }
  } catch {
    cached = empty;
  }
  return cached;
}
function subscribe(callback: () => void) {
  window.addEventListener('storage', callback);
  window.addEventListener(key, callback);
  return () => {
    window.removeEventListener('storage', callback);
    window.removeEventListener(key, callback);
  };
}
export const useBasket = () =>
  useSyncExternalStore(subscribe, read, () => empty);
export function saveBasket(items: BasketItem[]) {
  try {
    localStorage.setItem(key, JSON.stringify(items));
    window.dispatchEvent(new Event(key));
    return true;
  } catch {
    return false;
  }
}
const same = (a: BasketItem, b: BasketItem) =>
  a.id === b.id && a.variant === b.variant;
export function addBasket(item: BasketItem) {
  const items = read();
  const match = items.find((existing) => same(existing, item));
  if (!match && items.length >= 50) return false;
  const saved = saveBasket(
    match
      ? items.map((existing) =>
          same(existing, item)
            ? {
                ...item,
                quantity: Math.min(9999, match.quantity + item.quantity),
              }
            : existing,
        )
      : [...items, item],
  );
  if (saved) window.dispatchEvent(new CustomEvent('mirbahce-bag-add', { detail: item.slug }));
  return saved;
}
export function BasketIcon({
  locale,
  ordering = false,
}: {
  locale: Locale;
  ordering?: boolean;
}) {
  const items = useBasket();
  const count = items.reduce((sum, item) => sum + item.quantity, 0);
  const drawerRef = useRef<HTMLDialogElement>(null);
  const drawer = useDialogMotion(drawerRef, true);
  const title = saleText(locale, 'bag');
  const hasPriced = items.some(item => item.priceLabel);
  const directOrder = ordering && hasPriced;
  const hasUnpriced = items.some(item => !item.priceLabel);
  const remaining = {tr:'Fiyatı olmayan ürünler sepetinizde kalır.',en:'Items without a price will stay in your cart.',ar:'ستبقى المنتجات التي لا تعرض سعرًا في حقيبتك.',ru:'Товары без цены останутся в корзине.'}[locale];
  return (
    <>
      <button
        type="button"
        className="icon-button basket-link"
        aria-label={title}
        title={title}
        onClick={() => drawer.open()}
      >
        <ShoppingBag size={20} strokeWidth={1.6} />
        {count > 0 && <span>{count}</span>}
      </button>
      <dialog
        className="bag-drawer"
        aria-label={title}
        ref={drawerRef}
        onCancel={(event) => {
          event.preventDefault();
          drawer.close();
        }}
      >
        <div className="action-row bag-heading">
          <h2>{title}{count ? ' (' + count + ')' : ''}</h2>
          <button
            type="button"
            className="icon-button"
            aria-label={saleText(locale, 'close')}
            onClick={() => drawer.close()}
          >
            <X size={20} />
          </button>
        </div>
        {items.length ? (
          <ul>
            {items.map((item) => (
              <li key={item.id + ':' + item.variant}>
                {item.image && (
                  <span className="bag-photo">
                    <Picture
                      image={{
                        src: item.image,
                        alt: { tr: item.name, en: '', ar: '' },
                      }}
                      locale={locale}
                      sizes="62px"
                    />
                  </span>
                )}
                <div className="bag-item-description">
                  <Link href={`/${locale}/urun/${item.slug}${item.variant ? '?variant=' + encodeURIComponent(item.variant) : ''}`} onClick={() => drawer.close(true)}>{item.name}</Link>
                  {item.variantName && <p>{item.variantName}</p>}
                </div>
                <Quantity value={item.quantity} label={loc(copy.quantity, locale)}
                  onChange={(quantity) => saveBasket(items.map((row) =>
                    same(row, item) ? { ...row, quantity } : row,
                  ))} />
                {item.priceLabel && <span className="bag-price">{item.originalPriceLabel && <del>{item.originalPriceLabel}</del>} {item.priceLabel}</span>}
                <button
                  type="button"
                  className="icon-button"
                  aria-label={loc(copy.remove, locale)}
                  onClick={() =>
                    saveBasket(items.filter((row) => !same(row, item)))
                  }
                >
                  <Trash2 size={18} />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p>{saleText(locale, 'empty')}</p>
        )}
        <div className="bag-actions">
          {items.length && hasPriced && !ordering ? (
            <p className="bag-order-note">{saleText(locale, 'kvkkUnavailable')}</p>
          ) : items.length ? <a className="button button-dark"
            href={'/' + locale + (directOrder ? '/odeme' : '/teklif')}
            data-storefront-event={directOrder ? 'checkout-start' : 'quote-start'}>
            {directOrder ? saleText(locale, 'checkout') : saleText(locale, 'confirmPrice')}
          </a> : <Link className="button button-dark" href={'/' + locale + '/urunler'} onClick={() => drawer.close(true)}>
            {saleText(locale, 'continue')}
          </Link>}
          {directOrder && hasUnpriced && <p className="bag-order-note">{remaining}</p>}
          {hasPriced && hasUnpriced && <a className="text-link" href={'/' + locale + '/teklif'} data-storefront-event="quote-start">{saleText(locale, 'confirmPrice')}</a>}
        </div>
      </dialog>
    </>
  );
}
export function Quantity({
  value,
  onChange,
  label,
}: {
  value: number;
  onChange: (qty: number) => void;
  label: string;
}) {
  return (
    <div className="quantity">
      <button
        type="button"
        aria-label={label + ' −'}
        onClick={() => onChange(Math.max(1, value - 1))}
      >
        <Minus size={14} />
      </button>
      <input
        type="number"
        aria-label={label}
        value={value}
        min={1}
        max={9999}
        onChange={(event) =>
          onChange(
            Math.min(
              9999,
              Math.max(1, Math.floor(Number(event.target.value)) || 1),
            ),
          )
        }
      />
      <button
        type="button"
        aria-label={label + ' +'}
        onClick={() => onChange(Math.min(9999, value + 1))}
      >
        <Plus size={14} />
      </button>
    </div>
  );
}
type Variant = { id: string; name: string };
export function ProductActions({
  item,
  variants,
  locale,
  phone,
  number,
}: {
  item: Omit<BasketItem, 'variant' | 'variantName' | 'quantity'>;
  variants: Variant[];
  locale: Locale;
  phone: string;
  number: string;
}) {
  const [id, setId] = useState(variants[0]?.id || '');
  const [qty, setQty] = useState(1);
  const [feedback, setFeedback] = useState<'ok' | 'error' | ''>('');
  const variant = variants.find((option) => option.id === id);
  const selection = {
    ...item,
    variant: id,
    variantName: variant?.name || '',
    quantity: qty,
  };
  const message =
    loc(copy.waIntro, locale) +
    '\n' +
    qty +
    ' × ' +
    item.name +
    (variant ? ' / ' + variant.name : '') +
    '\n' +
    item.url;
  return (
    <div className="product-actions">
      {variants.length > 0 && (
        <label className="input-label">
          {loc(copy.variant, locale)}
          <select value={id} onChange={(event) => setId(event.target.value)}>
            {variants.map((option) => (
              <option key={option.id} value={option.id}>
                {option.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <div className="action-row">
        <Quantity
          value={qty}
          onChange={setQty}
          label={loc(copy.quantity, locale)}
        />
        <button
          type="button"
          className="button button-dark"
          onClick={() => setFeedback(addBasket(selection) ? 'ok' : 'error')}
        >
          {feedback === 'ok' ? <Check size={18} /> : <Plus size={18} />}{' '}
          {loc(copy.quote, locale)}
        </button>
      </div>
      {feedback && (
        <p className="form-feedback" role="status">
          {loc(feedback === 'ok' ? copy.added : copy.fail, locale)}
        </p>
      )}
      <div className="direct-links">
        {number && (
          <a
            target="_blank"
            rel="noopener noreferrer"
            href={whatsApp(number, message)}
          >
            <MessageCircle size={18} /> WhatsApp
          </a>
        )}
        {phone && (
          <a href={'tel:' + phone.replace(/[^+\d]/g, '')}>
            <Phone size={17} /> {loc(copy.calling, locale)}
          </a>
        )}
      </div>
    </div>
  );
}
export function QuickAddToBag({
  item,
  locale,
}: {
  item: BasketItem;
  locale: Locale;
}) {
  const [added, setAdded] = useState(false);
  return (
    <button
      type="button"
      title={saleText(locale, 'add')}
      aria-label={saleText(locale, added ? 'added' : 'add')}
      className="quick-quote"
      onClick={() => setAdded(addBasket(item))}
    >
      {added ? <Check size={18} /> : <Plus size={18} />}
    </button>
  );
}
export function QuoteForm({
  locale,
  number,
  privacy,
  contactOnly = false,
  requestedItem,
}: {
  locale: Locale;
  number: string;
  privacy: boolean;
  contactOnly?: boolean;
  requestedItem?: BasketItem;
}) {
  const items = useBasket();
  const [requested, setRequested] = useState(requestedItem);
  const [requestId, setRequestId] = useState('');
  const [submitted, setSubmitted] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const selections = contactOnly ? empty : requestedItem ? (requested ? [requested] : empty) : items;
  const wa = selections.length
    ? loc(copy.waIntro, locale) +
      '\n\n' +
      selections
        .map(
          (item) =>
            item.quantity +
            ' × ' +
            item.name +
            (item.variantName ? ' / ' + item.variantName : '') +
            '\n' +
            item.url,
        )
        .join('\n\n')
    : loc(copy.waGeneral, locale);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSending(true);
    setError('');
    const form = new FormData(event.currentTarget);
    const id = requestId || crypto.randomUUID();
    setRequestId(id);
    try {
      const payload = {
        ...Object.fromEntries(form),
        id,
        locale,
        items: selections.map(({ id, variant, quantity }) => ({
          id,
          variant,
          quantity,
        })),
      };
      const response = await fetch('/api/quote', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!response.ok) {
        if (response.status === 409) setRequestId('');
        setError(loc(response.status === 429 ? copy.rate : copy.fail, locale));
        return;
      }
      const value = (await response.json()) as { id: string };
      if (!contactOnly && !requestedItem) saveBasket([]);
      setSubmitted(value.id);
    } catch {
      setError(loc(copy.fail, locale));
    } finally {
      setSending(false);
    }
  }
  if (submitted)
    return (
      <div className="quote-success" role="status">
        <Check size={36} />
        <h2>{loc(copy.requestSent, locale)}</h2>
        <p>
          {loc(copy.requestRef, locale)} <code>{submitted}</code>
        </p>
        <Link className="button button-dark" href={'/' + locale + '/urunler'}>
          {loc(copy.all, locale)}
        </Link>
      </div>
    );
  return (
    <div className={'quote-layout' + (contactOnly ? ' quote-single' : '')}>
      {!contactOnly && (
        <div className="quote-summary">
          <h2>
            {loc(copy.products, locale)} <small>({selections.length})</small>
          </h2>
          {selections.length ? (
            <ul>
              {selections.map((item) => (
                <li key={item.id + ':' + item.variant}>
                  <div>
                    {item.image && (
                      <span className="bag-photo">
                        <Picture
                          image={{
                            src: item.image,
                            alt: { tr: item.name, en: '', ar: '' },
                          }}
                          locale={locale}
                          sizes="62px"
                        />
                      </span>
                    )}
                    <Link href={'/' + locale + '/urun/' + item.slug}>
                      {item.name}
                    </Link>
                    {item.variantName && <small>{item.variantName}</small>}
                    {item.priceLabel && <small>{item.priceLabel}</small>}
                  </div>
                  <Quantity
                    value={item.quantity}
                    onChange={(quantity) => {
                      if (requestedItem) setRequested({ ...item, quantity });
                      else saveBasket(items.map(row => same(row, item) ? { ...row, quantity } : row));
                    }}
                    label={loc(copy.quantity, locale)}
                  />
                  <button
                    type="button"
                    className="icon-button"
                    aria-label={loc(copy.remove, locale)}
                    onClick={() => {
                      if (requestedItem) setRequested(undefined);
                      else saveBasket(items.filter(row => !same(row, item)));
                    }}
                  >
                    <Trash2 size={17} />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <>
              <p>{loc(copy.emptyQuote, locale)}</p>
              <Link className="text-link" href={'/' + locale + '/urunler'}>
                {loc(copy.all, locale)}
              </Link>
            </>
          )}
          {number && (
            <p>
              <a
                className="button button-outline"
                target="_blank"
                rel="noopener noreferrer"
                href={whatsApp(number, wa)}
              >
                <MessageCircle size={18} /> {loc(copy.sendWa, locale)}
              </a>
            </p>
          )}
        </div>
      )}
      <form
        className="quote-form"
        onChange={() => {
          if (requestId && !sending) setRequestId('');
        }}
        onSubmit={submit}
      >
        <div className="two-fields">
          <label className="input-label">
            {loc(copy.fullName, locale)}
            <input
              name="name"
              maxLength={160}
              minLength={2}
              autoComplete="name"
              required
            />
          </label>
          <label className="input-label">
            {loc(copy.company, locale)}{' '}
            <small>({loc(copy.optional, locale)})</small>
            <input name="company" maxLength={160} autoComplete="organization" />
          </label>
          <label className="input-label">
            {loc(copy.phone, locale)}
            <input
              name="phone"
              type="tel"
              maxLength={60}
              minLength={6}
              autoComplete="tel"
              required
            />
          </label>
          <label className="input-label">
            {loc(copy.email, locale)}
            <input
              name="email"
              type="email"
              maxLength={254}
              autoComplete="email"
              required
            />
          </label>
        </div>
        <label className="input-label">
          {loc(copy.message, locale)}
          <textarea
            name="message"
            rows={5}
            minLength={!selections.length ? 5 : undefined}
            maxLength={3500}
            required={!selections.length}
          />
        </label>
        <label className="trap" aria-hidden="true">
          Website
          <input name="website" tabIndex={-1} autoComplete="off" />
        </label>
        {privacy && (
          <Link
            className="text-link form-privacy"
            href={'/' + locale + '/kurumsal/gizlilik'}
          >
            {loc(copy.privacy, locale)}
          </Link>
        )}
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <button className="button button-dark" disabled={sending}>
          {loc(sending ? copy.submitting : copy.send, locale)}
        </button>
      </form>
    </div>
  );
}
