'use client';
import { useState } from 'react';
import Link from 'next/link';
import { Plus, Save } from 'lucide-react';
import {
  cleanSlug,
  locales,
  type Locale,
  type Media,
  type Site,
  type Section,
  type PublicSite,
} from '@/lib/model';
import { asset, section, seo, t } from '@/lib/defaults';
import { api, useAction } from './action';
import { useSiteAction } from './site-action';
import {
  AssetField,
  Feedback,
  Field,
  LocaleTabs,
  MetaFields,
  MultiPicker,
  reorder,
  RowActions,
  SectionFields,
  SelectField,
  Toggle,
  Translation,
  UploadButton,
} from './fields';
import { LivePreview } from './site-preview';
import { Button, Card } from './ui';

type Choice = readonly [string, string];
export const editorSections = [
  ['layout', 'Bölüm sırası'],
  ['hero', 'Ana görsel'],
  ['categories', 'Kategoriler'],
  ['featured', 'Öne çıkan ürünler'],
  ['shopLook', 'Sahnedeki ürünler'],
  ['campaign', 'Kampanya alanı'],
  ['about', 'Kurumsal tanıtım'],
  ['contact', 'İletişim'],
  ['navigation', 'Üst menü'],
  ['footer', 'Alt bilgi'],
  ['pages', 'Kurumsal ve yasal sayfalar'],
] as const;
type EditorTab = (typeof editorSections)[number][0];
const sectionNames = Object.fromEntries(editorSections);
const publicDraft = ({ notificationTo, ...value }: Site): PublicSite => {
  void notificationTo;
  return value;
};

export function SiteEditor({
  initial,
  initialMedia,
  savedDraft,
  productOptions,
  catOptions,
  translations = false,
}: {
  initial: Site;
  initialMedia: Media[];
  savedDraft?: Partial<Site>;
  productOptions: Choice[];
  catOptions: Choice[];
  translations?: boolean;
}) {
  const [draft, setDraft] = useState({ ...initial, ...savedDraft });
  const [media, setMedia] = useState(initialMedia);
  const [locale, setLocale] = useState<Locale>(translations ? 'en' : 'tr');
  const [tab, setTab] = useState<EditorTab>(translations ? 'hero' : 'layout');
  const [page, setPage] = useState(0);
  const action = useSiteAction(initial, 'editor');
  const set = <K extends keyof Site>(key: K, value: Site[K]) =>
    setDraft((current) => ({ ...current, [key]: value }));
  const upload = (items: Media[]) =>
    setMedia((current) => [...items, ...current]);
  const updatePage = (changes: Partial<Site['pages'][number]>) =>
    set(
      'pages',
      draft.pages.map((item, index) =>
        page === index ? { ...item, ...changes } : item,
      ),
    );
  const target = draft.pages[page];
  const gallery = target?.gallery || [];
  const sectionTab =
    tab === 'categories' ||
    tab === 'featured' ||
    tab === 'campaign' ||
    tab === 'about' ||
    tab === 'contact' ||
    tab === 'footer'
      ? tab
      : null;
  return (
    <>
      <div className="admin-actions studio-editor-actions">
        <LocaleTabs value={locale} onChange={setLocale} />
        <Button
          variant="secondary"
          disabled={action.busy}
          onClick={() => void action.save(draft, true)}
        >
          Taslağı kaydet
        </Button>
        <Button asChild variant="secondary">
          <Link href="/admin/surumler">Yayın geçmişi</Link>
        </Button>
        <Button disabled={action.busy} onClick={() => void action.save(draft)}>
          <Save size={16} />
          Siteyi yayınla
        </Button>
      </div>
      <Feedback message={action.message} error={action.error} />
      <div className="editor-layout">
        <div className="admin-stack">
          <Card className="editor-options">
            <h2>Site bölümleri</h2>
            <div className="studio-editor-sections" aria-label="Site bölümleri">
              {editorSections.map(([id, label]) => <button type="button" key={id} aria-pressed={tab === id} onClick={() => setTab(id)}>{label}</button>)}
            </div>
          </Card>
          <Card>
            <h2>{sectionNames[tab]}</h2>
            {tab === 'shopLook' && (
              <ShopLookEditor
                value={draft.shopLook}
                change={(value) => set('shopLook', value)}
                locale={locale}
                media={media}
                upload={upload}
                products={productOptions}
              />
            )}

            {tab === 'layout' &&
              draft.order.map((item, index) => (
                <div key={item.key} className="ordered-row">
                  <Toggle
                    name={sectionNames[item.key]}
                    value={item.visible}
                    onChange={(visible) =>
                      set(
                        'order',
                        draft.order.map((row, n) =>
                          n === index ? { ...row, visible } : row,
                        ),
                      )
                    }
                  />
                  <RowActions
                    index={index}
                    total={draft.order.length}
                    move={(to) => set('order', reorder(draft.order, index, to))}
                  />
                </div>
              ))}
            {tab === 'navigation' && (
              <>
                <AssetField
                  name="Marka logosu"
                  value={draft.logo}
                  onChange={(value) => set('logo', value)}
                  media={media}
                  onUpload={upload}
                  locale={locale}
                />
                {(
                  [
                    ['products', 'Ürün menüsü'],
                    ['about', 'Kurumsal menü'],
                    ['contact', 'İletişim menüsü'],
                    ['quote', 'Teklif listesi'],
                  ] as const
                ).map(([key, label]) => (
                  <Translation
                    key={key}
                    name={label}
                    locale={locale}
                    value={draft.nav[key]}
                    onChange={(value) =>
                      set('nav', { ...draft.nav, [key]: value })
                    }
                  />
                ))}
              </>
            )}
            {tab === 'hero' && (
              <>
                {draft.slides.map((value, index) => (
                  <details
                    className="admin-details"
                    key={index}
                    open={index === 0}
                  >
                    <summary>
                      {value.title[locale] ||
                        value.title.tr ||
                        'Ana görsel ' + (index + 1)}
                    </summary>
                    <SectionFields
                      value={value}
                      onChange={(next) =>
                        set(
                          'slides',
                          draft.slides.map((row, n) =>
                            n === index ? next : row,
                          ),
                        )
                      }
                      locale={locale}
                      media={media}
                      onUpload={upload}
                    />
                    <RowActions
                      index={index}
                      total={draft.slides.length}
                      move={(to) =>
                        set('slides', reorder(draft.slides, index, to))
                      }
                      remove={
                        draft.slides.length > 1
                          ? () =>
                              set(
                                'slides',
                                draft.slides.filter((_, n) => n !== index),
                              )
                          : undefined
                      }
                    />
                  </details>
                ))}
                <Button
                  variant="secondary"
                  disabled={draft.slides.length >= 10}
                  onClick={() =>
                    set('slides', [...draft.slides, section(t('Yeni slayt'))])
                  }
                >
                  <Plus size={16} />
                  Slayt ekle
                </Button>
              </>
            )}
            {sectionTab && (
              <SectionFields
                value={draft[sectionTab]}
                onChange={(value: Section) => set(sectionTab, value)}
                locale={locale}
                media={media}
                onUpload={upload}
                withImage={
                  sectionTab === 'about' ||
                  sectionTab === 'campaign' ||
                  sectionTab === 'contact' ||
                  sectionTab === 'categories' ||
                  sectionTab === 'featured' ||
                  sectionTab === 'footer'
                }
              />
            )}
            {tab === 'featured' && (<>
              <MultiPicker
                name="Ana sayfa ürünleri"
                value={draft.featuredIds}
                options={productOptions}
                onChange={(value) => set('featuredIds', value.slice(0, 24))}
              />
              {draft.featuredIds.map((id, index) => (
                <div className="ordered-row" key={id}>
                  <span>{productOptions.find(([key]) => key === id)?.[1] ?? id}</span>
                  <RowActions index={index} total={draft.featuredIds.length}
                    move={to => set('featuredIds', reorder(draft.featuredIds, index, to))}
                    remove={() => set('featuredIds', draft.featuredIds.filter(key => key !== id))} />
                </div>
              ))}
            </>)}
            {tab === 'categories' && (<>
              <MultiPicker
                name="Ana sayfa kategorileri"
                value={draft.categoryIds}
                options={catOptions}
                onChange={(value) => set('categoryIds', value.slice(0, 30))}
              />
              <MultiPicker
                name="Kategori kısayolları (boşsa tüm dolu kategoriler)"
                value={draft.shortcutCategoryIds ?? []}
                options={catOptions}
                onChange={(value) => set('shortcutCategoryIds', value.slice(0, 30))}
              />
            </>)}
            {tab === 'contact' && (
              <ContactFields draft={draft} set={set} locale={locale} />
            )}
            {tab === 'footer' && (
              <>
                <h3>Sosyal medya</h3>
                {draft.social.map((item, index) => (
                  <div className="ordered-row" key={index}>
                    <div className="admin-two">
                      <Field
                        name="Bağlantı etiketi"
                        value={item.label}
                        onChange={(label) =>
                          set(
                            'social',
                            draft.social.map((row, n) =>
                              n === index ? { ...row, label } : row,
                            ),
                          )
                        }
                      />
                      <Field
                        name="Bağlantı adresi"
                        value={item.href}
                        onChange={(href) =>
                          set(
                            'social',
                            draft.social.map((row, n) =>
                              n === index ? { ...row, href } : row,
                            ),
                          )
                        }
                      />
                    </div>
                    <RowActions
                      index={index}
                      total={draft.social.length}
                      move={(to) =>
                        set('social', reorder(draft.social, index, to))
                      }
                      remove={() =>
                        set(
                          'social',
                          draft.social.filter((_, n) => n !== index),
                        )
                      }
                    />
                  </div>
                ))}
                <Button
                  variant="secondary"
                  disabled={draft.social.length >= 10}
                  onClick={() =>
                    set('social', [...draft.social, { label: '', href: '' }])
                  }
                >
                  <Plus size={16} />
                  Bağlantı ekle
                </Button>
              </>
            )}
            {tab === 'pages' && (
              <>
                {draft.pages.length > 0 && (
                  <SelectField
                    name="Sayfa"
                    value={String(page)}
                    onChange={(value) => setPage(Number(value))}
                    options={draft.pages.map((row, n) => [
                      String(n),
                      row.content.title[locale] ||
                        row.content.title.tr ||
                        row.slug,
                    ])}
                  />
                )}
                {target && (
                  <>
                    <Field
                      name="Adres kısa adı"
                      value={target.slug}
                      onChange={(slug) => updatePage({ slug: cleanSlug(slug) })}
                    />
                    <Toggle
                      name="Yayında"
                      value={target.published}
                      onChange={(published) => updatePage({ published })}
                    />
                    {['kvkk', 'teslimat-iade', 'satis-kosullari', 'on-bilgilendirme'].includes(target.slug) &&
                      (!target.published || !target.content.description.tr?.trim() || /^taslak(?:\s|[·:.-]|$)/iu.test(target.content.description.tr.trim())) && (
                        <p className="admin-field-note">Onaylı metin hazır olduğunda ekleyip yayınlayın.</p>
                      )}
                    <SectionFields
                      value={target.content}
                      onChange={(content) => updatePage({ content })}
                      locale={locale}
                      media={media}
                      onUpload={upload}
                    />
                    <details className="admin-details">
                      <summary>Sayfa galerisi</summary>
                      {gallery.map((photo, index) => (
                        <div className="ordered-row" key={index}>
                          <AssetField
                            name={'Görsel ' + (index + 1)}
                            value={photo}
                            locale={locale}
                            onChange={(value) =>
                              updatePage({
                                gallery: gallery.map((row, n) =>
                                  n === index ? value : row,
                                ),
                              })
                            }
                            media={media}
                            onUpload={upload}
                          />
                          <RowActions
                            index={index}
                            total={gallery.length}
                            move={(to) =>
                              updatePage({
                                gallery: reorder(gallery, index, to),
                              })
                            }
                            remove={() =>
                              updatePage({
                                gallery: gallery.filter((_, n) => n !== index),
                              })
                            }
                          />
                        </div>
                      ))}
                      {gallery.length < 12 && (
                        <div className="admin-actions">
                          <Button
                            variant="secondary"
                            size="small"
                            onClick={() =>
                              updatePage({ gallery: [...gallery, asset()] })
                            }
                          >
                            <Plus size={16} />
                            Görsel alanı
                          </Button>
                          <UploadButton
                            multiple
                            onAdd={(items) => {
                              upload(items);
                              updatePage({
                                gallery: [
                                  ...gallery,
                                  ...items.map((item) =>
                                    asset('/media/' + item.id, item.alt),
                                  ),
                                ].slice(0, 12),
                              });
                            }}
                          />
                        </div>
                      )}
                    </details>
                    <details className="admin-details">
                      <summary>Sayfa SEO ayarları</summary>
                      <MetaFields
                        value={target.seo}
                        onChange={(seo) => updatePage({ seo })}
                        locale={locale}
                        media={media}
                        onUpload={upload}
                      />
                    </details>
                    <RowActions
                      index={page}
                      total={draft.pages.length}
                      move={(to) => {
                        set('pages', reorder(draft.pages, page, to));
                        setPage(to);
                      }}
                      remove={() => {
                        if (
                          confirm(
                            'Sayfayı taslaktan kaldırmak istiyor musunuz?',
                          )
                        ) {
                          set(
                            'pages',
                            draft.pages.filter((_, index) => index !== page),
                          );
                          setPage(0);
                        }
                      }}
                    />
                  </>
                )}
                <Button
                  variant="secondary"
                  disabled={draft.pages.length >= 20}
                  onClick={() => {
                    setPage(draft.pages.length);
                    set('pages', [
                      ...draft.pages,
                      {
                        slug: 'yeni-sayfa-' + Date.now().toString(36),
                        content: section(t('Yeni sayfa')),
                        seo: seo(),
                        published: false,
                      },
                    ]);
                  }}
                >
                  <Plus size={16} />
                  Sayfa ekle
                </Button>
              </>
            )}
          </Card>
          {translations && (
            <Card>
              <h2>Katalog çevirileri</h2>
              <div className="admin-actions">
                <Button asChild variant="secondary">
                  <Link href="/admin/urunler">Ürün çevirileri</Link>
                </Button>
                <Button asChild variant="secondary">
                  <Link href="/admin/kategoriler">Kategori çevirileri</Link>
                </Button>
              </div>
            </Card>
          )}
        </div>
        <LivePreview
          site={publicDraft(draft)}
          locale={locale}
          pageIndex={tab === 'pages' ? page : null}
          onSelectSection={key => {
            if (editorSections.some(([id]) => id === key)) setTab(key as EditorTab);
          }}
        />
      </div>
    </>
  );
}
export function ContactFields({
  draft,
  set,
  locale,
}: {
  draft: Site;
  set: <K extends keyof Site>(key: K, value: Site[K]) => void;
  locale?: Locale;
}) {
  return (
    <div className="admin-fields">
      <Field
        name="Telefon"
        value={draft.phone}
        onChange={(value) => set('phone', value)}
      />
      <Field
        name="WhatsApp numarası"
        value={draft.whatsapp}
        onChange={(value) => set('whatsapp', value.replace(/[^\d]/g, ''))}
        placeholder="905…"
      />
      <Toggle
        name="Yüzen WhatsApp düğmesini göster"
        value={draft.floatingWhatsappEnabled !== false}
        onChange={(value) => set('floatingWhatsappEnabled', value)}
      />
      <Field
        name="Genel e-posta"
        type="email"
        value={draft.email}
        onChange={(value) => set('email', value)}
      />
      <Translation
        name="Adres"
        value={draft.address}
        onChange={(value) => set('address', value)}
        locale={locale}
      />
      <Field
        name="Doğrulanmış harita koordinatları (enlem, boylam)"
        value={draft.mapCoordinates ?? ''}
        onChange={(value) => set('mapCoordinates', value)}
      />
    </div>
  );
}
export function SettingsEditor({
  initial,
  initialMedia,
  email,
}: {
  initial: Site;
  initialMedia: Media[];
  email: string;
}) {
  const [draft, setDraft] = useState(initial);
  const [media, setMedia] = useState(initialMedia);
  const [account, setAccount] = useState({ email, current: '', password: '' });
  const action = useSiteAction(initial, 'settings');
  const accountAction = useAction();
  const set = <K extends keyof Site>(key: K, value: Site[K]) =>
    setDraft((current) => ({ ...current, [key]: value }));
  return (
    <div className="admin-stack">
      <Card><h2>Satış ve teslimat</h2><p>Mağazadan teslim, kapıda ödeme ve sipariş e-postaları.</p>
        <Button asChild variant="secondary"><Link href="/admin/satis">Satış ayarlarını aç</Link></Button></Card>
      <Card>
        <h2>Marka ve iletişim</h2>
        <Field
          name="Şirket adı"
          value={draft.name}
          onChange={(value) => set('name', value)}
        />
        <AssetField
          name="Logo"
          value={draft.logo}
          onChange={(value) => set('logo', value)}
          media={media}
          onUpload={(items) => setMedia((values) => [...items, ...values])}
        />
        <ContactFields draft={draft} set={set} />
      </Card>
      <Card>
        <h2>Katalog ve dil</h2>
        <SelectField
          name="Para birimi"
          value={draft.currency}
          onChange={(value) => set('currency', value as Site['currency'])}
          options={[
            ['TRY', 'TRY · Türk lirası'],
            ['EUR', 'EUR · Euro'],
            ['USD', 'USD · ABD doları'],
            ['GBP', 'GBP · Sterlin'],
          ]}
        />
        <Toggle
          name="Katalog fiyatlarını göster"
          value={draft.showPrices}
          onChange={(value) => set('showPrices', value)}
        />
        {locales.map((lang) => (
          <label className="admin-check" key={lang}>
            <input
              type="checkbox"
              checked={draft.languages.includes(lang)}
              disabled={lang === 'tr'}
              onChange={(event) =>
                set(
                  'languages',
                  event.target.checked
                    ? [...draft.languages, lang]
                    : draft.languages.filter((value) => value !== lang),
                )
              }
            />
            {lang === 'tr'
              ? 'Türkçe'
              : lang === 'en'
                ? 'İngilizce'
                : lang === 'ar'
                  ? 'Arapça'
                  : 'Rusça'}
          </label>
        ))}
      </Card>
      <Card>
        <h2>Bildirim</h2>
        <Field
          name="Talep bildirim alıcısı"
          type="email"
          value={draft.notificationTo}
          onChange={(value) => set('notificationTo', value)}
        />
        <p className="admin-hint">
          SMTP bağlantısı ve parolası sunucu ortamı üzerinden yönetilir.
        </p>
      </Card>
      <Feedback message={action.message} error={action.error} />
      <Button disabled={action.busy} onClick={() => void action.save(draft)}>
        <Save size={16} />
        Ayarları kaydet
      </Button>
      <Card>
        <h2>Yönetici hesabı</h2>
        <Field
          name="Hesap e-postası"
          type="email"
          value={account.email}
          onChange={(email) => setAccount({ ...account, email })}
        />
        <Field
          name="Geçerli parola"
          type="password"
          value={account.current}
          onChange={(current) => setAccount({ ...account, current })}
        />
        <Field
          name="Yeni parola (en az 14 karakter)"
          type="password"
          value={account.password}
          onChange={(password) => setAccount({ ...account, password })}
        />
        <Feedback message={accountAction.message} error={accountAction.error} />
        <Button
          disabled={accountAction.busy}
          onClick={() =>
            void accountAction.run(
              async () => {
                await api('account', account);
                accountAction.router.replace('/admin/giris');
              },
              'Hesap güncellendi.',
              false,
            )
          }
        >
          Hesabı güncelle
        </Button>
      </Card>
    </div>
  );
}

function ShopLookEditor({
  value,
  change,
  locale,
  media,
  upload,
  products,
}: {
  value: Site['shopLook'];
  change: (value: Site['shopLook']) => void;
  locale: Locale;
  media: Media[];
  upload: (value: Media[]) => void;
  products: Choice[];
}) {
  const scene = value || {
    published: false,
    title: t(
      'Sahnedeki ürünler',
      'Shop the look',
      'تسوق الإطلالة',
      'Товары на фото',
    ),
    image: asset(),
    hotspots: [],
  };
  return (
    <div className="admin-stack">
      <Translation
        name="Bölüm başlığı"
        locale={locale}
        value={scene.title}
        onChange={(title) => change({ ...scene, title })}
      />
      <AssetField
        name="Sahne görseli"
        value={scene.image}
        locale={locale}
        media={media}
        onUpload={upload}
        onChange={(image) => change({ ...scene, image })}
      />
      <Toggle
        name="Sahneyi göster"
        value={scene.published}
        onChange={(published) => change({ ...scene, published })}
      />
      {scene.hotspots.map((spot, index) => (
        <div className="admin-two" key={index}>
          <SelectField
            name="Ürün"
            options={products}
            value={spot.product}
            onChange={(product) =>
              change({
                ...scene,
                hotspots: scene.hotspots.map((row, i) =>
                  i === index ? { ...row, product } : row,
                ),
              })
            }
          />
          <Field
            name="Soldan konum (%)"
            type="number"
            value={String(spot.x)}
            onChange={(x) =>
              change({
                ...scene,
                hotspots: scene.hotspots.map((row, i) =>
                  i === index ? { ...row, x: Number(x) } : row,
                ),
              })
            }
          />
          <Field
            name="Üstten konum (%)"
            type="number"
            value={String(spot.y)}
            onChange={(y) =>
              change({
                ...scene,
                hotspots: scene.hotspots.map((row, i) =>
                  i === index ? { ...row, y: Number(y) } : row,
                ),
              })
            }
          />
          <Button
            variant="secondary"
            onClick={() =>
              change({
                ...scene,
                hotspots: scene.hotspots.filter((_, i) => i !== index),
              })
            }
          >
            Noktayı kaldır
          </Button>
        </div>
      ))}
      <Button
        variant="secondary"
        disabled={!products.length || scene.hotspots.length >= 12}
        onClick={() =>
          change({
            ...scene,
            hotspots: [
              ...scene.hotspots,
              { product: products[0][0], x: 50, y: 50 },
            ],
          })
        }
      >
        Ürün noktası ekle
      </Button>
    </div>
  );
}
