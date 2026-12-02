import { z } from 'zod';
import { validGtin } from './identifiers';

export const locales = ['tr', 'en', 'ar', 'ru'] as const;
export type Locale = (typeof locales)[number];
export const localeNames = {
  tr: 'Türkçe',
  en: 'English',
  ar: 'العربية',
  ru: 'Русский',
};
export const isLocale = (value: string): value is Locale =>
  locales.some((locale) => locale === value);
export const text = (max = 500) => z.string().trim().max(max);
export const translated = (max = 500) =>
  z.object({
    tr: text(max),
    en: text(max),
    ar: text(max),
    ru: text(max).optional(),
  });
export type Translated = z.infer<ReturnType<typeof translated>>;
export function readMapCoordinates(value?: string) {
  if (!value || !/^-?\d+(?:\.\d+)?,\s*-?\d+(?:\.\d+)?$/.test(value.trim())) return;
  const [lat, lng] = value.split(',').map(Number);
  if (Math.abs(lat) <= 85 && Math.abs(lng) <= 180) return { lat, lng };
}
export const emptyTranslation: Translated = { tr: '', en: '', ar: '' };
export const loc = (value: Translated, locale: Locale) =>
  value[locale] || value.tr;
export const id = z.uuid();
export const slug = z
  .string()
  .trim()
  .min(1)
  .max(180)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
export const money = z.string().regex(/^(?:0|[1-9]\d{0,9})(?:\.\d{1,2})?$/);
export const imagePath = z
  .string()
  .max(500)
  .refine(
    (value) =>
      value === '' ||
      /^\/(?:media\/[a-f0-9-]{36}|seed\/[\w.-]+|assets\/(?:categories|editorial)\/[a-z-]+\.webp|assets\/catalogue-staging\/[a-z0-9-]+\/[a-z0-9-]+\/(?:studio|lifestyle)\.webp)$/.test(
        value,
      ) ||
      /^https:\/\/mirbahce\.com\.tr\/wp-content\/uploads\/[\w.%/-]+$/.test(
        value,
      ),
    'Geçerli bir görsel seçin.',
  );
export const localPath = z
  .string()
  .trim()
  .min(1)
  .max(500)
  .refine(
    (value) =>
      value.startsWith('/') &&
      !value.startsWith('//') &&
      !/[\\\u0000-\u0020]/.test(value) &&
      !/%(?:2f|5c|0[ad])/i.test(value),
  );
export const webLink = z
  .string()
  .max(500)
  .refine((value) => {
    if (value === '' || localPath.safeParse(value).success) return true;
    try {
      return new URL(value).protocol === 'https:';
    } catch {
      return false;
    }
  });
const focalPoint = z.object({
  x: z.number().min(0).max(100),
  y: z.number().min(0).max(100),
});
export const image = z.object({
  src: imagePath,
  alt: translated(250),
  focal: z.object({ desktop: focalPoint, mobile: focalPoint }).optional(),
});
export const meta = z.object({
  title: translated(180),
  description: translated(400),
  image: imagePath,
  index: z.boolean(),
  canonical: webLink,
});
export const section = z.object({
  title: translated(180),
  eyebrow: translated(100),
  description: translated(3000),
  image,
  button: translated(100),
  href: webLink,
});
export const sectionKeys = [
  'hero',
  'categories',
  'featured',
  'campaign',
  'about',
  'contact',
] as const;
export const sectionKey = z.enum(sectionKeys);
export const page = z.object({
  slug,
  content: section,
  seo: meta,
  published: z.boolean(),
  gallery: z.array(image).max(12).optional(),
});
export const siteSchema = z
  .object({
    name: text(100).min(1),
    logo: image,
    phone: text(60).regex(/^(?:|[+\d() .-]{5,60})$/),
    whatsapp: text(35).regex(/^\d{0,20}$/),
    floatingWhatsappEnabled: z.boolean().optional(),
    email: z.union([z.email(), z.literal('')]),
    address: translated(300),
    mapCoordinates: text(80).refine(value => !value || Boolean(readMapCoordinates(value)), 'Geçerli enlem ve boylam girin.').optional(),
    social: z.array(z.object({ label: text(60), href: webLink })).max(10),
    nav: z.object({
      products: translated(80),
      about: translated(80),
      contact: translated(80),
      quote: translated(80),
    }),
    footer: section,
    shopLook: z
      .object({
        published: z.boolean(),
        title: translated(180),
        image,
        hotspots: z
          .array(
            z.object({
              product: id,
              x: z.number().min(0).max(100),
              y: z.number().min(0).max(100),
            }),
          )
          .max(12),
      })
      .nullish(),
    slides: z.array(section).min(1).max(10),
    categories: section,
    featured: section,
    campaign: section,
    about: section,
    contact: section,
    pages: z.array(page).max(20),
    order: z
      .array(z.object({ key: sectionKey, visible: z.boolean() }))
      .length(sectionKeys.length)
      .refine(
        (order) =>
          new Set(order.map((item) => item.key)).size === sectionKeys.length,
      ),
    featuredIds: z.array(id).max(24),
    categoryIds: z.array(id).max(30),
    shortcutCategoryIds: z.array(id).max(30).optional(),
    currency: z.enum(['TRY', 'EUR', 'USD', 'GBP']),
    showPrices: z.boolean(),
    languages: z
      .array(z.enum(locales))
      .min(1)
      .max(4)
      .refine(
        (value) => value.includes('tr') && new Set(value).size === value.length,
      ),
    seo: meta,
    googleVerification: text(180),
    analytics: z.string().regex(/^(?:|G-[A-Z0-9]{4,20})$/),
    merchantVerification: text(180),
    merchantFeed: z.boolean(),
    notificationTo: z.union([z.email(), z.literal('')]),
  })
  .superRefine((value, ctx) => {
    const slugs = value.pages.map((p) => p.slug);
    if (new Set(slugs).size !== slugs.length)
      ctx.addIssue({
        code: 'custom',
        path: ['pages'],
        message: 'Sayfa adresleri benzersiz olmalıdır.',
      });
  });
export type Site = z.infer<typeof siteSchema>;
export type PublicSite = Omit<Site, 'notificationTo'>;
export type Section = z.infer<typeof section>;
export type Asset = z.infer<typeof image>;
export type Seo = z.infer<typeof meta>;

export const categoryData = z
  .object({
    name: translated(180),
    description: translated(3000),
    image,
    navImage: image.optional(),
    shortcutImage: image.optional(),
    seo: meta,
    placeholder: z.boolean(),
  })
  .refine((value) => Boolean(value.name.tr), {
    path: ['name', 'tr'],
    message: 'Türkçe kategori adı gerekli.',
  });
export const categorySchema = z.object({
  id: id.optional(),
  slug,
  parentId: id.nullable(),
  position: z.number().int().min(0).max(10000),
  published: z.boolean(),
  data: categoryData,
});
export type Category = z.infer<typeof categorySchema> & { id: string };

export const spec = z
  .object({ label: translated(200), value: translated(500) })
  .refine((item) => Boolean(item.label.tr), {
    message: 'Teknik özellik için Türkçe ad gerekli.',
  });
export const variant = z
  .object({
    id: slug,
    name: translated(150),
    hex: z
      .string()
      .regex(/^#[a-f0-9]{6}$/i)
      .optional(),
    gallery: z.array(image).max(24).optional(),
    lifestyle: image.optional(),
    sku: text(120).optional(),
    gtin: text(14).refine(value => !value || validGtin(value), 'GTIN kontrol basamağı geçersiz.').optional(),
    mpn: text(70).optional(),
    sourceFilename: text(255).optional(),
    sourcePage: z.union([z.number().int().min(1).max(500), text(100), z.null()]).optional(),
    packageSize: z.number().int().min(1).max(100_000_000).optional(),
    price: money.optional(),
    availability: z
      .enum(['in-stock', 'out-of-stock', 'preorder', 'backorder'])
      .optional(),
    published: z.boolean().optional(),
  })
  .loose()
  .refine((item) => Boolean(item.name.tr), {
    path: ['name', 'tr'],
    message: 'Varyantın Türkçe adı gerekli.',
  });
export const productData = z
  .object({
    packageSize: z.number().int().min(1).max(100_000_000).optional(),
    name: translated(220),
    description: translated(18000),
    short: translated(1200),
    sku: text(120),
    gallery: z.array(image).max(24),
    studio: image.optional(),
    lifestyle: image.optional(),
    specs: z.array(spec).max(90),
    variants: z.array(variant).max(60),
    google: z
      .object({
        include: z.boolean(),
        condition: z.enum(['new', 'used', 'refurbished']),
        brand: text(100),
        material: text(200),
        category: text(160),
        gtin: text(14).refine(value => !value || validGtin(value), 'GTIN kontrol basamağı geçersiz.'),
        mpn: text(70),
      })
      .optional(),
    wholesale: z
      .object({
        minimum: z.number().int().min(1).max(9999),
        increment: z.number().int().min(1).max(9999),
        tiers: z
          .array(
            z
              .object({
                quantity: z.number().int().min(1).max(9999),
                kind: z.enum(['percent', 'fixed']),
                amount: money,
              })
              .refine(
                (tier) => tier.kind === 'fixed' || Number(tier.amount) <= 100,
              ),
          )
          .max(30)
          .refine(
            (tiers) =>
              new Set(tiers.map((tier) => tier.quantity)).size === tiers.length,
          ),
      })
      .optional(),
    availability: z.enum([
      '',
      'in-stock',
      'out-of-stock',
      'preorder',
      'backorder',
    ]),
    seo: meta,
    placeholder: z.boolean(),
  })
  .loose()
  .refine((value) => Boolean(value.name.tr), {
    path: ['name', 'tr'],
    message: 'Türkçe ürün adı gerekli.',
  })
  .refine(
    (value) =>
      new Set(value.variants.map((item) => item.id)).size ===
      value.variants.length,
    { path: ['variants'], message: 'Varyant kodları benzersiz olmalıdır.' },
  );
export const productSchema = z.object({
  id: id.optional(),
  updatedAt: z.iso.datetime().optional(),
  slug,
  categoryId: id.nullable(),
  status: z.enum(['published', 'hidden', 'archived']),
  featured: z.boolean(),
  price: money.nullable(),
  discount: money.nullable(),
  priceVisible: z.boolean(),
  data: productData,
});
export type Product = z.infer<typeof productSchema> & {
  id: string;
  updatedAt: string;
};

const date = z.iso.datetime();
export const campaignData = z.object({
  content: section,
  productIds: z.array(id).max(400),
  categoryIds: z.array(id).max(100),
  variantKeys: z.array(z.string().regex(/^[0-9a-f-]{36}:[a-z0-9-]+$/i).max(220)).max(400).optional(),
  specialPrice: z.boolean().optional(),
  minimumQuantity: z.number().int().min(1).max(100000).optional(),
  showBanner: z.boolean().optional(),
  showCountdown: z.boolean().optional(),
});
export const campaignSchema = z.object({
  id: id.optional(),
  enabled: z.boolean(),
  kind: z.enum(['percent', 'fixed']),
  amount: money,
  startsAt: date,
  endsAt: date,
  data: campaignData,
});
export type Campaign = z.infer<typeof campaignSchema> & { id: string };

export const statuses = {
  new: 'Yeni',
  contacted: 'İletişime Geçildi',
  quoted: 'Teklif Gönderildi',
  accepted: 'Onaylandı',
  completed: 'Tamamlandı',
  cancelled: 'İptal Edildi',
} as const;
export const requestStatus = z.enum([
  'new',
  'contacted',
  'quoted',
  'accepted',
  'completed',
  'cancelled',
]);
const telephone = text(60)
  .transform((value) =>
    value.replace(/[٠-٩۰-۹]/g, (digit) => String(digit.charCodeAt(0) % 16)),
  )
  .refine(
    (value) =>
      /^[+\d ()/.-]+$/.test(value) &&
      /^\d{6,20}$/.test(value.replace(/\D/g, '')),
  );
export const quoteSchema = z.object({
  id: id,
  locale: z.enum(locales),
  name: text(160).min(2),
  company: text(160),
  phone: telephone,
  email: z.email().max(254),
  message: text(3500),
  website: z.literal(''),
  items: z
    .array(
      z.object({
        id,
        variant: slug.or(z.literal('')),
        quantity: z.number().int().min(1).max(9999),
      }),
    )
    .max(50),
});
export type QuoteInput = z.infer<typeof quoteSchema>;

export const mediaSchema = z.object({ id, alt: text(250) });
export type Media = {
  id: string;
  filename: string;
  alt: string;
  createdAt: string;
  widths: number[];
};
export const redirectSchema = z.object({
  source: localPath,
  target: localPath.refine((p) => !/^\/(?:api|admin)(?:\/|$)/.test(p)),
  permanent: z.boolean(),
});
export type RedirectRule = z.infer<typeof redirectSchema>;
export const priceSchema = z.object({
  kind: z.enum(['percentage', 'fixed']),
  amount: money,
  direction: z.enum(['increase', 'decrease']),
  scope: z.enum(['all', 'products', 'categories']),
  ids: z.array(id).max(600),
});
export type PriceInput = z.infer<typeof priceSchema>;
export type PriceChange = {
  id: string;
  slug: string;
  name: string;
  old: string;
  next: string;
  oldDiscount: string | null;
  nextDiscount: string | null;
};
export type PriceBatch = {
  id: string;
  createdAt: string;
  restoredAt: string | null;
  changes: number;
};
export type RequestItem = {
  name: string;
  slug: string;
  variant: string;
  quantity: number;
};
export type RequestRow = {
  id: string;
  name: string;
  company: string;
  phone: string;
  email: string;
  message: string;
  notes: string;
  status: z.infer<typeof requestStatus>;
  notification: string;
  createdAt: string;
  items: RequestItem[];
};
export const cleanSlug = (input: string) =>
  input
    .toLocaleLowerCase('tr')
    .replaceAll('ı', 'i')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 180)
    .replace(/-$/, '');
