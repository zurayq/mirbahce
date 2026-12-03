'use client';
import { useState } from 'react';
import Link from 'next/link';
import { Copy, ExternalLink, Plus, Save, Trash2 } from 'lucide-react';
import type { Category, Locale, Media, Product } from '@/lib/model';
import { cleanSlug } from '@/lib/model';
import { isDimensionSpec, publicSpecifications } from '@/lib/public-product';
import { asset, newCategory, newProduct, t } from '@/lib/defaults';
import { api, useAction } from './action';
import {
  AssetField,
  Feedback,
  Field,
  LocaleTabs,
  MetaFields,
  reorder,
  RowActions,
  SelectField,
  Toggle,
  Translation,
  UploadButton,
} from './fields';
import { Button, Card } from './ui';

type ProductDraft = Omit<Product, 'id' | 'updatedAt'> & {
  id?: string;
  updatedAt?: string;
};
type CategoryDraft = Omit<Category, 'id'> & { id?: string };
import { productStatuses } from '@/lib/admin-labels';
export function ProductEditor({
  initial,
  cats,
  initialMedia,
  currency,
}: {
  initial?: Product;
  cats: Category[];
  initialMedia: Media[];
  currency: string;
}) {
  const [draft, setDraft] = useState<ProductDraft>(initial || newProduct());
  const [media, setMedia] = useState(initialMedia);
  const [locale, setLocale] = useState<Locale>('tr');
  const [section, setSection] = useState('general');
  const action = useAction();
  const data = draft.data;
  const patch = (changes: Partial<ProductDraft>) =>
    setDraft((value) => ({ ...value, ...changes }));
  const details = (changes: Partial<ProductDraft['data']>) =>
    setDraft((value) => ({ ...value, data: { ...value.data, ...changes } }));
  const addMedia = (items: Media[]) =>
    setMedia((values) => [...items, ...values]);
  async function save() {
    await action.run(async () => {
      const result = await api<{ id: string; updatedAt?: string }>(
        'product',
        draft,
      );
      if (result.updatedAt) patch({ updatedAt: result.updatedAt });
      if (!initial) action.router.replace('/admin/urunler/' + result.id);
    });
  }
  async function duplicate() {
    await action.run(async () => {
      const suffix = '-kopya-' + Date.now().toString(36);
      const result = await api<{ id: string }>('product', {
        ...draft,
        id: undefined,
        updatedAt: undefined,
        slug:
          draft.slug.slice(0, 180 - suffix.length).replace(/-$/, '') + suffix,
        status: 'hidden',
        featured: false,
        data: {
          ...data,
          name: { ...data.name, tr: (data.name.tr + ' (Kopya)').slice(0, 220) },
        },
      });
      action.router.push('/admin/urunler/' + result.id);
    }, 'Ürün gizli bir kopya olarak kaydedildi.');
  }
  return (
    <div className="admin-stack studio-product" data-section={section}>
      <div className="admin-actions studio-product-toolbar">
        {section !== 'translations' && <LocaleTabs value={locale} onChange={setLocale} />}
        {initial?.status === 'published' && (
          <Button variant="secondary" asChild>
            <Link href={'/tr/urun/' + initial.slug} target="_blank">
              <ExternalLink size={16} />
              Ürünü gör
            </Link>
          </Button>
        )}
        {initial && (
          <Button
            variant="secondary"
            disabled={action.busy}
            onClick={() => void duplicate()}
          >
            <Copy size={16} />
            Çoğalt
          </Button>
        )}
        <Button disabled={action.busy} onClick={() => void save()}>
          <Save size={16} />
          Kaydet
        </Button>
      </div>
      <Feedback message={action.message} error={action.error} />
      <div className="studio-tabs" aria-label="Ürün formu bölümleri">
        {[
          ['general', 'Ürün'], ['photos', 'Fotoğraflar'], ['variants', 'Renkler'],
          ['price', 'Fiyat ve Stok'], ['specs', 'Özellikler'], ['translations', 'Çeviriler'], ['seo', 'SEO'],
        ].map(([key, label]) => <button key={key} type="button" aria-pressed={section === key} onClick={() => setSection(key)}>{label}</button>)}
      </div>
      {section === 'translations' && <Card><h2>Ürün çevirileri</h2><p>Bir dil seçerek ürün adını ve metinlerini düzenleyin. Fotoğraf, varyant ve teknik özellik alanları da seçili dili kullanır.</p>
        <LocaleTabs value={locale} onChange={setLocale} /></Card>}
      <Card className="studio-product-section" data-panel="general">
        <h2>Ürün bilgileri</h2>
        <Translation
          name="Ürün adı"
          value={data.name}
          locale={locale}
          onChange={(name) =>
            setDraft((value) => ({
              ...value,
              slug:
                !initial &&
                locale === 'tr' &&
                (!value.slug || value.slug === cleanSlug(value.data.name.tr))
                  ? cleanSlug(name.tr)
                  : value.slug,
              data: { ...value.data, name },
            }))
          }
        />
        <div className="admin-two">
          <Field
            name="Adres kısa adı"
            value={draft.slug}
            onChange={(slug) => patch({ slug: cleanSlug(slug) })}
          />
          <Field
            name="Ürün kodu (SKU)"
            value={data.sku}
            onChange={(sku) => details({ sku })}
          />
          <SelectField
            name="Kategori"
            value={draft.categoryId || ''}
            onChange={(categoryId) => patch({ categoryId: categoryId || null })}
            options={[
              ['', 'Kategorisiz'],
              ...cats.map(
                (cat) =>
                  [
                    cat.id,
                    (cat.parentId ? '— ' : '') + cat.data.name.tr,
                  ] as const,
              ),
            ]}
          />
          <SelectField
            name="Yayın durumu"
            value={draft.status}
            onChange={(status) =>
              patch({ status: status as Product['status'] })
            }
            options={productStatuses}
          />
          <SelectField
            name="Stok durumu"
            value={data.availability}
            onChange={(availability) =>
              details({
                availability: availability as Product['data']['availability'],
              })
            }
            options={[
              ['', 'Belirtilmedi'],
              ['in-stock', 'Stokta'],
              ['out-of-stock', 'Stokta yok'],
              ['preorder', 'Ön sipariş'],
              ['backorder', 'Tedarik edilebilir'],
            ]}
          />
        </div>
        <Translation
          name="Kısa açıklama"
          value={data.short}
          locale={locale}
          area
          onChange={(short) => details({ short })}
        />
        <Translation
          name="Ürün açıklaması"
          value={data.description}
          locale={locale}
          area
          onChange={(description) => details({ description })}
        />
        <Toggle
          name="Öne çıkan ürün"
          value={draft.featured}
          onChange={(featured) => patch({ featured })}
        />
        <Toggle
          name="Hazırlık aşamasında; teklif almaya kapalı"
          value={data.placeholder}
          onChange={(placeholder) => details({ placeholder })}
        />
      </Card>
      <Card className="studio-product-section" data-panel="price">
        <h2>Fiyat ve stok</h2>
        {draft.price === null && <p className="admin-field-note">Ortak fiyat henüz belli değilse boş bırakabilirsiniz.</p>}
        {initial && <Button asChild variant="secondary"><Link href={'/admin/stok?q=' + encodeURIComponent(data.sku || data.name.tr)}>Varyant fiyatları ve stok</Link></Button>}
        <div className="admin-two">
          <Field
            name={'Normal fiyat (' + currency + ')'}
            value={draft.price ?? ''}
            onChange={(price) =>
              patch({ price: price.replace(',', '.') || null })
            }
          />
          <Field
            name={'İndirimli fiyat (' + currency + ')'}
            value={draft.discount ?? ''}
            onChange={(discount) =>
              patch({ discount: discount.replace(',', '.') || null })
            }
          />
        </div>
        <Toggle
          name="Ürün fiyatı görünür"
          value={draft.priceVisible}
          onChange={(priceVisible) => patch({ priceVisible })}
        />
      </Card>
      <Card className="studio-product-section" data-panel="photos">
        <h2>Ürün galerisi</h2>
        <div className="admin-two">
          <AssetField
            name="Stüdyo kapak fotoğrafı"
            value={data.studio || asset()}
            onChange={(studio) => details({ studio })}
            media={media}
            onUpload={addMedia}
            locale={locale}
          />
          <AssetField
            name="Yaşam alanı fotoğrafı"
            value={data.lifestyle || asset()}
            onChange={(lifestyle) => details({ lifestyle })}
            media={media}
            onUpload={addMedia}
            locale={locale}
          />
        </div>
        <div className="admin-gallery">
          {data.gallery.map((item, index) => (
            <div className="ordered-row" key={index}>
              <AssetField
                name={'Görsel ' + (index + 1)}
                value={item}
                locale={locale}
                onChange={(next) =>
                  details({
                    gallery: data.gallery.map((photo, n) =>
                      n === index ? next : photo,
                    ),
                  })
                }
                media={media}
                onUpload={addMedia}
              />
              <RowActions
                index={index}
                total={data.gallery.length}
                move={(to) =>
                  details({ gallery: reorder(data.gallery, index, to) })
                }
                remove={() =>
                  details({
                    gallery: data.gallery.filter((_, n) => n !== index),
                  })
                }
              />
            </div>
          ))}
        </div>
        {data.gallery.length < 24 && (
          <div className="admin-actions">
            <Button
              variant="secondary"
              onClick={() => details({ gallery: [...data.gallery, asset()] })}
            >
              <Plus size={16} />
              Görsel alanı
            </Button>
            <UploadButton
              multiple
              onAdd={(items) => {
                addMedia(items);
                setDraft((value) => ({
                  ...value,
                  data: {
                    ...value.data,
                    gallery: [
                      ...value.data.gallery,
                      ...items.map((item) =>
                        asset('/media/' + item.id, item.alt),
                      ),
                    ].slice(0, 24),
                  },
                }));
              }}
            />
          </div>
        )}
      </Card>
      <Card className="studio-product-section" data-panel="specs">
        <h2>Teknik özellikler</h2>
        {!publicSpecifications(data, 'tr').some(isDimensionSpec) && (
          <p className="admin-field-note">Ölçüler henüz doğrulanmadıysa boş bırakabilirsiniz.</p>
        )}
        {data.specs.map((spec, index) => (
          <div key={index} className="ordered-row">
            <div className="admin-two">
              <Translation
                name="Özellik adı"
                value={spec.label}
                locale={locale}
                onChange={(label) =>
                  details({
                    specs: data.specs.map((item, n) =>
                      n === index ? { ...item, label } : item,
                    ),
                  })
                }
              />
              <Translation
                name="Değer"
                value={spec.value}
                locale={locale}
                onChange={(value) =>
                  details({
                    specs: data.specs.map((item, n) =>
                      n === index ? { ...item, value } : item,
                    ),
                  })
                }
              />
            </div>
            <RowActions
              index={index}
              total={data.specs.length}
              move={(to) => details({ specs: reorder(data.specs, index, to) })}
              remove={() =>
                details({ specs: data.specs.filter((_, n) => n !== index) })
              }
            />
          </div>
        ))}
        <Button
          variant="secondary"
          disabled={data.specs.length >= 90}
          onClick={() =>
            details({ specs: [...data.specs, { label: t(), value: t() }] })
          }
        >
          <Plus size={16} />
          Özellik ekle
        </Button>
      </Card>
      <Card className="studio-product-section" data-panel="variants">
        <h2>Renk ve varyantlar</h2>
        {data.variants.map((variant, index) => (
          <div key={index} className="ordered-row">
            <div className="admin-two">
              <Field
                name="Varyant kodu"
                value={variant.id}
                onChange={(id) =>
                  details({
                    variants: data.variants.map((item, n) =>
                      n === index ? { ...item, id: cleanSlug(id) } : item,
                    ),
                  })
                }
              />
              <Translation
                name="Seçenek adı"
                value={variant.name}
                locale={locale}
                onChange={(name) =>
                  details({
                    variants: data.variants.map((item, n) =>
                      n === index ? { ...item, name } : item,
                    ),
                  })
                }
              />
            </div>
            <div className="admin-stack">
              <Field
                name="Renk kodu (#RRGGBB)"
                value={variant.hex || ''}
                onChange={(hex) =>
                  details({
                    variants: data.variants.map((row, i) =>
                      i === index ? { ...row, hex: hex || undefined } : row,
                    ),
                  })
                }
              />
              <Field
                name="Varyant SKU"
                value={variant.sku || ''}
                onChange={(sku) =>
                  details({
                    variants: data.variants.map((row, i) =>
                      i === index ? { ...row, sku } : row,
                    ),
                  })
                }
              />
              <div className="admin-two">
                {(['gtin', 'mpn'] as const).map(key => (
                  <Field key={key} name={key === 'gtin' ? 'Doğrulanmış varyant GTIN' : 'Varyant üretici kodu (MPN)'}
                    value={variant[key] || ''} onChange={value => details({
                      variants: data.variants.map((row, i) => i === index ? { ...row, [key]: value || undefined } : row),
                    })} />
                ))}
              </div>
              <Field
                name="Varyant fiyatı"
                value={variant.price || ''}
                onChange={(price) =>
                  details({
                    variants: data.variants.map((row, i) =>
                      i === index
                        ? {
                            ...row,
                            price: price.replace(',', '.') || undefined,
                          }
                        : row,
                    ),
                  })
                }
              />
              <SelectField
                name="Varyant stok durumu"
                value={variant.availability || ''}
                options={[
                  ['', 'Ürünle aynı'],
                  ['in-stock', 'Stokta'],
                  ['out-of-stock', 'Stokta yok'],
                  ['preorder', 'Ön sipariş'],
                  ['backorder', 'Tedarik edilebilir'],
                ]}
                onChange={(value) =>
                  details({
                    variants: data.variants.map((row, i) =>
                      i === index
                        ? {
                            ...row,
                            availability: (value ||
                              undefined) as typeof variant.availability,
                          }
                        : row,
                    ),
                  })
                }
              />
              <Toggle
                name="Varyant yayında"
                value={variant.published !== false}
                onChange={(published) =>
                  details({
                    variants: data.variants.map((row, i) =>
                      i === index ? { ...row, published } : row,
                    ),
                  })
                }
              />
              <AssetField
                name="Varyant yaşam alanı fotoğrafı"
                value={variant.lifestyle || asset()}
                locale={locale}
                media={media}
                onUpload={addMedia}
                onChange={(lifestyle) =>
                  details({
                    variants: data.variants.map((row, i) =>
                      i === index ? { ...row, lifestyle } : row,
                    ),
                  })
                }
              />
              {(variant.gallery || []).map((image, photoIndex) => (
                <div key={photoIndex}>
                  <AssetField
                    name={'Varyant görseli ' + (photoIndex + 1)}
                    value={image}
                    locale={locale}
                    media={media}
                    onUpload={addMedia}
                    onChange={(photo) =>
                      details({
                        variants: data.variants.map((row, i) =>
                          i === index
                            ? {
                                ...row,
                                gallery: row.gallery?.map((current, j) =>
                                  j === photoIndex ? photo : current,
                                ),
                              }
                            : row,
                        ),
                      })
                    }
                  />
                  <Button
                    variant="secondary"
                    onClick={() =>
                      details({
                        variants: data.variants.map((row, i) =>
                          i === index
                            ? {
                                ...row,
                                gallery: row.gallery?.filter(
                                  (_, j) => j !== photoIndex,
                                ),
                              }
                            : row,
                        ),
                      })
                    }
                  >
                    Görseli kaldır
                  </Button>
                </div>
              ))}
              <Button
                variant="secondary"
                disabled={(variant.gallery?.length || 0) >= 24}
                onClick={() =>
                  details({
                    variants: data.variants.map((row, i) =>
                      i === index
                        ? { ...row, gallery: [...(row.gallery || []), asset()] }
                        : row,
                    ),
                  })
                }
              >
                Görsel ekle
              </Button>
            </div>
            <RowActions
              index={index}
              total={data.variants.length}
              move={(to) =>
                details({ variants: reorder(data.variants, index, to) })
              }
              remove={() =>
                details({
                  variants: data.variants.filter((_, n) => n !== index),
                })
              }
            />
          </div>
        ))}
        <Button
          variant="secondary"
          disabled={data.variants.length >= 60}
          onClick={() =>
            details({
              variants: [
                ...data.variants,
                { id: 'secenek-' + (data.variants.length + 1), name: t() },
              ],
            })
          }
        >
          <Plus size={16} />
          Varyant ekle
        </Button>
      </Card>
      <Card className="studio-product-section" data-panel="price">
        <h2>Toptan satış</h2>
        <Toggle
          name="Adet kuralları ve toptan fiyatlandırma"
          value={Boolean(data.wholesale)}
          onChange={(enabled) =>
            details({
              wholesale: enabled
                ? { minimum: 1, increment: 1, tiers: [] }
                : undefined,
            })
          }
        />
        {data.wholesale && (
          <WholesaleFields
            value={data.wholesale}
            change={(wholesale) => details({ wholesale })}
          />
        )}
      </Card>
      <Card className="studio-product-section" data-panel="seo">
        <h2>Google ürün bilgileri</h2>
        <GoogleFields
          value={data.google}
          change={(google) => details({ google })}
        />
      </Card>
      <Card className="studio-product-section" data-panel="seo">
        <h2>Ürün SEO</h2>
        <MetaFields
          value={data.seo}
          locale={locale}
          onChange={(seo) => details({ seo })}
          media={media}
          onUpload={addMedia}
        />
      </Card>
      <div className="admin-actions">
        <Button disabled={action.busy} onClick={() => void save()}>
          <Save size={16} />
          Kaydet
        </Button>
        {initial && (
          <Button
            variant="danger"
            disabled={action.busy}
            onClick={() => {
              if (confirm('Ürünü kalıcı olarak silmek istiyor musunuz?'))
                void action.run(async () => {
                  await api('product-delete', { id: initial.id });
                  action.router.push('/admin/urunler');
                });
            }}
          >
            <Trash2 size={16} />
            Ürünü sil
          </Button>
        )}
      </div>
      <Feedback message={action.message} error={action.error} />
    </div>
  );
}
export function CategoryEditor({
  initial,
  cats,
  initialMedia,
}: {
  initial?: Category;
  cats: Category[];
  initialMedia: Media[];
}) {
  const [draft, setDraft] = useState<CategoryDraft>(initial || newCategory());
  const [media, setMedia] = useState(initialMedia);
  const [locale, setLocale] = useState<Locale>('tr');
  const action = useAction();
  const data = draft.data;
  const patch = (changes: Partial<CategoryDraft>) =>
    setDraft((value) => ({ ...value, ...changes }));
  const details = (changes: Partial<CategoryDraft['data']>) =>
    setDraft((value) => ({ ...value, data: { ...value.data, ...changes } }));
  const addMedia = (items: Media[]) =>
    setMedia((values) => [...items, ...values]);
  return (
    <div className="admin-stack">
      <div className="admin-actions">
        <LocaleTabs value={locale} onChange={setLocale} />
        <Button
          disabled={action.busy}
          onClick={() =>
            void action.run(async () => {
              const result = await api<{ id: string }>('category', draft);
              if (!initial)
                action.router.replace('/admin/kategoriler/' + result.id);
            })
          }
        >
          <Save size={16} />
          Kaydet
        </Button>
      </div>
      <Feedback message={action.message} error={action.error} />
      <Card>
        <h2>Kategori bilgileri</h2>
        <Translation
          name="Kategori adı"
          value={data.name}
          locale={locale}
          onChange={(name) =>
            setDraft((value) => ({
              ...value,
              slug:
                !initial &&
                locale === 'tr' &&
                (!value.slug || value.slug === cleanSlug(value.data.name.tr))
                  ? cleanSlug(name.tr)
                  : value.slug,
              data: { ...value.data, name },
            }))
          }
        />
        <div className="admin-two">
          <Field
            name="Adres kısa adı"
            value={draft.slug}
            onChange={(slug) => patch({ slug: cleanSlug(slug) })}
          />
          <SelectField
            name="Üst kategori"
            value={draft.parentId || ''}
            onChange={(parentId) => patch({ parentId: parentId || null })}
            options={[
              ['', 'Ana kategori'],
              ...cats
                .filter((cat) => cat.id !== draft.id)
                .map((cat) => [cat.id, cat.data.name.tr] as const),
            ]}
          />
          <Field
            name="Sıra"
            type="number"
            value={String(draft.position)}
            onChange={(value) => patch({ position: Number(value) })}
          />
        </div>
        <Translation
          name="Açıklama"
          locale={locale}
          value={data.description}
          onChange={(description) => details({ description })}
          area
        />
        <AssetField
          name="Kategori görseli"
          value={data.image}
          onChange={(image) => details({ image })}
          media={media}
          onUpload={addMedia}
          locale={locale}
        />
        <Toggle
          name="Yayında"
          value={draft.published}
          onChange={(published) => patch({ published })}
        />
        <AssetField
          name="Gezinme menüsü görseli"
          value={data.navImage || asset()}
          onChange={(navImage) => details({ navImage })}
          locale={locale}
          media={media}
          onUpload={addMedia}
        />
        <AssetField
          name="Ana sayfa kategori illüstrasyonu"
          value={data.shortcutImage || asset()}
          onChange={(shortcutImage) => details({ shortcutImage })}
          locale={locale}
          media={media}
          onUpload={addMedia}
        />
        <Toggle
          name="Hazırlık aşamasında"
          value={data.placeholder}
          onChange={(placeholder) => details({ placeholder })}
        />
      </Card>
      <Card>
        <h2>Kategori SEO</h2>
        <MetaFields
          value={data.seo}
          onChange={(seo) => details({ seo })}
          locale={locale}
          media={media}
          onUpload={addMedia}
        />
      </Card>
      {initial && (
        <Button
          disabled={action.busy}
          variant="danger"
          onClick={() => {
            if (confirm('Kategoriyi kalıcı olarak silmek istiyor musunuz?'))
              void action.run(async () => {
                await api('category-delete', { id: initial.id });
                action.router.push('/admin/kategoriler');
              });
          }}
        >
          <Trash2 size={16} />
          Kategoriyi sil
        </Button>
      )}
    </div>
  );
}

function WholesaleFields({
  value,
  change,
}: {
  value: NonNullable<Product['data']['wholesale']>;
  change: (value: NonNullable<Product['data']['wholesale']>) => void;
}) {
  return (
    <div className="admin-stack">
      <Field
        name="Asgari adet"
        type="number"
        value={String(value.minimum)}
        onChange={(minimum) => change({ ...value, minimum: Number(minimum) })}
      />
      <Field
        name="Adet artışı"
        type="number"
        value={String(value.increment)}
        onChange={(increment) =>
          change({ ...value, increment: Number(increment) })
        }
      />
      {value.tiers.map((row, index) => (
        <div className="admin-two" key={index}>
          <Field
            name="Başlangıç adedi"
            type="number"
            value={String(row.quantity)}
            onChange={(quantity) =>
              change({
                ...value,
                tiers: value.tiers.map((tier, i) =>
                  i === index ? { ...tier, quantity: Number(quantity) } : tier,
                ),
              })
            }
          />
          <SelectField
            name="Fiyat kuralı"
            value={row.kind}
            options={[
              ['fixed', 'Sabit birim fiyat'],
              ['percent', 'Yüzde indirim'],
            ]}
            onChange={(kind) =>
              change({
                ...value,
                tiers: value.tiers.map((tier, i) =>
                  i === index
                    ? { ...tier, kind: kind === 'fixed' ? 'fixed' : 'percent' }
                    : tier,
                ),
              })
            }
          />
          <Field
            name="Tutar"
            value={row.amount}
            onChange={(amount) =>
              change({
                ...value,
                tiers: value.tiers.map((tier, i) =>
                  i === index
                    ? { ...tier, amount: amount.replace(',', '.') }
                    : tier,
                ),
              })
            }
          />
          <Button
            variant="secondary"
            onClick={() =>
              change({
                ...value,
                tiers: value.tiers.filter((_, i) => i !== index),
              })
            }
          >
            Kademeyi kaldır
          </Button>
        </div>
      ))}
      <Button
        variant="secondary"
        onClick={() =>
          change({
            ...value,
            tiers: [
              ...value.tiers,
              {
                kind: 'fixed',
                quantity:
                  Math.max(
                    value.minimum,
                    ...value.tiers.map((row) => row.quantity),
                  ) + value.increment,
                amount: '',
              },
            ],
          })
        }
      >
        Kademe ekle
      </Button>
    </div>
  );
}

function GoogleFields({
  value,
  change,
}: {
  value?: Product['data']['google'];
  change: (value: NonNullable<Product['data']['google']>) => void;
}) {
  const draft =
    value ||
    ({
      include: false,
      condition: 'new',
      brand: '',
      material: '',
      category: '',
      gtin: '',
      mpn: '',
    } as const);
  return (
    <div className="admin-stack">
      <Toggle
        name="Google ürün veri kaynağına dahil et"
        value={draft.include}
        onChange={(include) => change({ ...draft, include })}
      />
      <SelectField
        name="Ürün durumu"
        value={draft.condition}
        options={[
          ['new', 'Yeni'],
          ['used', 'Kullanılmış'],
          ['refurbished', 'Yenilenmiş'],
        ]}
        onChange={(condition) =>
          change({ ...draft, condition: condition as typeof draft.condition })
        }
      />
      <div className="admin-two">
        {(
          [
            ['brand', 'Doğrulanmış marka'],
            ['material', 'Malzeme'],
            ['category', 'Google kategori kodu'],
            ['gtin', 'GTIN'],
            ['mpn', 'Üretici ürün kodu (MPN)'],
          ] as const
        ).map(([key, label]) => (
          <Field
            key={key}
            name={label}
            value={draft[key]}
            onChange={(value) => change({ ...draft, [key]: value })}
          />
        ))}
      </div>
    </div>
  );
}
