'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Minus, Plus, Search, Tag } from 'lucide-react';
import { adjustPrice, normalizePrice, type WorkspaceChange } from '@/lib/inventory-workspace';
import { inventoryCsv, inventoryCsvChanges } from '@/lib/inventory-csv';
import type { Asset } from '@/lib/model';
import { Picture } from '@/components/pictures';
import { request, useAction } from './action';
import { Button, Card } from './ui';

export type Tile = {
  key: string; id: string; variant: string; name: string; colour: string; sku: string;
  category: string; ancestry: string[]; image?: Asset; price: string | null; base: string | null;
  quantity: number | null; tracking: boolean; threshold: number; exact: boolean;
  pack: number | null; documentedPack: number | null; discount: string | null;
};
type Draft = Partial<Pick<Tile, 'price' | 'quantity' | 'tracking' | 'threshold' | 'exact' | 'pack'>>;
type History = { id: string; created_at: string; restored_at: string | null; changes: number };
type StockHistory = { id: number; name: string; colour: string; before: number | null; after: number | null; cause: string; date: string };
const pageSize = 24;
const stockCauses: Record<string, string> = { manual: 'Elle düzenlendi', accepted: 'Sipariş onaylandı', cancelled: 'Sipariş iptal edildi' };

function Stepper({ label, value, inputMode, onValue, onStep, suffix }: {
  label: string; value: string; inputMode: 'decimal' | 'numeric'; onValue: (value: string) => void;
  onStep: (direction: 1 | -1) => void; suffix?: string;
}) {
  return <div className="workspace-stepper">
    <Button variant="secondary" size="icon" aria-label={label + ' azalt'} onClick={() => onStep(-1)}><Minus size={15} /></Button>
    <span><input aria-label={label} inputMode={inputMode} value={value} onChange={event => onValue(event.target.value)} />{suffix && <small>{suffix}</small>}</span>
    <Button variant="secondary" size="icon" aria-label={label + ' artır'} onClick={() => onStep(1)}><Plus size={15} /></Button>
  </div>;
}

function TileCard({ current, saved, checked, onCheck, update, revert, increment, currency }: {
  current: Tile; saved: Tile; checked: boolean; onCheck: () => void; update: (draft: Draft) => void;
  revert: () => void; increment: string; currency: string;
}) {
  const [unit, setUnit] = useState<'piece' | 'pack'>('piece');
  const pack = current.pack ?? current.documentedPack;
  const factor = unit === 'pack' && pack ? pack : 1;
  const stock = current.quantity;
  const fullPacks = stock === null ? '' : String(Math.floor(stock / factor));
  const remainder = stock === null ? 0 : stock % factor;
  const price = current.price ?? current.base;
  const dirty = ['price', 'quantity', 'tracking', 'threshold', 'exact', 'pack'].some(key =>
    current[key as keyof Tile] !== saved[key as keyof Tile]);
  return (
    <Card className="inventory-tile" data-selected={checked}>
      <label className="admin-check"><input type="checkbox" checked={checked} onChange={onCheck} /> Seç</label>
      <div className="inventory-photo"><Picture image={current.image} locale="tr" sizes="(max-width: 660px) 44vw, 225px" fallback={current.name} /></div>
      <div className="inventory-identity">
        <Link href={'/admin/urunler/' + current.id}>{current.name}</Link>
        <span>{current.colour || 'Standart ürün'}</span>
        {current.sku && <small>{current.sku}</small>}
      </div>
      <div className="inventory-control">
        <strong>Satış fiyatı</strong>
        {price === null && <p className="admin-field-note">Fiyat belli değilse boş bırakın.</p>}
        <Stepper label="Fiyat" suffix={currency === 'TRY' ? '₺' : currency} inputMode="decimal" value={current.price ?? ''}
          onValue={value => { if (/^\d{0,10}(?:[.,]\d{0,2})?$/.test(value)) update({ price: value || null }); }}
          onStep={direction => {
            const amount = normalizePrice(increment);
            if (amount !== null && (price !== null || direction > 0))
              update({ price: adjustPrice(normalizePrice(price ?? '') ?? '0', amount, direction, false) });
          }} />
        <small>{current.variant && current.price === null && current.base !== null
          ? 'Ürün fiyatını kullanıyor · ' + current.base
          : current.price === null ? null : current.variant ? 'Varyanta özel fiyat' : 'Ürün fiyatı'}</small>
        {current.variant && current.price !== null && <button className="workspace-text" onClick={() => update({ price: null })}>Ürün fiyatını kullan</button>}
        {normalizePrice(saved.price ?? '') !== normalizePrice(current.price ?? '') && <small className="workspace-delta">Önceki fiyat {saved.price ?? saved.base ?? '—'} → {current.price ?? current.base ?? '—'}</small>}
      </div>
      <div className="inventory-control">
        <strong>Stok miktarı</strong>
        {stock === null && <p className="admin-field-note">Adet bilinmiyorsa boş bırakın. Tükendiyse 0 girin.</p>}
        <div className="inventory-units" aria-label="Stok birimi">
          <button aria-pressed={unit === 'piece'} onClick={() => setUnit('piece')}>Adet</button>
          <button aria-pressed={unit === 'pack'} disabled={!pack} onClick={() => setUnit('pack')}>Paket</button>
        </div>
        <Stepper label={unit === 'piece' ? 'Stok adedi' : 'Paket sayısı'} inputMode="numeric" value={fullPacks}
          onValue={value => {
            if (!/^\d{0,9}$/.test(value)) return;
            const next = value === '' ? null : Number(value) * factor + remainder;
            if (next === null || next <= 100_000_000) update({ quantity: next, ...(next === null ? { tracking: false } : {}) });
          }}
          onStep={direction => {
            if (stock === null && direction < 0) return;
            update({ quantity: Math.max(0, Math.min(100_000_000, (stock ?? 0) + direction * factor)) });
          }} />
        <small>{unit === 'pack' && pack ? `1 paket = ${factor} adet · ${stock ?? '—'} adet toplam${remainder ? ` · ${remainder} adet açık` : ''}`
          : stock === null ? 'Stok yapılandırılmadı' : current.tracking ? 'Stok takibi açık' : 'Stok takibi kapalı'}</small>
      </div>
      {current.discount !== null && <small className="workspace-delta">Geçerli indirimli fiyat {current.discount} {currency}</small>}
      <details className="inventory-options"><summary>Stok ayarları</summary>
        <label className="admin-field">Paketteki adet<input type="number" min="1" max="100000000" placeholder={current.documentedPack?.toString() ?? 'Bilinmiyor'} value={current.pack ?? ''}
          onChange={event => {
            const next = event.target.valueAsNumber;
            if (!event.target.value) { update({ pack: null }); if (!current.documentedPack) setUnit('piece'); }
            else if (Number.isInteger(next) && next > 0 && next <= 100_000_000) update({ pack: next });
          }} /></label>
        <label className="admin-field">Az stok eşiği<input type="number" min="0" max="100000000" value={current.threshold} onChange={event => {
          const next = event.target.valueAsNumber;
          if (Number.isInteger(next) && next >= 0 && next <= 100_000_000) update({ threshold: next });
        }} /></label>
        <label className="admin-check"><input type="checkbox" checked={current.tracking} disabled={current.quantity === null} onChange={event => update({ tracking: event.target.checked })} /> Stok takibi</label>
        <label className="admin-check"><input type="checkbox" checked={current.exact} onChange={event => update({ exact: event.target.checked })} /> Müşteriye adedi göster</label>
      </details>
      {dirty && <button className="workspace-text" onClick={revert}>Bu değişiklikleri geri al</button>}
    </Card>
  );
}

export function InventoryWorkspace({ tiles, categories, history, stockHistory, currency, initial }: {
  tiles: Tile[]; categories: { id: string; name: string }[]; history: History[];
  currency: string; initial: { q: string; category: string; stock: string };
  stockHistory: StockHistory[];
}) {
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [selected, setSelected] = useState<Set<string>>(() => new Set());
  const [query, setQuery] = useState(initial.q);
  const [category, setCategory] = useState(initial.category);
  const [priceFilter, setPriceFilter] = useState('');
  const [stockFilter, setStockFilter] = useState(initial.stock);
  const [page, setPage] = useState(0);
  const [increment, setIncrement] = useState('1');
  const [operation, setOperation] = useState('plus-fixed');
  const [amount, setAmount] = useState('');
  const [preview, setPreview] = useState('');
  const [confirming, setConfirming] = useState(false);
  const [parent, setParent] = useState('');
  const [parentValue, setParentValue] = useState('');
  const action = useAction();
  const dirty = Object.keys(drafts).length;
  useEffect(() => {
    if (!dirty) return;
    function unload(event: BeforeUnloadEvent) { event.preventDefault(); }
    function leave(event: MouseEvent) {
      const link = event.target instanceof Element ? event.target.closest('a[href]') : null;
      if (link?.getAttribute('href')?.startsWith('/admin') && !confirm('Kaydedilmemiş değişiklikler var. Sayfadan ayrılmak istiyor musunuz?')) event.preventDefault();
    }
    window.addEventListener('beforeunload', unload);
    document.addEventListener('click', leave, true);
    return () => { window.removeEventListener('beforeunload', unload); document.removeEventListener('click', leave, true); };
  }, [dirty]);

  const filtered = tiles.filter(tile => {
    const search = `${tile.name} ${tile.colour} ${tile.sku}`.toLocaleLowerCase('tr');
    const configured = tile.price !== null || tile.base !== null;
    const stockMatches = !stockFilter || (stockFilter === 'unknown' ? tile.quantity === null
      : stockFilter === 'configured' ? tile.quantity !== null
      : stockFilter === 'out' ? tile.tracking && tile.quantity === 0
      : stockFilter === 'low' ? tile.tracking && tile.quantity !== null && tile.quantity > 0 && tile.quantity <= tile.threshold
      : tile.tracking && tile.quantity !== null && tile.quantity > 0);
    return search.includes(query.trim().toLocaleLowerCase('tr')) && (!category || tile.ancestry.includes(category))
      && (!priceFilter || (priceFilter === 'set') === configured) && stockMatches;
  });
  const index = Math.min(page, Math.max(0, Math.ceil(filtered.length / pageSize) - 1));
  const visible = filtered.slice(index * pageSize, (index + 1) * pageSize);
  const selectedRows = tiles.filter(tile => selected.has(tile.key));
  const parents = [...new Map(tiles.filter(tile => tile.variant).map(tile => [tile.id, tile])).values()];
  function exportSheet() {
    const entries = [...parents.map(tile => ({ ...tile, key: tile.id, variant: '', colour: '', sku: '', price: tile.base, quantity: null, pack: null })), ...tiles];
    const csv = inventoryCsv(entries.map(tile => ({
      product_id: tile.id, variant_id: tile.variant, product: tile.name, colour: tile.colour, sku: tile.sku,
      price: tile.price ?? '', quantity: tile.quantity?.toString() ?? '', package_size: tile.pack?.toString() ?? '',
    })));
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    link.download = 'mirbahce-fiyat-stok.csv';
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 5000);
  }
  async function importSheet(file: File) {
    try {
      if (file.size > 1024 * 1024) throw new Error('CSV dosyası 1 MB sınırını aşıyor.');
      const snapshot = new Map<string, { tracking: boolean; parentOnly?: boolean }>(tiles.map(tile => [tile.key, tile]));
      for (const tile of parents) snapshot.set(tile.id, { tracking: false, parentOnly: true });
      const updates = inventoryCsvChanges(await file.text(), snapshot);
      setConfirming(false);
      setDrafts(previous => {
        const next = { ...previous };
        for (const { key, data } of updates) {
          const current = tiles.find(tile => tile.key === key) ?? { price: parents.find(tile => tile.id === key)?.base };
          const merged = { ...next[key], ...data };
          const patched = Object.fromEntries(Object.entries(merged).filter(([field, value]) => current[field as keyof typeof current] !== value));
          if (Object.keys(patched).length) next[key] = patched;
          else delete next[key];
        }
        return next;
      });
      setPreview(`${updates.length} CSV satırı doğrulandı. Değişiklikleri kaydetmeden önce gözden geçirin.`);
    } catch (error) { setPreview(error instanceof Error ? error.message : 'CSV dosyası okunamadı.'); }
  }
  function change(tile: Tile, patch: Draft) {
    setConfirming(false);
    setDrafts(previous => {
      const data = { ...previous[tile.key], ...patch };
      const remaining = Object.fromEntries(Object.entries(data).filter(([key, value]) => value !== tile[key as keyof Tile]));
      const next = { ...previous };
      if (Object.keys(remaining).length) next[tile.key] = remaining;
      else delete next[tile.key];
      return next;
    });
  }
  function select(scope: Tile[]) { setSelected(new Set(scope.map(tile => tile.key))); }
  function bulk() {
    const entered = normalizePrice(amount);
    if (entered === null) { setPreview('Geçerli bir tutar girin.'); return; }
    let skipped = 0;
    let applied = 0;
    for (const tile of selectedRows) {
      const current = drafts[tile.key]?.price === undefined ? tile.price : drafts[tile.key].price;
      const base = drafts[tile.id]?.price === undefined ? tile.base : drafts[tile.id].price;
      const source = normalizePrice(current ?? base ?? '');
      if (source === null) { skipped++; continue; }
      const next = adjustPrice(source, entered, operation.startsWith('plus') ? 1 : -1, operation.endsWith('percent'));
      if (next !== source) { change(tile, { price: next }); applied++; }
    }
    setPreview(`${applied} kayıt için ${amount} ${operation.endsWith('percent') ? '%' : currency} ${operation.startsWith('plus') ? 'artış' : 'azalış'} önizlemesi hazır. Fiyatı boş veya geçersiz ${skipped} kayıt atlandı.`);
  }
  function buildChanges() {
    const changes: WorkspaceChange[] = [];
    for (const [key, draft] of Object.entries(drafts)) {
      const tile = tiles.find(item => item.key === key);
      const parentTile = parents.find(item => item.id === key);
      const before = tile?.price ?? parentTile?.base ?? null;
      const id = tile?.id ?? parentTile?.id;
      if (!id) continue;
      const row: WorkspaceChange = { id, variant: tile?.variant ?? '' };
      if ('price' in draft) {
        const after = normalizePrice(draft.price ?? '');
        if (draft.price && after === null) throw new Error('Geçerli bir satış fiyatı girin.');
        if (after !== normalizePrice(before ?? '')) row.price = {
          before: normalizePrice(before ?? ''), after,
          ...(tile?.variant && tile.price === null ? { inherited: normalizePrice(tile.base ?? '') } : {}),
        };
      }
      if (tile && ['quantity', 'tracking', 'threshold', 'exact'].some(field => field in draft)) {
        const after = { ...tile, ...draft };
        row.stock = { before: tile.quantity, after: after.quantity, tracking: after.tracking, threshold: after.threshold,
          exact: after.exact, baseline: { tracking: tile.tracking, threshold: tile.threshold, exact: tile.exact } };
      }
      if (tile && 'pack' in draft) row.pack = { before: tile.pack, after: draft.pack ?? null };
      if (row.price || row.stock || row.pack) changes.push(row);
    }
    return changes;
  }
  async function save() {
    const success = await action.run(async () => {
      const changes = buildChanges();
      if (changes.length) await request('/api/admin/inventory-workspace', { action: 'save', changes });
    });
    if (success) { setDrafts({}); setPreview(''); setConfirming(false); }
  }
  return <section className="admin-stack workspace">
    <div className="admin-heading"><div><h1>Fiyat ve Stok</h1><p>{new Set(tiles.map(tile => tile.id)).size} ürün · {tiles.length} satış kaydı</p></div>
      <Button asChild variant="secondary"><Link href="/admin/kampanyalar/yeni"
        onClick={() => sessionStorage.setItem('mirbahce-discount-selection', [...selected].join(','))}><Tag size={16} /> İndirim oluştur</Link></Button>
    </div>
    <Card className="workspace-toolbar" inert={action.busy}>
      <div className="workspace-filters">
        <label><Search size={17} /><input value={query} placeholder="Ürün, kod veya renk ara" aria-label="Ürün, kod veya renk ara" onChange={event => { setQuery(event.target.value); setPage(0); }} /></label>
        <select aria-label="Kategori veya alt kategori" value={category} onChange={event => { setCategory(event.target.value); setPage(0); }}><option value="">Tüm kategoriler</option>{categories.map(item => <option value={item.id} key={item.id}>{item.name}</option>)}</select>
        <select aria-label="Fiyat durumu" value={priceFilter} onChange={event => { setPriceFilter(event.target.value); setPage(0); }}><option value="">Tüm fiyatlar</option><option value="set">Fiyatı girilenler</option><option value="empty">Fiyatı boş olanlar</option></select>
        <select aria-label="Stok durumu" value={stockFilter} onChange={event => { setStockFilter(event.target.value); setPage(0); }}><option value="">Tüm stoklar</option><option value="configured">Adet girilenler</option><option value="unknown">Yapılandırılmadı</option><option value="in">Stokta</option><option value="low">Az stokta</option><option value="out">Stokta yok</option></select>
      </div>
      <details className="inventory-options studio-bulk-tools"><summary>Toplu düzenleme ve CSV</summary>
      <div className="admin-actions">
        <Button variant="secondary" size="small" onClick={() => select(visible)}>Bu sayfayı seç</Button>
        <Button variant="secondary" size="small" onClick={() => select(filtered)}>Filtrelenenleri seç</Button>
        <Button variant="secondary" size="small" onClick={() => select(tiles)}>Tüm kataloğu seç</Button>
        <Button variant="ghost" size="small" onClick={() => setSelected(new Set())}>Seçimi temizle</Button>
        <span>{new Set(selectedRows.map(tile => tile.id)).size} ürün · {selectedRows.length} seçili satış kaydı</span>
      </div>
      <details className="inventory-options">
        <summary>CSV içe ve dışa aktarma</summary>
        <div className="admin-actions">
          <Button variant="secondary" size="small" onClick={exportSheet}>CSV indir</Button>
          <label>CSV ile değişiklikleri önizle <input type="file" accept=".csv,text/csv" onChange={event => {
            const file = event.currentTarget.files?.[0];
            event.currentTarget.value = '';
            if (file) void importSheet(file);
          }} /></label>
        </div>
        <p>Boş hücreler değişiklik yapmaz. Bir değeri silmek için CLEAR yazın. Sütun başlıklarını ve kimlikleri koruyun.</p>
      </details>
      <div className="workspace-bulk">
        <select aria-label="Toplu fiyat işlemi" value={operation} onChange={event => setOperation(event.target.value)}>
          <option value="plus-fixed">Sabit tutar artır</option><option value="minus-fixed">Sabit tutar azalt</option>
          <option value="plus-percent">Yüzde artır</option><option value="minus-percent">Yüzde azalt</option>
        </select>
        <input aria-label="Toplu fiyat tutarı" placeholder="Tutar" inputMode="decimal" value={amount} onChange={event => setAmount(event.target.value)} />
        <Button variant="secondary" disabled={!selected.size} onClick={bulk}>Önizle</Button>
        <label>Fiyat adımı <input aria-label="Fiyat adımı" inputMode="decimal" value={increment} onChange={event => setIncrement(event.target.value)} /></label>
      </div>
      {preview && <p role="status">{preview}</p>}
      {!!parents.length && <details className="inventory-options"><summary>Varyantların kullandığı ortak ürün fiyatı</summary>
        <div className="workspace-bulk">
          <select value={parent} aria-label="Ortak fiyat ürünü" onChange={event => {
            const id = event.target.value;
            setParent(id);
            setParentValue(drafts[id]?.price ?? parents.find(item => item.id === id)?.base ?? '');
          }}><option value="">Ürün seçin</option>{parents.map(tile => <option key={tile.id} value={tile.id}>{tile.name}</option>)}</select>
          <input aria-label="Ortak ürün fiyatı" inputMode="decimal" value={parentValue} onChange={event => setParentValue(event.target.value)} />
          <Button variant="secondary" disabled={!parent} onClick={() => {
            setDrafts(previous => ({ ...previous, [parent]: { price: parentValue.trim() || null } }));
            setConfirming(false);
          }}>Değişikliği ekle</Button>
        </div>
      </details>}
      </details>
    </Card>
    <fieldset disabled={action.busy} className="inventory-grid" id="inventory-records" aria-label="Ürünler ve varyantlar">
      {visible.map(tile => <TileCard key={tile.key} saved={tile} current={{
        ...tile, ...drafts[tile.key],
        base: tile.variant && drafts[tile.id]?.price !== undefined ? drafts[tile.id].price ?? null : tile.base,
      }} currency={currency} increment={increment} checked={selected.has(tile.key)} onCheck={() => {
        setSelected(previous => { const next = new Set(previous); if (next.has(tile.key)) next.delete(tile.key); else next.add(tile.key); return next; });
      }} update={draft => change(tile, draft)} revert={() => change(tile, tile)} />)}
    </fieldset>
    {!visible.length && <Card>Bu filtrelere uyan satış kaydı bulunamadı.</Card>}
    {filtered.length > pageSize && <div className="admin-actions">
      <Button variant="secondary" disabled={index <= 0} onClick={() => setPage(index - 1)}>Önceki</Button>
      <span>{index + 1} / {Math.ceil(filtered.length / pageSize)}</span>
      <Button variant="secondary" disabled={(index + 1) * pageSize >= filtered.length} onClick={() => setPage(index + 1)}>Sonraki</Button>
    </div>}
    <Card className="workspace-save" data-dirty={dirty > 0}>
      <strong>{dirty} kaydedilmemiş kayıt</strong>
      <div className="admin-actions">
        <Button variant="secondary" disabled={!dirty || action.busy} onClick={() => { setDrafts({}); setConfirming(false); setPreview(''); }}>Değişiklikleri iptal et</Button>
        <Button disabled={!dirty || action.busy} onClick={() => confirming || dirty < 2 ? void save() : setConfirming(true)}>{action.busy ? 'Kaydediliyor…' : confirming ? 'Onayla ve kaydet' : 'Değişiklikleri Kaydet'}</Button>
      </div>
      {confirming && <div className="workspace-review">
        <strong>{new Set(Object.keys(drafts).map(key => key.split(':')[0])).size} ürün · {dirty} kayıt</strong>
        {preview && <p>{preview}</p>}
        <ul>{Object.entries(drafts).map(([key, draft]) => {
          const item = tiles.find(tile => tile.key === key) ?? parents.find(tile => tile.id === key);
          return <li key={key}>{item?.name} {key.includes(':') && item?.colour} {'price' in draft && <span>{(key.includes(':') ? item?.price ?? item?.base : item?.base) ?? '—'} → {draft.price ?? (key.includes(':') ? item?.base : null) ?? '—'} {currency}</span>}</li>;
        })}</ul>
      </div>}
      {action.error && <p role="alert">{action.error}</p>}
      {action.message && <p role="status">{action.message}</p>}
    </Card>
    <Card><h2>Fiyat geçmişi</h2>
      {!history.length && <p>Henüz fiyat değişikliği yok.</p>}
      {history.map(batch => <div key={batch.id} className="admin-between"><span>{batch.created_at.slice(0, 16).replace('T', ' ')} · {batch.changes} kayıt</span>
        <Button size="small" variant="secondary" disabled={Boolean(batch.restored_at) || action.busy || !!dirty}
          onClick={() => { if (confirm('Bu kayıttaki fiyatlar geri alınsın mı?')) void action.run(() => request('/api/admin/inventory-workspace', { action: 'restore', id: batch.id })); }}>{batch.restored_at ? 'Geri alındı' : 'Geri al'}</Button></div>)}
      <Link href="/admin/fiyatlar">Fiyat yayınlama ve önceki toplu işlemler</Link>
    </Card>
    <Card><details className="admin-details"><summary>Son stok hareketleri</summary>
      {!stockHistory.length && <p>Henüz stok hareketi yok.</p>}
      {stockHistory.map(row => <div className="admin-between" key={row.id}>
        <span>{row.name} {row.colour} · {row.date.slice(0, 16).replace('T', ' ')}</span>
        <strong>{row.before ?? '—'} → {row.after ?? '—'} adet · {stockCauses[row.cause] ?? row.cause}</strong>
      </div>)}
    </details></Card>
  </section>;
}
