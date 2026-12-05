'use client';
import { useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Copy,
  History,
  Plus,
  Save,
  Send,
  Trash2,
} from 'lucide-react';
import { asset, section, t } from '@/lib/defaults';
import {
  requestStatus,
  statuses,
  type Campaign,
  type Locale,
  type Media,
  type PriceBatch,
  type PriceChange,
  type PriceInput,
  type RedirectRule,
  type RequestRow,
  type Site,
} from '@/lib/model';
import { api, request, useAction } from './action';
import { useSiteAction } from './site-action';
import {
  Feedback,
  Field,
  Label,
  LocaleTabs,
  MetaFields,
  MultiPicker,
  SectionFields,
  SelectField,
  Toggle,
  uploadFile,
} from './fields';
import { Badge, Button, Card } from './ui';
import { Picture } from '../pictures';
import { adjustPrice, normalizePrice } from '@/lib/inventory-workspace';

type Choice = readonly [string, string];
type CampaignDraft = Omit<Campaign, 'id'> & { id?: string };
import { dateTr } from '@/lib/admin-labels';
import type { MediaUse } from '@/lib/media';
const blankCampaign = (): CampaignDraft => ({
  enabled: false,
  kind: 'percent',
  amount: '10',
  startsAt: new Date().toISOString(),
  endsAt: new Date(Date.now() + 7 * 86400000).toISOString(),
  data: {
    content: section(t('Yeni kampanya')),
    productIds: [],
    categoryIds: [],
  },
});
const ianaDate = (value: string) =>
  value
    ? new Date(new Date(value).getTime() + 3 * 3600000)
        .toISOString()
        .slice(0, 16)
    : '';
const utcDate = (value: string) =>
  value ? new Date(value + ':00+03:00').toISOString() : '';
const noCampaignEnd = '2099-12-31T20:59:00.000Z';

export function CampaignEditor({
  initial,
  products,
  categories,
  initialMedia,
  variants,
}: {
  initial?: Campaign;
  products: Choice[];
  categories: Choice[];
  initialMedia: Media[];
  variants: Choice[];
}) {
  const [draft, setDraft] = useState<CampaignDraft>(
    () => initial || blankCampaign(),
  );
  const [media, setMedia] = useState(initialMedia);
  const [locale, setLocale] = useState<Locale>('tr');
  const action = useAction();
  const data = draft.data;
  const [samplePrice, setSamplePrice] = useState('');
  const before = normalizePrice(samplePrice);
  const amount = normalizePrice(draft.amount);
  const preview = before && amount
    ? data.specialPrice ? (Number(amount) < Number(before) ? amount : before)
      : adjustPrice(before, amount, -1, draft.kind === 'percent')
    : null;
  const patch = (changes: Partial<CampaignDraft>) =>
    setDraft((value) => ({ ...value, ...changes }));
  const details = (changes: Partial<CampaignDraft['data']>) =>
    setDraft((value) => ({ ...value, data: { ...value.data, ...changes } }));
  return (
    <div className="admin-stack">
      <div className="admin-actions">
        <LocaleTabs value={locale} onChange={setLocale} />
        <Button
          disabled={action.busy}
          onClick={() =>
            void action.run(async () => {
              const result = await api<{ id: string }>('campaign', draft);
              if (!initial)
                action.router.replace('/admin/kampanyalar/' + result.id);
            })
          }
        >
          <Save size={16} />
          Kaydet
        </Button>
      </div>
      <Feedback message={action.message} error={action.error} />
      <Card>
        <h2>Kampanya koşulları</h2>
        <Toggle
          name="Kampanyayı etkinleştir"
          value={draft.enabled}
          onChange={(enabled) => patch({ enabled })}
        />
        <div className="admin-two">
          <SelectField
            name="İndirim türü"
            value={data.specialPrice ? 'sale' : draft.kind}
            onChange={kind => setDraft(current => ({ ...current, kind: kind === 'percent' ? 'percent' : 'fixed',
              data: { ...current.data, specialPrice: kind === 'sale' } }))}
            options={[
              ['percent', 'Yüzde'],
              ['fixed', 'Sabit tutar'],
              ['sale', 'Özel satış fiyatı'],
            ]}
          />
          <Field
            name={data.specialPrice ? 'Özel satış fiyatı' : draft.kind === 'percent' ? 'Yüzde (%)' : 'İndirim tutarı'}
            value={draft.amount}
            onChange={(amount) => patch({ amount: amount.replace(',', '.') })}
          />
          <Field name="Gerekli minimum adet" type="number" value={data.minimumQuantity?.toString() || ''}
            onChange={value => details({ minimumQuantity: value ? Number(value) : undefined })} />
          <Field
            name="Başlangıç (Türkiye saati)"
            type="datetime-local"
            value={ianaDate(draft.startsAt)}
            onChange={(value) => patch({ startsAt: utcDate(value) })}
          />
          <Field
            name="Bitiş (Türkiye saati)"
            type="datetime-local"
            value={draft.endsAt === noCampaignEnd ? '' : ianaDate(draft.endsAt)}
            onChange={(value) => patch({ endsAt: utcDate(value) || noCampaignEnd })}
          />
        </div>
        <div className="admin-actions">
          <Button size="small" variant="secondary" onClick={() => patch({ startsAt: new Date().toISOString() })}>Hemen başlat</Button>
          <Button size="small" variant="secondary" onClick={() => {
            patch({ endsAt: noCampaignEnd }); details({ showCountdown: false });
          }}>Bitiş tarihi kullanma</Button>
        </div>
        <MultiPicker name="Belirli renk ve varyantlar" value={data.variantKeys ?? []} options={variants}
          onChange={variantKeys => details({ variantKeys })} />
        <Button variant="secondary" onClick={() => {
          const selection = sessionStorage.getItem('mirbahce-discount-selection');
          if (!selection) return;
          const keys = selection.split(',');
          details({ productIds: keys.filter(key => products.some(([id]) => key === id)).slice(0,400),
            variantKeys: keys.filter(key => variants.some(([id]) => key === id)).slice(0,400) });
        }}>Fiyat ve stok seçimini aktar</Button>
        <p className="admin-hint">En düşük geçerli fiyat uygulanır. İndirimler üst üste eklenmez.</p>
        <Field name="Önizleme için normal fiyat" value={samplePrice} onChange={setSamplePrice} />
        {preview !== null && <p role="status">Önizleme: {before} → {preview}</p>}
        <p className="admin-hint">
          Ürün veya kategori seçimi boş bırakılırsa kampanya tüm ürünlere
          uygulanır.
        </p>
        <div className="admin-two">
          <MultiPicker
            name="Ürünler"
            value={data.productIds}
            options={products}
            onChange={(productIds) => details({ productIds })}
          />
          <MultiPicker
            name="Kategoriler"
            value={data.categoryIds}
            options={categories}
            onChange={(categoryIds) => details({ categoryIds })}
          />
        </div>
      </Card>
      <Card>
        <h2>Ana sayfa kampanya içeriği</h2>
        <Toggle name="Ana sayfada göster" value={data.showBanner !== false} onChange={showBanner => details({ showBanner })} />
        {draft.endsAt !== noCampaignEnd && <Toggle name="Bitiş tarihine geri sayım göster" value={data.showCountdown === true} onChange={showCountdown => details({ showCountdown })} />}
        <SectionFields
          value={data.content}
          onChange={(content) => details({ content })}
          media={media}
          onUpload={(items) => setMedia((values) => [...items, ...values])}
          locale={locale}
        />
      </Card>
      {initial && (
        <Button
          variant="danger"
          disabled={action.busy}
          onClick={() => {
            if (confirm('Kampanyayı silmek istiyor musunuz?'))
              void action.run(async () => {
                await api('campaign-delete', { id: initial.id });
                action.router.push('/admin/kampanyalar');
              });
          }}
        >
          <Trash2 size={16} />
          Kampanyayı sil
        </Button>
      )}
    </div>
  );
}

type VisibilityProduct = {
  id: string;
  name: string;
  visible: boolean;
  price: string | null;
};
type Preview = { changes: PriceChange[]; fingerprint: string };
export function PriceEditor({
  products,
  categories,
  batches,
  visibility,
  currency,
}: {
  products: VisibilityProduct[];
  categories: Choice[];
  batches: PriceBatch[];
  visibility: boolean;
  currency: string;
}) {
  const [draft, setDraft] = useState<PriceInput>({
    kind: 'percentage',
    amount: '',
    direction: 'increase',
    scope: 'all',
    ids: [],
  });
  const [preview, setPreview] = useState<Preview>();
  const action = useAction();
  const visibilityAction = useAction();
  const change = (changes: Partial<PriceInput>) => {
    setPreview(undefined);
    setDraft({ ...draft, ...changes });
  };
  return (
    <div className="admin-stack">
      <Card>
        <h2>Fiyat görünürlüğü</h2>
        <Toggle
          name="Katalog genelinde fiyatları göster"
          value={visibility}
          onChange={(showPrices) =>
            void visibilityAction.run(() =>
              api('price-visibility', { showPrices }),
            )
          }
        />
        <Feedback
          message={visibilityAction.message}
          error={visibilityAction.error}
        />
        <details className="admin-details">
          <summary>Ürün bazında görünürlük</summary>
          <div className="admin-table-wrap compact-table">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Ürün</th>
                  <th>Fiyat ({currency})</th>
                  <th>Görünür</th>
                </tr>
              </thead>
              <tbody>
                {products.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <Link href={'/admin/urunler/' + item.id}>
                        {item.name}
                      </Link>
                    </td>
                    <td>{item.price ?? '—'}</td>
                    <td>
                      <input
                        aria-label={item.name + ' fiyat görünürlüğü'}
                        disabled={visibilityAction.busy}
                        type="checkbox"
                        checked={item.visible}
                        onChange={(event) =>
                          void visibilityAction.run(() =>
                            api('price-visibility', {
                              id: item.id,
                              showPrices: event.target.checked,
                            }),
                          )
                        }
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </Card>
      <Card>
        <h2>Yeni toplu fiyat işlemi</h2>
        <p className="admin-hint">
          Fiyatı kayıtlı ürünler ile indirimli fiyatları güncellenir. Sonuçlar
          iki ondalık basamağa yuvarlanır.
        </p>
        <div className="admin-two">
          <SelectField
            name="Yön"
            value={draft.direction}
            onChange={(direction) =>
              change({ direction: direction as PriceInput['direction'] })
            }
            options={[
              ['increase', 'Artır'],
              ['decrease', 'Azalt'],
            ]}
          />
          <SelectField
            name="Tür"
            value={draft.kind}
            onChange={(kind) => change({ kind: kind as PriceInput['kind'] })}
            options={[
              ['percentage', 'Yüzde'],
              ['fixed', 'Sabit tutar'],
            ]}
          />
          <Field
            name={
              draft.kind === 'percentage'
                ? 'Yüzde (%)'
                : 'Tutar (' + currency + ')'
            }
            value={draft.amount}
            onChange={(amount) => change({ amount: amount.replace(',', '.') })}
          />
          <SelectField
            name="Kapsam"
            value={draft.scope}
            onChange={(scope) =>
              change({ scope: scope as PriceInput['scope'], ids: [] })
            }
            options={[
              ['all', 'Tüm ürünler'],
              ['products', 'Seçili ürünler'],
              ['categories', 'Seçili kategoriler'],
            ]}
          />
        </div>
        {draft.scope !== 'all' && (
          <MultiPicker
            name={draft.scope === 'products' ? 'Ürünler' : 'Kategoriler'}
            value={draft.ids}
            onChange={(ids) => change({ ids })}
            options={
              draft.scope === 'products'
                ? products
                    .filter((item) => item.price !== null)
                    .map((item) => [item.id, item.name])
                : categories
            }
          />
        )}
        <Button
          variant="secondary"
          disabled={action.busy}
          onClick={() =>
            void action.run(
              async () => {
                setPreview(await api<Preview>('prices-preview', draft));
              },
              'Önizleme hazır.',
              false,
            )
          }
        >
          Değişiklikleri önizle
        </Button>
      </Card>
      {preview && (
        <Card>
          <h2>Önizleme · {preview.changes.length} ürün</h2>
          {preview.changes.length ? (
            <>
              <div className="admin-table-wrap">
                <table className="admin-table">
                  <thead>
                    <tr>
                      <th>Ürün</th>
                      <th>Önce</th>
                      <th>Sonra</th>
                      <th>Önceki indirim</th>
                      <th>Yeni indirim</th>
                    </tr>
                  </thead>
                  <tbody>
                    {preview.changes.map((row) => (
                      <tr key={row.id}>
                        <td>{row.name}</td>
                        <td>{row.old}</td>
                        <td>{row.next}</td>
                        <td>{row.oldDiscount ?? '—'}</td>
                        <td>{row.nextDiscount ?? '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Button
                disabled={action.busy}
                onClick={() => {
                  if (
                    confirm(
                      preview.changes.length +
                        ' ürünün fiyatını güncellemek istiyor musunuz?',
                    )
                  )
                    void action.run(async () => {
                      await api('prices-apply', {
                        adjustment: draft,
                        fingerprint: preview.fingerprint,
                      });
                      setPreview(undefined);
                    }, 'Fiyatlar güncellendi.');
                }}
              >
                <Save size={16} />
                Onayla ve uygula
              </Button>
            </>
          ) : (
            <p>Seçimde değişecek fiyat bulunamadı.</p>
          )}
        </Card>
      )}
      <Feedback message={action.message} error={action.error} />
      <Card>
        <h2>Fiyat işlem geçmişi</h2>
        {batches.length ? (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Tarih</th>
                  <th>Ürün</th>
                  <th>Durum</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {batches.map((batch) => (
                  <tr key={batch.id}>
                    <td>{dateTr(batch.createdAt)}</td>
                    <td>{batch.changes}</td>
                    <td>
                      <Badge tone={batch.restoredAt ? 'neutral' : 'green'}>
                        {batch.restoredAt ? 'Geri alındı' : 'Uygulandı'}
                      </Badge>
                    </td>
                    <td>
                      {!batch.restoredAt && (
                        <Button
                          size="small"
                          variant="secondary"
                          disabled={action.busy}
                          onClick={() => {
                            if (
                              confirm(
                                'Bu fiyat işlemini geri almak istiyor musunuz?',
                              )
                            )
                              void action.run(
                                () => api('prices-restore', { id: batch.id }),
                                'Önceki fiyatlar geri yüklendi.',
                              );
                          }}
                        >
                          <History size={16} />
                          Geri al
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p>Henüz fiyat işlemi yok.</p>
        )}
      </Card>
    </div>
  );
}
const notificationLabel: Record<string, string> = {
  disabled: 'Yapılandırılmadı',
  pending: 'Bekliyor',
  sending: 'Gönderiliyor',
  sent: 'Gönderildi',
  failed: 'Başarısız',
};
export function RequestDetails({ row }: { row: RequestRow }) {
  const [status, setStatus] = useState(row.status);
  const [notes, setNotes] = useState(row.notes);
  const action = useAction();
  const [deleted, setDeleted] = useState(false);
  if (deleted) return null;
  return (
    <details className="request-record">
      <summary>
        <span>
          <strong>{row.name}</strong>
          <small>{row.company || row.email}</small>
        </span>
        <span>{dateTr(row.createdAt)}</span>
        <Badge tone={row.status === 'new' ? 'green' : 'neutral'}>
          {statuses[row.status]}
        </Badge>
      </summary>
      <div className="request-details">
        <a className="button button-outline" href={'/admin/teklif-belgesi/' + row.id}>Teklif PDF belgesi</a>
        <dl className="request-meta">
          <dt>Talep no</dt>
          <dd>{row.id}</dd>
          <dt>Telefon</dt>
          <dd>
            <a href={'tel:' + row.phone}>{row.phone}</a>
          </dd>
          <dt>E-posta</dt>
          <dd>
            <a href={'mailto:' + row.email}>{row.email}</a>
          </dd>
          <dt>Bildirim</dt>
          <dd>{notificationLabel[row.notification]}</dd>
        </dl>
        {row.items.length > 0 && (
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Ürün</th>
                  <th>Seçenek</th>
                  <th>Adet</th>
                </tr>
              </thead>
              <tbody>
                {row.items.map((item, index) => (
                  <tr key={index}>
                    <td>{item.name}</td>
                    <td>{item.variant || '—'}</td>
                    <td>{item.quantity}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {row.message && <p className="prose-copy">{row.message}</p>}
        <div className="admin-two">
          <SelectField
            name="Durum"
            value={status}
            options={Object.entries(statuses)}
            onChange={(value) => setStatus(requestStatus.parse(value))}
          />
          <Label name="İç notlar">
            <textarea
              rows={3}
              value={notes}
              maxLength={7000}
              onChange={(event) => setNotes(event.target.value)}
            />
          </Label>
        </div>
        <div className="admin-actions">
          <Button
            disabled={action.busy}
            onClick={() =>
              void action.run(() =>
                api('request', { id: row.id, status, notes }),
              )
            }
          >
            <Save size={16} />
            Talebi güncelle
          </Button>
          {row.notification !== 'sent' && (
            <Button
              variant="secondary"
              disabled={action.busy}
              onClick={() =>
                void action.run(async () => {
                  const result = await api<{
                    sent: boolean;
                    disabled: boolean;
                  }>('request-retry', { id: row.id });
                  if (!result.sent)
                    throw new Error(
                      result.disabled
                        ? 'SMTP bağlantısı ve alıcı bilgileri gerekli.'
                        : 'Bildirim gönderilemedi veya işlem sürüyor.',
                    );
                }, 'Bildirim gönderildi.')
              }
            >
              <Send size={16} />
              Bildirimi gönder
            </Button>
          )}
          <Button
            type="button"
            variant="danger"
            disabled={action.busy}
            onClick={async () => {
              if (!window.confirm('Bu talebi kalıcı olarak silmek istediğinizden emin misiniz? Bu işlem geri alınamaz.')) return;
              if (await action.run(() => api('request-delete', { id: row.id }), 'Talep silindi.')) {
                setDeleted(true);
              }
            }}
          >
            <Trash2 size={16} />
            Talebi sil
          </Button>
        </div>
        <Feedback message={action.message} error={action.error} />
      </div>
    </details>
  );
}
export function MediaLibrary({ items, usage }: { items: Media[]; usage: Record<string, MediaUse[]> }) {
  const [file, setFile] = useState<File>();
  const [alt, setAlt] = useState('');
  const [fileVersion, bump] = useState(0);
  const [query, setQuery] = useState('');
  const action = useAction();
  return (
    <div className="admin-stack">
      <Card>
        <h2>Görsel yükle</h2>
        <div className="admin-two">
          <Label name="JPEG, PNG, WebP veya AVIF · en fazla 8 MB">
            <input
              key={fileVersion}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/avif"
              onChange={(event) => setFile(event.target.files?.[0])}
            />
          </Label>
          <Field name="Alternatif metin" value={alt} onChange={setAlt} />
        </div>
        <Button
          disabled={!file || action.busy}
          onClick={() => {
            if (file)
              void action.run(async () => {
                await uploadFile(file, alt);
                setFile(undefined);
                setAlt('');
                bump((n) => n + 1);
              }, 'Görsel yüklendi.');
          }}
        >
          <Plus size={16} />
          Kütüphaneye ekle
        </Button>
        <Feedback message={action.message} error={action.error} />
      </Card>
      <Field
        name="Görsel ara"
        value={query}
        onChange={setQuery}
        placeholder="Dosya adı veya alternatif metin"
      />
      {!items.length && (
        <Card>
          <p>Medya kütüphanesine henüz görsel yüklenmedi.</p>
        </Card>
      )}
      <div className="media-grid">
        {items
          .filter((item) =>
            (item.filename + ' ' + item.alt)
              .toLocaleLowerCase('tr')
              .includes(query.toLocaleLowerCase('tr')),
          )
          .map((item) => (
            <MediaCard key={item.id} item={item} usage={usage[item.id] ?? []} />
          ))}
      </div>
    </div>
  );
}
function MediaCard({ item, usage }: { item: Media; usage: MediaUse[] }) {
  const action = useAction();
  const [alt, setAlt] = useState(item.alt);
  return (
    <Card>
      <div className="media-preview">
        <Picture
          image={asset('/media/' + item.id, item.alt)}
          locale="tr"
          sizes="320px"
        />
      </div>
      <p className="media-filename">{item.filename}</p>
      {usage.length ? <ul>{usage.map(use => <li key={use.label + use.href}><Link href={use.href}>{use.label} ({use.count})</Link></li>)}</ul> : <p>Kayıtlı kullanım yok</p>}
      <Field name="Alternatif metin" value={alt} onChange={setAlt} />
      <div className="admin-actions">
        <Button
          size="small"
          disabled={action.busy}
          onClick={() =>
            void action.run(() =>
              request('/api/admin/media', { id: item.id, alt }, 'PATCH'),
            )
          }
        >
          <Save size={15} />
          Kaydet
        </Button>
        <Button
          size="icon"
          variant="secondary"
          aria-label="Dosya yolunu kopyala"
          onClick={() =>
            void action.run(
              () => navigator.clipboard.writeText('/media/' + item.id),
              'Görsel yolu kopyalandı.',
              false,
            )
          }
        >
          <Copy size={15} />
        </Button>
        <Button
          size="icon"
          variant="danger"
          aria-label="Görseli sil"
          disabled={action.busy || usage.length > 0}
          onClick={() => {
            if (confirm('Görseli silmek istiyor musunuz?'))
              void action.run(() =>
                request('/api/admin/media', { id: item.id }, 'DELETE'),
              );
          }}
        >
          <Trash2 size={15} />
        </Button>
      </div>
      <Feedback message={action.message} error={action.error} />
    </Card>
  );
}
export function SeoEditor({
  initial,
  redirects,
  initialMedia,
}: {
  initial: Site;
  redirects: RedirectRule[];
  initialMedia: Media[];
}) {
  const [draft, setDraft] = useState(initial);
  const [media, setMedia] = useState(initialMedia);
  const [locale, setLocale] = useState<Locale>('tr');
  const [rule, setRule] = useState<RedirectRule>({
    source: '',
    target: '',
    permanent: true,
  });
  const [search, setSearch] = useState('');
  const action = useSiteAction(initial, 'seo');
  const redirectAction = useAction();
  const set = <K extends keyof Site>(key: K, value: Site[K]) =>
    setDraft((current) => ({ ...current, [key]: value }));
  return (
    <div className="admin-stack">
      <Card>
        <h2>Site meta verileri</h2>
        <LocaleTabs value={locale} onChange={setLocale} />
        <MetaFields
          value={draft.seo}
          onChange={(value) => set('seo', value)}
          locale={locale}
          media={media}
          onUpload={(items) => setMedia((current) => [...items, ...current])}
        />
        <div className="admin-actions">
          <Button asChild variant="secondary">
            <Link href="/sitemap.xml" target="_blank">
              Sitemap
            </Link>
          </Button>
          <Button asChild variant="secondary">
            <Link href="/robots.txt" target="_blank">
              Robots.txt
            </Link>
          </Button>
        </div>
      </Card>
      <Card>
        <h2>Google</h2>
        <Field
          name="Search Console doğrulama kodu"
          value={draft.googleVerification}
          onChange={(value) => set('googleVerification', value)}
        />
        <Field
          name="Google Analytics ölçüm kimliği"
          value={draft.analytics}
          onChange={(value) => set('analytics', value)}
          placeholder="G-…"
        />
        <Field
          name="Merchant Center doğrulama kodu"
          value={draft.merchantVerification}
          onChange={(value) => set('merchantVerification', value)}
        />
        <Toggle
          name="Merchant Center XML adresini aç"
          value={draft.merchantFeed}
          onChange={(value) => set('merchantFeed', value)}
        />
        <p className="admin-hint">
          Uygun ürünleri ve akış durumunu Google Alışveriş bölümünden kontrol
          edin. Google doğrudan satın alma koşulu uygular.
        </p>
        {draft.merchantFeed && (
          <Link className="text-link" href="/merchant.xml" target="_blank">
            XML adresini incele
          </Link>
        )}
      </Card>
      <Feedback message={action.message} error={action.error} />
      <Button disabled={action.busy} onClick={() => void action.save(draft)}>
        <Save size={16} />
        SEO ayarlarını kaydet
      </Button>
      <Card>
        <h2>URL yönlendirmeleri</h2>
        <div className="admin-two">
          <Field
            name="Eski adres"
            value={rule.source}
            onChange={(source) => setRule({ ...rule, source })}
            placeholder="/index.php/urun/ornek"
          />
          <Field
            name="Hedef adres"
            value={rule.target}
            onChange={(target) => setRule({ ...rule, target })}
            placeholder="/tr/urun/ornek"
          />
        </div>
        <Toggle
          name="Kalıcı yönlendirme (308)"
          value={rule.permanent}
          onChange={(permanent) => setRule({ ...rule, permanent })}
        />
        <div className="admin-actions">
          <Button
            disabled={redirectAction.busy}
            onClick={() =>
              void redirectAction.run(async () => {
                await api('redirect', rule);
                setRule({ source: '', target: '', permanent: true });
              })
            }
          >
            <Save size={16} />
            Yönlendirmeyi kaydet
          </Button>
          {rule.source && (
            <Button
              variant="ghost"
              onClick={() =>
                setRule({ source: '', target: '', permanent: true })
              }
            >
              <ArrowLeft size={16} />
              Temizle
            </Button>
          )}
        </div>
        <Feedback
          message={redirectAction.message}
          error={redirectAction.error}
        />
        <Field
          name="Yönlendirmelerde ara"
          value={search}
          onChange={setSearch}
        />
        <div className="admin-table-wrap compact-table">
          <table className="admin-table">
            <thead>
              <tr>
                <th>Kaynak</th>
                <th>Hedef</th>
                <th>Durum</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {redirects
                .filter((item) =>
                  (item.source + ' ' + item.target).includes(search),
                )
                .map((item) => (
                  <tr key={item.source}>
                    <td>
                      <button
                        type="button"
                        className="admin-text-button"
                        onClick={() => setRule(item)}
                      >
                        {item.source}
                      </button>
                    </td>
                    <td>{item.target}</td>
                    <td>{item.permanent ? '308' : '307'}</td>
                    <td>
                      <Button
                        aria-label="Yönlendirmeyi sil"
                        variant="danger"
                        size="icon"
                        onClick={() => {
                          if (confirm('Yönlendirmeyi silmek istiyor musunuz?'))
                            void redirectAction.run(() =>
                              api('redirect-delete', { source: item.source }),
                            );
                        }}
                      >
                        <Trash2 size={16} />
                      </Button>
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
