'use client';

import { useRef, useState } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { useBasket, saveBasket } from './basket';
import type { Locale } from '@/lib/model';
import type { SaleSettings, Summary } from '@/lib/commerce-model';
import { saleText } from '@/lib/checkout-copy';
import { OrderItems } from './order-items';
import type { DeliveryPin } from './checkout-map';
const CheckoutMap=dynamic(()=>import('./checkout-map').then(module=>module.CheckoutMap),{ssr:false});

export function Checkout({
  locale,
  settings,
  notice,
}: {
  locale: Locale;
  settings: SaleSettings;
  notice: { href: string; version: string };
}) {
  const basket = useBasket();
  const items = basket.filter(item=>Boolean(item.priceLabel));
  const text = (key: Parameters<typeof saleText>[1]) => saleText(locale, key);
  const [method, setMethod] = useState<'pickup' | 'delivery'>(
    settings.pickup ? 'pickup' : 'delivery',
  );
  const [region, setRegion] = useState('');
  const [address, setAddress] = useState('');
  const [pin,setPin]=useState<DeliveryPin|null>(null);
  const delivery = method === 'delivery';
  const addressStatus = {
    tr: ['İsteğe bağlı', 'Zorunlu'],
    en: ['Optional', 'Required'],
    ar: ['اختياري', 'مطلوب'],
    ru: ['Необязательно', 'Обязательно'],
  }[locale][delivery ? 1 : 0];
  const [approved, setApproved] = useState(false);
  const [privacyAcknowledged, setPrivacyAcknowledged] = useState(false);
  const [result, setResult] = useState<{
    summary: Summary;
    review: string;
    selection: string;
  }>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const requestId = useRef('');
  const selection = {
    locale,
    method,
    region: method === 'delivery' ? region : '',
    items: items.map(({ id, variant, quantity }) => ({
      id,
      variant,
      quantity,
    })),
  };
  const signature = JSON.stringify(selection);
  const current = result?.selection === signature ? result : undefined;
  const format = (value: string, currency: string) =>
    new Intl.NumberFormat(locale, { style: 'currency', currency }).format(
      Number(value),
    );
  async function send(submit: boolean, form?: FormData) {
    setBusy(true);
    setError('');
    try {
      const response = await fetch('/api/checkout', {
        method: submit ? 'POST' : 'PUT',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(
          submit
            ? {
                ...Object.fromEntries(form!),
                ...selection,
                website: '',
                company: '',
                id: (requestId.current ||= crypto.randomUUID()),
                district: form?.get('district') || '',
                address: form?.get('address') || '',
                pin: address.trim() ? pin : null,
                acknowledge: approved,
                privacyAcknowledged,
                noticeVersion: notice.version,
                review: current?.review,
              }
            : selection,
        ),
      });
      const data = await response.json();
      if (!response.ok) {
        if (submit && response.status === 409) {
          setResult(undefined);
          setPrivacyAcknowledged(false);
          setApproved(false);
          requestId.current = '';
        }
        setError(
          locale === 'tr' && typeof data.error === 'string'
            ? data.error
            : text('error'),
        );
        return;
      }
      if (submit) {
        saveBasket(basket.filter(item=>!item.priceLabel));
        window.location.assign(data.path);
      } else {
        if (data.noticeVersion !== notice.version) {
          setResult(undefined);
          setPrivacyAcknowledged(false);
          setError(text('kvkkChanged'));
          return;
        }
        setResult({ ...data, selection: signature });
        setApproved(false);
        requestId.current = '';
      }
    } catch {
      setError(text('error'));
    } finally {
      setBusy(false);
    }
  }
  if (!items.length)
    return (
      <div className="empty-state">
        <p>{text('empty')}</p>
        <Link className="button button-dark" href={'/' + locale + '/urunler'}>
          {text('continue')}
        </Link>
      </div>
    );
  return (
    <div className="quote-layout checkout-layout">
      <form
        className="quote-form checkout-form"
        onSubmit={(event) => {
          event.preventDefault();
          if (!current) void send(false);
          else if (approved && privacyAcknowledged) void send(true, new FormData(event.currentTarget));
        }}
      >
        <div className="checkout-details">
        <fieldset className="checkout-contact">
          <legend>{text('contactDetails')}</legend>
          <p className="checkout-privacy"><Link href={notice.href} target="_blank" rel="noopener noreferrer">{text('kvkkNotice')}</Link></p>
          <div className="two-fields">
          <label className="input-label">
            {text('name')}
            <input
              name="name"
              autoComplete="name"
              required
              minLength={2}
              maxLength={160}
            />
          </label>
          <label className="input-label">
            {text('phone')}
            <input
              name="phone"
              type="tel"
              autoComplete="tel"
              required
              maxLength={60}
            />
          </label>
          <label className="input-label">
            {text('email')}
            <input
              name="email"
              type="email"
              autoComplete="email"
              required
              maxLength={254}
            />
          </label>
          </div>
        </fieldset>
        <fieldset className="checkout-methods">
          <legend>{text('paymentMethod')}</legend>
          {(['pickup', 'delivery'] as const).map((item) => (
            <label className="checkout-method" data-disabled={!settings[item] || undefined} key={item}>
              <input type="radio" name="method-choice" checked={method === item} disabled={!settings[item]}
                aria-describedby={!settings[item] ? 'payment-unavailable-' + item : undefined}
                onChange={() => { setMethod(item); setApproved(false); }} />
              <span>{text(item)}
                {!settings[item] && <small id={'payment-unavailable-' + item}>{text('methodUnavailable')}</small>}
              </span>
            </label>
          ))}
        </fieldset>
        {method === 'pickup' ? (
          <p className="checkout-pickup-address"><strong>{text('storeAddress')}:</strong> {settings.pickupAddress}</p>
        ) : (
          <>
            <label className="input-label">
              {text('region')}
              <select
                required
                value={region}
                onChange={(event) => {
                  setRegion(event.target.value);
                  setPin(null);
                  setApproved(false);
                }}
              >
                <option value="">{text('selectRegion')}</option>
                {settings.regions.map((item) => (
                  <option key={item.name}>{item.name}</option>
                ))}
              </select>
            </label>
            <label className="input-label">
              {text('district')}
              <input name="district" required minLength={2} maxLength={120} />
            </label>
          </>
        )}
        <label className="input-label">
          <span>{text('address')} <small className="checkout-field-status">({addressStatus})</small></span>
          <textarea name="address" autoComplete="street-address" required={delivery}
            minLength={delivery ? 8 : undefined} maxLength={600} value={address}
            onChange={event=>{setAddress(event.target.value);setPin(null);}} />
        </label>
        {address.trim() && <CheckoutMap key={method} locale={locale} pin={pin} onPick={setPin}
          address={address} region={delivery ? region : ''} pickup={!delivery} />}
        <label className="input-label">
          {text('notes')}
          <textarea name="message" maxLength={3500} />
        </label>
        </div>
      <section className="quote-summary" aria-live="polite">
        <h2>{text('orderSummary')}</h2>
        <OrderItems locale={locale} items={current
          ? current.summary.lines.map(item => ({ ...item, colour: item.option, price: format(item.total, current.summary.currency),
            original: item.unit !== item.list ? format(String(Number(item.list) * item.quantity), current.summary.currency) : undefined }))
          : items.map(item => ({ ...item, colour: item.variantName, price: item.priceLabel }))} />
        {current && (
          <dl className="specifications">
            {(['subtotal', 'shipping', 'total'] as const).map((key) => (
              <div key={key}>
                <dt>{text(key === 'total' && current.summary.deliveryFeePending ? 'beforeDelivery' : key)}</dt>
                <dd>{key === 'shipping' && current.summary.deliveryFeePending
                  ? text('deliveryPending') : format(current.summary[key], current.summary.currency)}</dd>
              </div>
            ))}
          </dl>
        )}
        {current?.summary.deliveryFeePending && <p>{text('deliveryPendingNote')}</p>}
      </section>
        <div className="checkout-final">
        {current && (
          <>
            <label className="checkout-method">
              <input type="checkbox" name="privacyAcknowledged" checked={privacyAcknowledged}
                onChange={(event) => setPrivacyAcknowledged(event.target.checked)} required />
              {text('kvkkRead')}
            </label>
            <p className="prose-copy">{current.summary.policies}</p>
            <label className="checkout-method">
              <input
                type="checkbox"
                checked={approved}
                onChange={(event) => setApproved(event.target.checked)}
                required
              />
              {text('agree')}
            </label>
          </>
        )}
        {error && <div className="checkout-help"><p role="alert" className="form-error">{error}</p></div>}
        <div className="action-row">
          <button type="submit" className="button button-dark" disabled={busy || Boolean(current && (!approved || !privacyAcknowledged))}>
            {text(current ? current.summary.deliveryFeePending ? 'submitPendingDelivery' : 'submit' : 'review')}
          </button>
        </div>
        </div>
      </form>

    </div>
  );
}
