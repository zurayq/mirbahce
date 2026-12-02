import Link from 'next/link';
import { orderLabel, type OrderStatus } from '@/lib/commerce-model';
import { isDeepStrictEqual } from 'node:util';
import { rows, json } from '@/lib/db';
import { allMediaUsage } from '@/lib/media';
import type { Site } from '@/lib/model';
import { notFound } from 'next/navigation';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Boxes,
  ClipboardList,
  Coins,
  Package,
  PanelsTopLeft,
  Plus,
  Search,
  Tags,
} from 'lucide-react';
import { adminPage } from '@/lib/security';
import {
  campaigns,
  categories,
  media,
  products,
  redirects,
  site,
  calendarNow,
} from '@/lib/store';
import { priceBatches, requests, stats } from '@/lib/admin-ops';
import { statuses, requestStatus } from '@/lib/model';
import { dateTr, productStatuses } from '@/lib/admin-labels';
import {
  ProductEditor,
  CategoryEditor,
} from '@/components/admin/catalogue-admin';
import {
  CampaignEditor,
  MediaLibrary,
  PriceEditor,
  RequestDetails,
  SeoEditor,
} from '@/components/admin/operations';
import { SettingsEditor, SiteEditor } from '@/components/admin/site-editor';
import { Badge, Button, Card } from '@/components/admin/ui';
import { Picture } from '@/components/pictures';

type Query = Record<string, string | string[] | undefined>;
const get = (query: Query, key: string) =>
  (Array.isArray(query[key]) ? query[key][0] : query[key]) || '';
const searchable = (value: string) =>
  value
    .toLocaleLowerCase('tr')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replaceAll('ı', 'i');
const titles = {
  urunler: 'Ürünler',
  kategoriler: 'Kategoriler',
  fiyatlar: 'Fiyat Yönetimi',
  kampanyalar: 'Kampanyalar',
  talepler: 'Sipariş Talepleri',
  site: 'Siteyi Düzenle',
  medya: 'Medya',
  ceviriler: 'Çeviriler',
  seo: 'SEO ve Google',
  ayarlar: 'Ayarlar',
};
function Heading({
  title,
  description,
  create,
  back,
}: {
  title: string;
  description?: string;
  create?: [string, string];
  back?: string;
}) {
  return (
    <div className="admin-heading">
      <div>
        {back && (
          <Link className="admin-back" href={back}>
            <ArrowLeft size={15} />
            Listeye dön
          </Link>
        )}
        <h1>{title}</h1>
        {description && <p>{description}</p>}
      </div>
      {create && (
        <Button asChild>
          <Link href={create[0]}>
            <Plus size={17} />
            {create[1]}
          </Link>
        </Button>
      )}
    </div>
  );
}
function SearchForm({
  q,
  status,
  options,
  placeholder,
}: {
  q: string;
  status: string;
  options?: readonly (readonly [string, string])[];
  placeholder: string;
}) {
  return (
    <form className="admin-search">
      <label>
        <Search size={18} />
        <input
          type="search"
          name="q"
          defaultValue={q}
          maxLength={150}
          aria-label={placeholder}
          placeholder={placeholder}
        />
      </label>
      {options && (
        <select name="status" aria-label="Durum" defaultValue={status}>
          <option value="">Tüm durumlar</option>
          {options.map(([key, name]) => (
            <option key={key} value={key}>
              {name}
            </option>
          ))}
        </select>
      )}
      <Button type="submit" variant="secondary">
        Ara
      </Button>
    </form>
  );
}
function Pagination({
  page,
  more,
  q,
  status,
}: {
  page: number;
  more: boolean;
  q: string;
  status: string;
}) {
  const link = (index: number) =>
    '?' + new URLSearchParams({ q, status, page: String(index) });
  return (
    (page > 1 || more) && (
      <nav className="admin-actions admin-pagination" aria-label="Sayfalar">
        {page > 1 && (
          <Button asChild size="small" variant="secondary">
            <Link href={link(page - 1)}>Önceki</Link>
          </Button>
        )}
        <span>Sayfa {page}</span>
        {more && (
          <Button asChild size="small" variant="secondary">
            <Link href={link(page + 1)}>Sonraki</Link>
          </Button>
        )}
      </nav>
    )
  );
}
async function Dashboard() {
  const [count, recent, [commerce], recentOrders, popular] = await Promise.all([
    stats(),
    requests(),
    rows<{
      published: number;
      variants: number;
      low: number;
      fresh: number;
      pending: number;
      quotations: number;
    }>(
      "SELECT (SELECT COUNT(*) FROM products WHERE status='published') AS published," +
        "(SELECT COALESCE(SUM(JSON_LENGTH(JSON_EXTRACT(data,'$.variants'))),0) FROM products WHERE status='published') AS variants," +
        "(SELECT COUNT(DISTINCT i.product_id) FROM inventory i JOIN products p ON p.id=i.product_id WHERE p.status='published' AND i.tracking=1 AND i.quantity>0 AND i.quantity<=i.threshold) AS low," +
        "(SELECT COUNT(*) FROM commerce_orders WHERE status='pending' AND created_at>=DATE_SUB(UTC_TIMESTAMP(),INTERVAL 7 DAY)) AS fresh," +
        "(SELECT COUNT(*) FROM commerce_orders WHERE status='pending') AS pending," +
        "(SELECT COUNT(*) FROM requests WHERE status IN ('new','contacted','quoted')) AS quotations",
    ),
    rows<{ id: string; status: OrderStatus; customer: string; created_at: string }>(
      "SELECT id,status,created_at,JSON_UNQUOTE(JSON_EXTRACT(snapshot,'$.name')) AS customer FROM commerce_orders ORDER BY created_at DESC LIMIT 5"),
    rows<{ id: string; name: string; hits: number }>(
      "SELECT p.id,JSON_UNQUOTE(JSON_EXTRACT(p.data,'$.name.tr')) AS name,SUM(a.hits) AS hits FROM storefront_activity a JOIN products p ON p.slug=a.subject WHERE a.kind='product' AND a.day>=DATE_SUB(UTC_DATE(), INTERVAL 29 DAY) AND p.status='published' GROUP BY p.id,p.data ORDER BY hits DESC LIMIT 5"),
  ]);
  const metrics = [
    ['Yeni siparişler', commerce.fresh, 'siparisler?state=new', ClipboardList],
    ['Onay bekleyen siparişler', commerce.pending, 'siparisler?state=pending', ClipboardList],
    ['Aktif teklif talepleri', commerce.quotations, 'talepler', ClipboardList],
    ['Az stoklu ürünler', commerce.low, 'stok?status=low', Package],
    ['Yayındaki ürünler', commerce.published, 'urunler', Boxes],
    ['Ürün varyantları', commerce.variants, 'urunler', Boxes],
    ['Aktif kampanyalar', count.campaigns, 'kampanyalar', Tags],
  ] as const;
  const quick = [
    ['Yeni ürün ekle', '/admin/urunler/yeni', Plus],
    ['Fiyatları güncelle', '/admin/stok', Coins],
    ['Stok miktarlarını güncelle', '/admin/stok#inventory-records', Package],
    ['Kampanya oluştur', '/admin/kampanyalar/yeni', Tags],
    ['Yeni siparişleri gör', '/admin/siparisler?state=new', ClipboardList],
    ['Siteyi düzenle', '/admin/site', PanelsTopLeft],
  ] as const;
  return (
    <section className="admin-stack studio-overview">
      <Heading
        title="Genel Bakış"
        description="Siparişleri, teklifleri ve kataloğunuzun güncel durumunu takip edin."
      />
      <div className="admin-metrics" aria-label="İşletme özeti">
        {metrics.map(([label, value, path, Icon], index) => (
          <Link key={label} href={'/admin/' + path}>
            <Card data-attention={index < 4 && Number(value) > 0}>
              <div><Icon size={18} /><span>{label}</span></div>
              <strong>{value}</strong>
            </Card>
          </Link>
        ))}
      </div>
      <div className="studio-overview-grid">
      <Card className="studio-overview-orders">
        <div className="admin-between"><h2>Son siparişler</h2>
          <Link href="/admin/siparisler">Tümünü gör <ArrowRight size={15} /></Link></div>
        {recentOrders.length ? (
          recentOrders.map((order) => (
            <Link className="studio-recent-order" key={order.id} href={'/admin/siparisler?id=' + order.id}>
              <span><strong>{order.customer}</strong><small>{dateTr(order.created_at)} · {order.id.slice(0, 8).toUpperCase()}</small></span>
              <Badge tone={order.status === 'pending' ? 'amber' : 'neutral'}>{orderLabel(order.status, 'tr')}</Badge>
            </Link>
          ))
        ) : (
          <div className="studio-overview-empty"><Package size={23} /><strong>Henüz sipariş yok</strong><p>Yeni siparişler geldiğinde burada görünür.</p></div>
        )}
      </Card>
      <Card className="studio-quick-actions"><h2>Hızlı işlemler</h2>
        {quick.map(([label, href, Icon]) => <Link key={label} href={href}>
          <span><Icon size={17} /></span><strong>{label}</strong><ArrowRight size={16} />
        </Link>)}
      </Card>
      </div>
      {popular.length > 0 && <Card><h2>İlgi gören ürünler</h2>{popular.map(row =>
        <Link className="admin-between" href={'/admin/urunler/' + row.id} key={row.id}><span>{row.name}</span><strong>{row.hits} görüntüleme</strong></Link>)}</Card>}
      <Card>
        <div className="admin-between">
          <h2>Son talepler</h2>
          <Link href="/admin/talepler">
            Tümünü gör <ArrowUpRight size={15} />
          </Link>
        </div>
        {recent.length ? (
          recent
            .slice(0, 5)
            .map((row) => <RequestDetails key={row.id} row={row} />)
        ) : (
          <p>Henüz teklif talebi yok.</p>
        )}
      </Card>
    </section>
  );
}
type Props = {
  params: Promise<{ route?: string[] }>;
  searchParams: Promise<Query>;
};
export default async function Management({ params, searchParams }: Props) {
  const [account, { route = [] }, query] = await Promise.all([
    adminPage(),
    params,
    searchParams,
  ]);
  if (!route.length) return <Dashboard />;
  const [raw, record] = route;
  if (!(raw in titles) || route.length > 2) notFound();
  const part = raw as keyof typeof titles;
  if (record && !['urunler', 'kategoriler', 'kampanyalar'].includes(part))
    notFound();
  const q = get(query, 'q').trim().slice(0, 150),
    status = get(query, 'status').slice(0, 40);
  const current = Math.min(
    10000,
    Math.max(1, Number.parseInt(get(query, 'page'), 10) || 1),
  );
  if (part === 'urunler') {
    const [items, cats, settings] = await Promise.all([
      products(true),
      categories(),
      site(),
    ]);
    if (record) {
      const item = items.find((item) => item.id === record);
      if (record !== 'yeni' && !item) notFound();
      return (
        <>
          <Heading
            title={item?.data.name.tr || 'Yeni ürün'}
            back="/admin/urunler"
          />
          <ProductEditor
            key={record}
            initial={item}
            cats={cats}
            initialMedia={await media()}
            currency={settings.currency}
          />
        </>
      );
    }
    const list = items.filter(
      (item) =>
        (!status || item.status === status) &&
        searchable(item.data.name.tr + ' ' + item.data.sku).includes(
          searchable(q),
        ),
    );
    const visible = list.slice((current - 1) * 25, current * 25);
    return (
      <>
        <Heading
          title="Ürünler"
          description={items.length + ' ürün'}
          create={['/admin/urunler/yeni', 'Ürün ekle']}
        />
        <Card>
          <SearchForm
            q={q}
            status={status}
            options={productStatuses}
            placeholder="Ürün adı veya kodu"
          />
          {visible.length ? (
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Ürün</th>
                    <th>Kategori</th>
                    <th>Durum</th>
                    <th>Fiyat ({settings.currency})</th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((item) => (
                    <tr key={item.id}>
                      <td>
                        <Link
                          className="admin-item"
                          href={'/admin/urunler/' + item.id}
                        >
                          <span className="admin-thumb">
                            <Picture
                              image={item.data.gallery[0]}
                              locale="tr"
                              sizes="54px"
                              decorative
                            />
                          </span>
                          <span>
                            <strong>{item.data.name.tr}</strong>
                            {item.data.sku && <small>{item.data.sku}</small>}
                          </span>
                        </Link>
                      </td>
                      <td>
                        {cats.find((cat) => cat.id === item.categoryId)?.data
                          .name.tr || '—'}
                      </td>
                      <td>
                        <Badge
                          tone={
                            item.status === 'published'
                              ? 'green'
                              : item.status === 'hidden'
                                ? 'amber'
                                : 'neutral'
                          }
                        >
                          {
                            productStatuses.find(
                              ([value]) => value === item.status,
                            )?.[1]
                          }
                        </Badge>
                      </td>
                      <td>{item.price ?? '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p>Aramanıza uygun ürün bulunamadı.</p>
          )}
          <Pagination
            page={current}
            more={list.length > current * 25}
            q={q}
            status={status}
          />
        </Card>
      </>
    );
  }
  if (part === 'kategoriler') {
    const list = await categories();
    if (record) {
      const item = list.find((row) => row.id === record);
      if (record !== 'yeni' && !item) notFound();
      return (
        <>
          <Heading
            title={item?.data.name.tr || 'Yeni kategori'}
            back="/admin/kategoriler"
          />
          <CategoryEditor
            key={record}
            initial={item}
            cats={list}
            initialMedia={await media()}
          />
        </>
      );
    }
    return (
      <>
        <Heading
          title="Kategoriler"
          create={['/admin/kategoriler/yeni', 'Kategori ekle']}
        />
        <Card>
          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Kategori</th>
                  <th>Üst kategori</th>
                  <th>Sıra</th>
                  <th>Durum</th>
                </tr>
              </thead>
              <tbody>
                {list.map((item) => (
                  <tr key={item.id}>
                    <td>
                      <Link href={'/admin/kategoriler/' + item.id}>
                        <strong>{item.data.name.tr}</strong>
                      </Link>
                    </td>
                    <td>
                      {list.find((cat) => cat.id === item.parentId)?.data.name
                        .tr || '—'}
                    </td>
                    <td>{item.position}</td>
                    <td>
                      <Badge tone={item.published ? 'green' : 'neutral'}>
                        {item.published ? 'Yayında' : 'Gizli'}
                      </Badge>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {!list.length && <p>Henüz kategori eklenmedi.</p>}
        </Card>
      </>
    );
  }
  if (part === 'kampanyalar') {
    const [list, active, now] = await Promise.all([
      campaigns(true),
      campaigns(),
      calendarNow(),
    ]);
    if (record) {
      const item = list.find((row) => row.id === record);
      if (record !== 'yeni' && !item) notFound();
      const [items, cats, files] = await Promise.all([
        products(true),
        categories(),
        media(),
      ]);
      return (
        <>
          <Heading
            title={item?.data.content.title.tr || 'Yeni kampanya'}
            back="/admin/kampanyalar"
          />
          <CampaignEditor
            key={record}
            initial={item}
            products={items.map((row) => [row.id, row.data.name.tr])}
            variants={items.flatMap(row => row.data.variants.map(option => [row.id + ':' + option.id, row.data.name.tr + ' · ' + option.name.tr] as const))}
            categories={cats.map((row) => [row.id, row.data.name.tr])}
            initialMedia={files}
          />
        </>
      );
    }
    return (
      <>
        <Heading
          title="Kampanyalar"
          create={['/admin/kampanyalar/yeni', 'Kampanya ekle']}
        />
        <Card>
          {list.length ? (
            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Kampanya</th>
                    <th>İndirim</th>
                    <th>Başlangıç</th>
                    <th>Bitiş</th>
                    <th>Durum</th>
                  </tr>
                </thead>
                <tbody>
                  {list.map((item) => (
                    <tr key={item.id}>
                      <td>
                        <Link href={'/admin/kampanyalar/' + item.id}>
                          <strong>
                            {item.data.content.title.tr || 'Kampanya'}
                          </strong>
                        </Link>
                      </td>
                      <td>
                        {item.kind === 'percent' ? '%' : ''}
                        {item.amount}
                      </td>
                      <td>{dateTr(item.startsAt)}</td>
                      <td>{dateTr(item.endsAt)}</td>
                      <td>
                        <Badge
                          tone={
                            active.some((row) => row.id === item.id)
                              ? 'green'
                              : 'neutral'
                          }
                        >
                          {active.some((row) => row.id === item.id)
                            ? 'Aktif'
                            : item.enabled
                              ? item.endsAt <= now
                                ? 'Sona erdi'
                                : 'Planlandı'
                              : 'Kapalı'}
                        </Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p>Henüz kampanya oluşturulmadı.</p>
          )}
        </Card>
      </>
    );
  }
  if (part === 'talepler') {
    const list = await requests(
      q,
      requestStatus.safeParse(status).success ? status : '',
      (current - 1) * 25,
    );
    return (
      <>
        <Heading title={titles[part]} />
        <Card>
          <SearchForm
            q={q}
            status={status}
            options={Object.entries(statuses)}
            placeholder="Ad, şirket, e-posta, telefon veya talep no"
          />
          {list.length ? (
            list.map((row) => <RequestDetails key={row.id} row={row} />)
          ) : (
            <p>Aramanıza uygun talep bulunamadı.</p>
          )}
          <Pagination
            page={current}
            more={list.length === 25}
            q={q}
            status={status}
          />
        </Card>
      </>
    );
  }
  const settings = await site();
  if (part === 'fiyatlar') {
    const [items, cats, batches] = await Promise.all([
      products(true),
      categories(),
      priceBatches(),
    ]);
    return (
      <>
        <Heading title={titles[part]} />
        <PriceEditor
          products={items.map((item) => ({
            id: item.id,
            name: item.data.name.tr,
            price: item.price,
            visible: item.priceVisible,
          }))}
          categories={cats.map((cat) => [cat.id, cat.data.name.tr])}
          batches={batches}
          visibility={settings.showPrices}
          currency={settings.currency}
        />
      </>
    );
  }
  const files = await media();
  if (part === 'site' || part === 'ceviriler') {
    const [items, cats, [record]] = await Promise.all([
      products(true),
      categories(),
      rows<{ data: unknown }>('SELECT data FROM site_drafts WHERE admin_id=?', [
        account.id,
      ]),
    ]);
    const draft = record
      ? json<{ changes: Partial<Site>; baseline: Partial<Site> }>(record.data)
      : undefined;
    const current =
      draft &&
      Object.entries(draft.baseline).every(([key, value]) =>
        isDeepStrictEqual(settings[key as keyof Site] ?? null, value),
      );
    return (
      <>
        <Heading
          title={titles[part]}
          description={
            part === 'ceviriler'
              ? 'Site, ürün ve kategori metinlerini Türkçe, İngilizce, Arapça ve Rusça düzenleyin.'
              : undefined
          }
        />
        <SiteEditor
          key={part}
          initial={settings}
          savedDraft={current ? draft?.changes : undefined}
          initialMedia={files}
          productOptions={items
            .filter((item) => item.status === 'published')
            .map((item) => [item.id, item.data.name.tr])}
          catOptions={cats
            .filter((cat) => cat.published)
            .map((cat) => [cat.id, cat.data.name.tr])}
          translations={part === 'ceviriler'}
        />
      </>
    );
  }
  if (part === 'medya')
    return (
      <>
        <Heading title={titles[part]} />
        <MediaLibrary items={files} usage={await allMediaUsage()} />
      </>
    );
  if (part === 'seo')
    return (
      <>
        <Heading title={titles[part]} />
        <SeoEditor
          initial={settings}
          redirects={await redirects()}
          initialMedia={files}
        />
      </>
    );
  return (
    <>
      <Heading title={titles[part]} />
      <SettingsEditor
        initial={settings}
        initialMedia={files}
        email={account.email}
      />
    </>
  );
}
