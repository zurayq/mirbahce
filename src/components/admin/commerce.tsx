'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  orderLabel,
  type OrderStatus,
  type SaleSettings,
} from '@/lib/commerce-model';
import type { Inventory } from '@/lib/commerce';
import { Card, Button } from './ui';

function useSave() {
  const router = useRouter();
  const [feedback, setFeedback] = useState('');
  const [busy, setBusy] = useState(false);
  async function save(payload: unknown) {
    setBusy(true);
    setFeedback('');
    try {
      const response = await fetch('/api/admin/commerce', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!response.ok) {
        setFeedback((await response.json()).error);
        return;
      }
      setFeedback('İşlem tamamlandı.');
      router.refresh();
    } catch {
      setFeedback('İşlem tamamlanamadı.');
    } finally {
      setBusy(false);
    }
  }
  return { feedback, busy, save };
}
export function SalesForm({ settings }: { settings: SaleSettings }) {
  const { feedback, busy, save } = useSave();
  const [draft, setDraft] = useState(settings);
  const set = <K extends keyof SaleSettings>(key: K, value: SaleSettings[K]) =>
    setDraft((last) => ({ ...last, [key]: value }));
  return (
    <Card>
      <form
        className="admin-stack"
        onSubmit={(event) => {
          event.preventDefault();
          void save({ kind: 'settings', value: draft });
        }}
      >
        {(
          [
            ['enabled', 'Doğrudan siparişi etkinleştir'],
            ['pickup', 'Mağazada ödeme ve teslim alma'],
            ['delivery', 'Kapıda ödeme ve teslimat'],
            ['emails', 'Sipariş e-postalarını gönder'],
            ['phoneEnabled', 'Telefonla iletişim'],
            ['whatsappEnabled', 'WhatsApp iletişimi'],
          ] as const
        ).map(([key, label]) => (
          <label className="admin-check" key={key}>
            <input
              type="checkbox"
              checked={draft[key] ?? true}
              onChange={(event) => set(key, event.target.checked)}
            />
            {label}
          </label>
        ))}
        <label className="admin-field">
          Doğrulanmış mağaza adresi
          <input
            value={draft.pickupAddress}
            onChange={(event) => set('pickupAddress', event.target.value)}
          />
        </label>
        <label className="admin-field">
          Asgari sipariş tutarı
          <input
            inputMode="decimal"
            value={draft.minimum}
            onChange={(event) =>
              set('minimum', event.target.value.replace(',', '.'))
            }
          />
        </label>
        <label className="admin-field">
          Satış ve teslimat koşulları
          <textarea
            rows={5}
            value={draft.policies}
            onChange={(event) => set('policies', event.target.value)}
          />
        </label>
        <h2>Teslimat bölgeleri</h2>
        {draft.regions.map((region, index) => (
          <div className="admin-two" key={index}>
            <label className="admin-field">
              Bölge adı
              <input
                value={region.name}
                onChange={(event) =>
                  set(
                    'regions',
                    draft.regions.map((row, i) =>
                      i === index ? { ...row, name: event.target.value } : row,
                    ),
                  )
                }
              />
            </label>
            <label className="admin-field">
              Ücret yöntemi
              <select value={region.fee === null ? 'after' : 'fixed'} onChange={event =>
                set('regions', draft.regions.map((row, i) => i === index
                  ? { ...row, fee: event.target.value === 'after' ? null : '' } : row))}>
                <option value="after">Sipariş geldikten sonra belirle</option>
                <option value="fixed">Sabit teslimat ücreti</option>
              </select>
            </label>
            {region.fee !== null && <label className="admin-field">
              Ücret
              <input value={region.fee} inputMode="decimal" onChange={event =>
                set('regions', draft.regions.map((row, i) => i === index
                  ? { ...row, fee: event.target.value.replace(',', '.') } : row))} />
            </label>}
            <Button
              variant="secondary"
              onClick={() =>
                set(
                  'regions',
                  draft.regions.filter((_, i) => i !== index),
                )
              }
            >
              Bölgeyi kaldır
            </Button>
          </div>
        ))}
        <Button
          variant="secondary"
          onClick={() =>
            set('regions', [...draft.regions, { name: '', fee: null }])
          }
        >
          Bölge ekle
        </Button>
        <Button type="submit" disabled={busy}>
          Kaydet
        </Button>
        <p role="status">{feedback}</p>
      </form>
    </Card>
  );
}
export function StockForm({
  id,
  variant,
  stock,
}: {
  id: string;
  variant: string;
  stock?: Inventory;
}) {
  const { feedback, busy, save } = useSave();
  return (
    <form
      className="admin-two"
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        void save({
          kind: 'stock',
          id,
          variant,
          baseline: stock?.quantity ?? null,
          quantity: data.get('quantity') ? Number(data.get('quantity')) : null,
          threshold: Number(data.get('threshold')),
          tracking: data.has('tracking'),
          exact: data.has('exact'),
        });
      }}
    >
      <label className="admin-field">
        Stok adedi
        <input
          name="quantity"
          type="number"
          min={0}
          max={100000000}
          defaultValue={stock?.quantity ?? ''}
        />
      </label>
      <p>Stok adedini boş bırakırsanız envanter yapılandırılmamış sayılır.</p>
      <label className="admin-field">
        Az stok eşiği
        <input
          name="threshold"
          type="number"
          min={0}
          max={100000000}
          defaultValue={stock?.threshold || 0}
          required
        />
      </label>
      <label className="admin-check">
        <input
          name="tracking"
          type="checkbox"
          defaultChecked={Boolean(stock?.tracking)}
        />
        Stok takibi
      </label>
      <label className="admin-check">
        <input
          name="exact"
          type="checkbox"
          defaultChecked={Boolean(stock?.exact_public)}
        />
        Adedi göster
      </label>
      <Button type="submit" disabled={busy}>
        Stoku kaydet
      </Button>
      <p role="status">{feedback}</p>
    </form>
  );
}
export function OrderForm({
  id,
  status,
  paid,
  notes,
  next,
  retry,
  method,
  shipping,
  currency,
  deliveryFeePending = false,
}: {
  id: string;
  status: OrderStatus;
  paid: boolean;
  notes: string;
  next: OrderStatus[];
  retry: boolean;
  method: 'pickup' | 'delivery';
  shipping: string;
  currency: string;
  deliveryFeePending?: boolean;
}) {
  const { feedback, busy, save } = useSave();
  const [shippingDraft, setShippingDraft] = useState('');
  const [payment, setPayment] = useState(paid);
  const [previewBusy, setPreviewBusy] = useState(false);
  const [previewError, setPreviewError] = useState('');
  const [preview, setPreview] = useState<{ subject: string; html: string; attachments: string[]; emailEnabled: boolean }>();
  const [increasedFeeAgreed, setIncreasedFeeAgreed] = useState(false);
  const fee = shippingDraft.trim().replace(',', '.');
  const validFee = (!deliveryFeePending && !fee) || /^(?:0|[1-9]\d{0,9})(?:\.\d{1,2})?$/.test(fee);
  const increased = Boolean(fee && Number(fee) > Number(shipping));
  const money = (amount: string) => new Intl.NumberFormat('tr', { style: 'currency', currency }).format(Number(amount));
  function resetPreview() {
    setPreview(undefined);
    setPreviewError('');
    setIncreasedFeeAgreed(false);
  }
  async function getApprovalPreview() {
    if (!validFee) return;
    setPreviewBusy(true);
    resetPreview();
    try {
      const res = await fetch('/api/admin/commerce', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind: 'order-preview', id, paid: payment, deliveryFee: fee || undefined }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Önizleme hazırlanamadı.');
      setPreview(data);
    } catch (error) {
      setPreviewError(error instanceof Error ? error.message : 'Önizleme hazırlanamadı.');
    } finally {
      setPreviewBusy(false);
    }
  }
  const actions: Partial<Record<OrderStatus, string>> = {
    accepted: 'Siparişi onayla', rejected: 'Siparişi reddet', preparing: 'Hazırlamaya başla',
    ready: 'Teslime hazır', dispatched: 'Yola çıktı', completed: 'Tamamla', cancelled: 'İptal et',
  };
  return (
    <form
      className="admin-stack"
      onSubmit={(event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
        const target = (submitter?.value || status) as OrderStatus;
        if (target === 'accepted' && status === 'pending' && (!preview || (increased && !increasedFeeAgreed))) return;
        if (['rejected', 'cancelled', 'completed'].includes(target) && target !== status &&
          !confirm((actions[target] || orderLabel(target, 'tr')) + ' işlemini onaylıyor musunuz?')) return;
        void save({
          kind: 'order',
          id,
          status: target,
          paid: form.has('paid'),
          notes: form.get('notes'),
          ...(target === 'accepted' && status === 'pending' && fee
            ? { deliveryFee: fee, increasedFeeAgreed } : {}),
        });
      }}
    >
      <label className="admin-check">
        <input name="paid" type="checkbox" checked={payment} disabled={previewBusy}
          onChange={event => { setPayment(event.target.checked); resetPreview(); }} />
        Ödeme alındı
      </label>
      <label className="admin-field">
        İç notlar
        <textarea name="notes" defaultValue={notes} />
      </label>
      {status === 'pending' && next.includes('accepted') && (
        <div className="admin-stack">
          {method === 'delivery' && <label className="admin-field">
            Bu siparişin teslimat ücreti
            <input inputMode="decimal" value={shippingDraft} placeholder={deliveryFeePending ? 'Belirlenecek' : money(shipping)} disabled={busy || previewBusy}
              onChange={event => { setShippingDraft(event.target.value); resetPreview(); }} />
            <small>{deliveryFeePending
              ? 'Onaylamadan önce müşteriyle anlaştığınız ücreti girin. Ücretsiz teslimat için 0 yazın.'
              : <>Mevcut ücret: {money(shipping)}. Korumak için boş bırakın, ücretsiz teslimat için 0 yazın.</>}</small>
          </label>}
          <div className="admin-actions">
            <Button type="button" variant="secondary" disabled={busy || previewBusy || !validFee} onClick={() => void getApprovalPreview()}>
              {previewBusy ? 'Hazırlanıyor…' : 'Onay e-postasını önizle'}
            </Button>
          </div>
          {previewError && <p role="alert">{previewError}</p>}
          {preview && <section className="order-email-preview" aria-label="Onay e-postası önizlemesi">
            <h3>{preview.subject}</h3>
            <iframe title="Onay e-postası önizlemesi" sandbox="" srcDoc={preview.html} />
            {preview.attachments.length > 0 && <p>{preview.attachments.length} ürün QR kodu eklenecek.</p>}
            {!preview.emailEnabled && <p>E-posta gönderimi satış ayarlarında kapalı.</p>}
            {increased && <label className="admin-check">
              <input type="checkbox" checked={increasedFeeAgreed} onChange={event => setIncreasedFeeAgreed(event.target.checked)} />
              Müşteri güncellenen teslimat ücretini kabul etti.
            </label>}
            <Button type="submit" value="accepted" disabled={busy || previewBusy || (increased && !increasedFeeAgreed)}>
              {preview.emailEnabled ? 'Onayla ve e-postayı sıraya al' : 'Siparişi onayla'}
            </Button>
          </section>}
        </div>
      )}
      <div className="admin-actions">
        <Button type="submit" variant="secondary" disabled={busy || previewBusy}>Ödeme ve notu kaydet</Button>
        {next.filter(target => target !== 'accepted').map(target => <Button key={target} type="submit" value={target} disabled={busy}
          variant={target === 'cancelled' || target === 'rejected' ? 'danger' : 'default'}>
          {actions[target] || orderLabel(target, 'tr')}
        </Button>)}
      </div>
      {retry && (
        <Button
          variant="secondary"
          disabled={busy}
          onClick={() => void save({ kind: 'retry', id })}
        >
          Bekleyen e-postaları yeniden dene
        </Button>
      )}
      <p role="status">{feedback}</p>
    </form>
  );
}
