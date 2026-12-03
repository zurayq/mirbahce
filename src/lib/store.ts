import { cache } from 'react';
import Decimal from 'decimal.js';
import { normalizeReviewedProductMedia } from './product-photos';
import type { PoolConnection } from 'mysql2/promise';
import { json, rows } from './db';
import {
  type Campaign,
  type Category,
  type Locale,
  type Product,
  type PublicSite,
  type Site,
  type Media,
  type RedirectRule,
} from './model';
import { appOrigin } from './security';
import { applyReturnsPolicy, siteDefaults } from './defaults';

type CategoryDb = {
  id: string;
  slug: string;
  parent_id: string | null;
  position: number;
  published: number;
  data: unknown;
};
type ProductDb = {
  id: string;
  slug: string;
  category_id: string | null;
  status: Product['status'];
  featured: number;
  price: string | null;
  discount_price: string | null;
  price_visible: number;
  data: unknown;
  updated_at: string;
};
type CampaignDb = {
  id: string;
  enabled: number;
  kind: Campaign['kind'];
  amount: string;
  starts_at: string;
  ends_at: string;
  data: unknown;
};
const utc = (date: string) =>
  new Date(date.replace(' ', 'T') + 'Z').toISOString();
export const readProduct = (row: ProductDb): Product => ({
  id: row.id,
  slug: row.slug,
  categoryId: row.category_id,
  status: row.status,
  featured: Boolean(row.featured),
  price: row.price,
  discount: row.discount_price,
  priceVisible: Boolean(row.price_visible),
  data: normalizeReviewedProductMedia(json(row.data)),
  updatedAt: utc(row.updated_at),
});
export const site = cache(async (cx?: PoolConnection) => {
  const [row] = await rows<{ data: unknown }>(
    'SELECT data FROM site WHERE id=1',
    [],
    cx,
  );
  if (!row) throw new Error('Run npm run db:init first');
  const stored = json<Site>(row.data);
  const settings = { ...stored, pages: applyReturnsPolicy(stored.pages) };
  return !settings.logo?.src || ['/seed/logo.webp', '/seed/mirbahce-logo-v1.webp'].includes(settings.logo.src)
    ? { ...settings, logo: siteDefaults.logo }
    : settings;
});
export const publicSite = cache(async (): Promise<PublicSite> => {
  const settings = { ...(await site()) };
  const [sales] = await rows<{ data: unknown }>(
    'SELECT data FROM commerce_settings WHERE id=1',
  );
  const channels = sales
    ? json<{ phoneEnabled?: boolean; whatsappEnabled?: boolean }>(sales.data)
    : undefined;
  if (channels?.phoneEnabled === false) settings.phone = '';
  if (channels?.whatsappEnabled === false) settings.whatsapp = '';
  const legacyAboutImage = '/seed/about.webp';
  if (settings.about.image.src === legacyAboutImage || settings.pages.some(page =>
    page.content.image.src === legacyAboutImage || page.gallery?.some(image => image.src === legacyAboutImage),
  )) {
    const { items } = await catalogue();
    const approved = items.find(item => item.slug === 'garda-3-1-1-sofa-set')?.data.lifestyle
      ?? items.find(item => !item.data.placeholder && item.data.lifestyle?.src)?.data.lifestyle;
    const replace = (image: Site['about']['image']) =>
      image.src === legacyAboutImage ? approved ?? { ...image, src: '' } : image;
    settings.about = { ...settings.about, image: replace(settings.about.image) };
    settings.pages = settings.pages.map(page => ({
      ...page,
      content: { ...page.content, image: replace(page.content.image) },
      gallery: page.gallery?.map(replace).filter(image => image.src),
    }));
  }
  delete (settings as Partial<Site>).notificationTo;
  if (process.env.INDEXING_DISABLED === 'true')
    settings.seo = { ...settings.seo, index: false };
  return settings;
});
export const categories = cache(async (cx?: PoolConnection) =>
  (
    await rows<CategoryDb>(
      'SELECT * FROM categories ORDER BY position,slug',
      [],
      cx,
    )
  ).map((row): Category => ({
    id: row.id,
    slug: row.slug,
    parentId: row.parent_id,
    position: row.position,
    published: Boolean(row.published),
    data: json(row.data),
  })),
);
export const products = cache(async (admin = false) =>
  (
    await rows<ProductDb>(
      admin
        ? 'SELECT * FROM products ORDER BY updated_at DESC, slug'
        : "SELECT * FROM products WHERE status='published' ORDER BY featured DESC, updated_at DESC, slug",
    )
  ).map(readProduct),
);
export const campaigns = cache(async (admin = false, cx?: PoolConnection) =>
  (
    await rows<CampaignDb>(
      admin
        ? 'SELECT * FROM campaigns ORDER BY starts_at DESC,id'
        : 'SELECT * FROM campaigns WHERE enabled=1 AND starts_at<=UTC_TIMESTAMP() AND ends_at>UTC_TIMESTAMP() ORDER BY starts_at DESC,id',
      [],
      cx,
    )
  ).map((row): Campaign => ({
    id: row.id,
    enabled: Boolean(row.enabled),
    kind: row.kind,
    amount: row.amount,
    startsAt: utc(row.starts_at),
    endsAt: utc(row.ends_at),
    data: json(row.data),
  })),
);
export const activeCategories = cache(async () => {
  const all = await categories();
  const byId = new Map(all.map((item) => [item.id, item]));
  return all.filter((item) => {
    const visited = new Set<string>();
    let current: Category | undefined = item;
    while (current) {
      if (!current.published || visited.has(current.id)) return false;
      visited.add(current.id);
      current = current.parentId ? byId.get(current.parentId) : undefined;
    }
    return true;
  });
});
export const catalogue = cache(async () => {
  const [cats, items] = await Promise.all([activeCategories(), products()]);
  const known = new Set(cats.map((cat) => cat.id));
  return {
    cats,
    items: items.filter(
      (item) => !item.categoryId || known.has(item.categoryId),
    ),
  };
});
export function descendants(cats: Category[], id: string) {
  const result = new Set([id]);
  for (let pass = 0; pass < cats.length; pass++) {
    const size = result.size;
    for (const cat of cats)
      if (cat.parentId && result.has(cat.parentId)) result.add(cat.id);
    if (size === result.size) break;
  }
  return result;
}
export function categoryTrail(cats: Category[], item?: Category) {
  const result: Category[] = [];
  for (
    let current = item;
    current && !result.some((cat) => cat.id === current?.id);
    current = cats.find((cat) => cat.id === current?.parentId)
  )
    result.unshift(current);
  return result;
}
export function publicPrice(
  product: Product,
  settings: PublicSite,
  active: Campaign[],
  cats: Category[],
  selection?: { variant?: Product['data']['variants'][number]; quantity?: number },
) {
  const regular = selection?.variant?.price ?? product.price;
  if (
    !settings.showPrices ||
    !product.priceVisible ||
    regular === null ||
    product.data.placeholder
  )
    return null;
  const base = new Decimal(regular);
  let effective =
    product.discount === null || selection?.variant?.price !== undefined
      ? base : Decimal.min(base, product.discount);
  const ancestry = new Set(
    categoryTrail(
      cats,
      cats.find((cat) => cat.id === product.categoryId),
    ).map((cat) => cat.id),
  );
  for (const campaign of active) {
    const { productIds, categoryIds, variantKeys, specialPrice, minimumQuantity } = campaign.data;
    if (minimumQuantity && (selection?.quantity ?? 1) < minimumQuantity) continue;
    if (
      (productIds.length || categoryIds.length || variantKeys?.length) &&
      !productIds.includes(product.id) &&
      !variantKeys?.includes(product.id + ':' + selection?.variant?.id) &&
      !categoryIds.some((id) => ancestry.has(id))
    )
      continue;
    const candidate =
      specialPrice ? new Decimal(campaign.amount) : campaign.kind === 'fixed'
        ? base.minus(campaign.amount)
        : base.times(
            new Decimal(1).minus(new Decimal(campaign.amount).div(100)),
          );
    effective = Decimal.min(
      effective,
      Decimal.max(0, candidate).toDecimalPlaces(2, Decimal.ROUND_HALF_UP),
    );
  }
  return { base: base.toFixed(2), final: effective.toFixed(2) };
}
export function formatMoney(
  value: string,
  currency: Site['currency'],
  locale: Locale,
) {
  return Intl.NumberFormat(locale, { style: 'currency', currency }).format(
    Number(value),
  );
}
export async function calendarNow() {
  const [row] = await rows<{ date: string }>('SELECT UTC_TIMESTAMP(3) AS date');
  return utc(row.date);
}
export function publicUrl(path: string) {
  return new URL(path, appOrigin()).href;
}

export const media = async () =>
  (
    await rows<{
      id: string;
      filename: string;
      alt: string;
      widths: unknown;
      created_at: string;
    }>('SELECT * FROM media ORDER BY created_at DESC')
  ).map((row): Media => ({
    id: row.id,
    filename: row.filename,
    alt: row.alt,
    widths: json(row.widths),
    createdAt: utc(row.created_at),
  }));
export const redirects = async () =>
  (
    await rows<{ source: string; target: string; permanent: number }>(
      'SELECT * FROM redirects ORDER BY source',
    )
  ).map((row): RedirectRule => ({
    source: row.source,
    target: row.target,
    permanent: Boolean(row.permanent),
  }));
