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
              Ücret
              <input
                value={region.fee}
                inputMode="decimal"
                onChange={(event) =>
                  set(
                    'regions',
                    draft.regions.map((row, i) =>
                      i === index
                        ? { ...row, fee: event.target.value.replace(',', '.') }
                        : row,
                    ),
                  )
                }
              />
            </label>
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
            set('regions', [...draft.regions, { name: '', fee: '0' }])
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
}: {
  id: string;
  status: OrderStatus;
  paid: boolean;
  notes: string;
  next: OrderStatus[];
  retry: boolean;
}) {
  const { feedback, busy, save } = useSave();
  return (
    <form
      className="admin-stack"
      onSubmit={(event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        void save({
          kind: 'order',
          id,
          status: form.get('status'),
          paid: form.has('paid'),
          notes: form.get('notes'),
        });
      }}
    >
      <label className="admin-field">
        Sipariş durumu
        <select name="status" defaultValue={status}>
          {[status, ...next].map((option) => (
            <option key={option} value={option}>
              {orderLabel(option, 'tr')}
            </option>
          ))}
        </select>
      </label>
      <label className="admin-check">
        <input name="paid" type="checkbox" defaultChecked={paid} />
        Ödeme alındı
      </label>
      <label className="admin-field">
        İç notlar
        <textarea name="notes" defaultValue={notes} />
      </label>
      <Button type="submit" disabled={busy}>
        Siparişi kaydet
      </Button>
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
