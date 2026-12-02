import { SearchDialog } from './search-dialog';
import { MobileNav } from './mobile-nav';
import { EditorialReveal } from './editorial-reveal';
import { ShopLook } from './shop-look';
import { CampaignCountdown } from './campaign-countdown';
import Link from 'next/link';
import {
  ArrowRight,
  ChevronDown,
  MapPin,
  Mail,
  MessageCircle,
  Phone,
} from 'lucide-react';
import { copy } from '@/lib/copy';
import {
  loc,
  readMapCoordinates,
  type Campaign,
  type Category,
  type Locale,
  type Product,
  type PublicSite,
  type Section,
  type Translated,
} from '@/lib/model';
import { localizeLink, whatsApp } from '@/lib/paths';
import { BasketIcon } from './basket';
import { CardMedia, type CardColour } from './card-media';
import { Language } from './language';
import { Hero } from './hero';
import { FeaturedCarousel, MegaNavigation } from './home-navigation';
import { categoryCards, featuredCards, homeLabels, populatedCategories, primaryCategories, shortcutIllustration, type NavigationCard } from '@/lib/home-catalogue';
import { Picture } from './pictures';

export type Card = Pick<Product, 'id' | 'slug' | 'categoryId' | 'featured'> & {
  name: Translated;
  gallery: Product['data']['gallery'];
  lifestyle?: Product['data']['lifestyle'];
  colours: CardColour[];
  placeholder: boolean;
  variants: boolean;
  original: string;
  price: string;
  url: string;
};
export type HomeData = { cats: Category[]; cards: Card[]; active: Campaign[] };
const direction = 'directional';
const legacyCategoryImages = new Set([
  '/assets/categories/olive-chair.webp',
  '/assets/categories/pergola-terrace.webp',
  '/assets/categories/blue-pallet.webp',
  '/assets/categories/green-lid-bin.webp',
  '/assets/categories/beige-crate.webp',
  '/assets/categories/tents.webp',
]);
export function ContactLinks({
  site,
  locale,
  buttons = false,
}: {
  site: PublicSite;
  locale: Locale;
  buttons?: boolean;
}) {
  return (
    <div className={buttons ? 'contacts contacts-buttons' : 'contacts'}>
      {site.phone && (
        <a href={'tel:' + site.phone.replace(/[^+\d]/g, '')}>
          <Phone size={18} />
          <bdi>{site.phone}</bdi>
        </a>
      )}
      {site.whatsapp && (
        <a
          href={whatsApp(site.whatsapp, loc(copy.waGeneral, locale))}
          target="_blank"
          rel="noopener noreferrer"
        >
          <MessageCircle size={18} />
          WhatsApp
        </a>
      )}
      {site.email && (
        <a href={'mailto:' + site.email}>
          <Mail size={18} />
          <bdi>{site.email}</bdi>
        </a>
      )}
      {loc(site.address, locale) && (
        <span>
          <MapPin size={18} />
          {loc(site.address, locale)}
        </span>
      )}
    </div>
  );
}
function Logo({ site, locale }: { site: PublicSite; locale: Locale }) {
  return (
    <Link className="brand" href={'/' + locale} aria-label={site.name}>
      {site.logo.src && site.logo.src !== '/seed/logo.webp' ? (
        <span className="brand-image">
          <Picture image={site.logo} locale={locale} sizes="164px" decorative />
        </span>
      ) : (
        <span className="brand-wordmark">{site.name}</span>
      )}
    </Link>
  );
}
export function Header({ site, cats, cards, locale, ordering }: {
  site: PublicSite; cats: Category[]; cards: NavigationCard[]; locale: Locale; ordering?: boolean;
}) {
  const base = '/' + locale;
  const populated = populatedCategories(cats, cards);
  const menus = primaryCategories(populated).map(cat => {
    const products = categoryCards(cat, populated, cards).filter(card => card.lifestyle?.src || card.gallery[0]?.src);
    const photographs = [cat.data.navImage?.src && !cat.data.navImage.src.startsWith('/seed/') ? {
      href: base + '/kategori/' + cat.slug, image: cat.data.navImage, label: loc(cat.data.name, locale),
    } : undefined, ...products.map(card => ({
      href: base + '/urun/' + card.slug, label: loc(card.name, locale),
      image: card.lifestyle?.src ? card.lifestyle : card.gallery[0],
    }))].filter(photo => photo !== undefined).slice(0, 2);
    const descendants = populated.filter(child => {
      let current = child;
      for (let i = 0; current.parentId && i < populated.length; i++) {
        if (current.parentId === cat.id) return true;
        const parent = populated.find(item => item.id === current.parentId);
        if (!parent) break;
        current = parent;
      }
      return false;
    });
    return { label: loc(cat.data.name, locale), href: base + '/kategori/' + cat.slug,
      links: descendants.map(child => ({ label: loc(child.data.name, locale), href: base + '/kategori/' + child.slug })),
      pictures: photographs };
  });
  const about = site.pages.find(page => page.slug === 'hakkimizda' && page.published);
  const desktopMenus = menus.length <= 5 ? menus : [
    ...menus.slice(0, 4),
    {
      label: loc(site.nav.products, locale),
      href: base + '/urunler',
      links: menus.slice(4).flatMap(menu => [{ label: menu.label, href: menu.href }, ...menu.links]),
      pictures: menus.slice(4).flatMap(menu => menu.pictures).slice(0, 2),
    },
  ];
  return (
    <header className="site-header mb-header">
      <div className="shell header-inner">
        <MobileNav label={loc(copy.menu, locale)} closeLabel={loc(copy.close, locale)}>
          <Link href={base + '/urunler'}>{loc(copy.all, locale)}</Link>
          {menus.map(menu => menu.links.length ? (
            <details className="mb-mobile-group" key={menu.href}>
              <summary>{menu.label}<ChevronDown size={16} /></summary>
              <Link href={menu.href}>{homeLabels[locale].viewCategory}</Link>
              {menu.links.map(link => <Link key={link.href} href={link.href}>{link.label}</Link>)}
            </details>
          ) : <Link key={menu.href} href={menu.href}>{menu.label}</Link>)}
          {about && <Link href={base + '/kurumsal/' + about.slug}>{loc(site.nav.about, locale)}</Link>}
          <Link href={base + '/iletisim'}>{loc(site.nav.contact, locale)}</Link>
          <Language locale={locale} languages={site.languages} />
        </MobileNav>
        <Logo site={site} locale={locale} />
        <MegaNavigation menus={desktopMenus} locale={locale} label={loc(copy.menu, locale)} />
        <div className="nav-tools">
          <SearchDialog locale={locale} />
          <Language locale={locale} languages={site.languages} />
          <BasketIcon locale={locale} label={loc(site.nav.quote, locale)} ordering={ordering} />
        </div>
      </div>
    </header>
  );
}

function FooterGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return <div className="mb-footer-group">
    <div className="mb-footer-expanded"><h2>{title}</h2>{children}</div>
    <details className="mb-footer-disclosure">
      <summary>{title}<ChevronDown size={15} /></summary>
      {children}
    </details>
  </div>;
}

export function Footer({ site, cats, locale }: { site: PublicSite; cats: Category[]; locale: Locale }) {
  const base = '/' + locale;
  const location = readMapCoordinates(site.mapCoordinates);
  const credit = { tr: 'Geliştiren', en: 'Developed by', ar: 'تطوير', ru: 'Разработка' };
  return (
    <footer className="site-footer mb-footer">
      <div className="shell footer-body">
        <div className="mb-footer-brand">
          <Logo site={site} locale={locale} />
          <p>{loc(site.footer.description, locale)}</p>
          <Link className="text-link" href={site.footer.href && loc(site.footer.button, locale) ? localizeLink(site.footer.href, locale) : base + '/iletisim'}>
            {site.footer.href && loc(site.footer.button, locale) ? loc(site.footer.button, locale) : loc(site.nav.contact, locale)}
            <ArrowRight size={14} className={direction} />
          </Link>
          {site.social.filter(item => item.label && item.href.startsWith('https://')).map(item => (
            <a href={item.href} key={item.href} rel="noopener noreferrer" target="_blank">{item.label}</a>
          ))}
        </div>
        <FooterGroup title={loc(site.nav.products, locale)}>
          <Link href={base + '/urunler'}>{loc(copy.all, locale)}</Link>
          {primaryCategories(cats).map(cat => <Link key={cat.id} href={base + '/kategori/' + cat.slug}>{loc(cat.data.name, locale)}</Link>)}
        </FooterGroup>
        <FooterGroup title={loc(copy.legal, locale)}>
          {site.pages.filter(page => page.published).map(page => <Link key={page.slug} href={base + '/kurumsal/' + page.slug}>{loc(page.content.title, locale)}</Link>)}
          <Link href={base + '/iletisim'}>{loc(site.nav.contact, locale)}</Link>
        </FooterGroup>
        <div className="mb-footer-contact">
          <h2>{loc(site.nav.contact, locale)}</h2>
          <ContactLinks site={site} locale={locale} />
          {location && <FooterMap locale={locale} {...location} />}
        </div>
      </div>
      <div className="shell footer-bottom">
        <span>© {new Date().getFullYear()} {loc(site.footer.title, locale) || site.name}</span>
        <Language locale={locale} languages={site.languages} />
        <small>{credit[locale]} <a href="https://urar.space">URAR Space</a></small>
      </div>
    </footer>
  );
}
function FooterMap({ locale, lat, lng }: { locale: Locale; lat: number; lng: number }) {
  const labels = homeLabels[locale];
  const box = [Math.max(-180, lng - .005), lat - .003, Math.min(180, lng + .005), lat + .003];
  return <div className="mb-footer-map">
    <iframe title={labels.map} loading="lazy" referrerPolicy="strict-origin-when-cross-origin"
      src={`https://www.openstreetmap.org/export/embed.html?bbox=${box.join(',')}&layer=mapnik&marker=${lat},${lng}`} />
    <a className="text-link" href={`https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`} target="_blank" rel="noopener noreferrer">
      {labels.directions}<ArrowRight size={14} className={direction} />
    </a>
  </div>;
}
export function CardGrid({
  cards,
  locale,
  cats,
}: {
  cards: Card[];
  locale: Locale;
  cats: Category[];
}) {
  return (
    <div className="product-grid">
      {cards.map((card) => {
        const category = cats.find((item) => item.id === card.categoryId);
        return (
          <CardMedia
            key={card.id}
            card={card}
            locale={locale}
            category={category ? loc(category.data.name, locale) : undefined}
          />
        );
      })}
    </div>
  );
}
export function SectionTitle({
  value,
  locale,
}: {
  value: Section;
  locale: Locale;
}) {
  return (
    <div className="section-title">
      <div>
        {loc(value.eyebrow, locale) && (
          <p className="eyebrow">{loc(value.eyebrow, locale)}</p>
        )}
        <h2>{loc(value.title, locale)}</h2>
        {loc(value.description, locale) && (
          <p>{loc(value.description, locale)}</p>
        )}
      </div>
      {loc(value.button, locale) && value.href && (
        <Link href={localizeLink(value.href, locale)} className="text-link">
          {loc(value.button, locale)}{' '}
          <ArrowRight size={16} className={direction} />
        </Link>
      )}
    </div>
  );
}
export function CategoryGrid({
  cats,
  locale,
}: {
  cats: Category[];
  locale: Locale;
}) {
  return (
    <div className="category-grid">
      {cats.map((cat) => (
        <Link
          key={cat.id}
          href={'/' + locale + '/kategori/' + cat.slug}
          className={
            'category-tile ' +
            (cat.data.image.src ? 'has-image' : 'category-placeholder')
          }
        >
          {cat.data.image.src && (
            <div className="category-image">
              <Picture
                image={cat.data.image}
                locale={locale}
                sizes="(max-width: 550px) 46vw, (max-width: 1100px) 32vw, 17vw"
                decorative
              />
            </div>
          )}
          <div className="category-caption">
            <div>
              <h3>{loc(cat.data.name, locale)}</h3>
              {cat.data.placeholder && (
                <small>{loc(copy.placeholder, locale)}</small>
              )}
            </div>
            <ArrowRight size={18} className={direction} />
          </div>
        </Link>
      ))}
    </div>
  );
}
function SectionImage({ value, locale }: { value: Section; locale: Locale }) {
  return value.image.src ? (
    <EditorialReveal className="section-extra-image">
      <Picture image={value.image} locale={locale} sizes="90vw" />
    </EditorialReveal>
  ) : null;
}
export function HomeSections({
  site,
  locale,
  data,
}: {
  site: PublicSite;
  locale: Locale;
  data: HomeData;
}) {
  const populated = populatedCategories(data.cats, data.cards);
  const configured = [...new Set(site.categoryIds)].flatMap(id => populated.filter(cat => cat.id === id));
  const fallback = primaryCategories(populated).filter(cat => !configured.includes(cat));
  const categorySelection = [...configured, ...fallback.slice(0, Math.max(0, 5 - configured.length))].map(cat => {
    const product = categoryCards(cat, populated, data.cards).find(card => card.gallery[0]?.src);
    const src = cat.data.image.src;
    const custom = src && !src.startsWith('/seed/') && !legacyCategoryImages.has(src);
    return { ...cat, data: { ...cat.data, placeholder: false,
      image: custom ? cat.data.image : product?.gallery[0] ?? cat.data.image,
    } };
  });
  const shortcuts = site.shortcutCategoryIds?.length
    ? [...new Set(site.shortcutCategoryIds)].flatMap(id => populated.filter(cat => cat.id === id))
    : [...primaryCategories(populated), ...populated.filter(cat => cat.parentId && populated.some(parent => parent.id === cat.parentId))];
  const cards = featuredCards(data.cards, site.featuredIds, populated);
  const promotions = data.active.filter(item => item.data.showBanner !== false);
  const aboutPhoto = site.about.image.src && site.about.image.src !== '/seed/about.webp' && !site.about.image.src.startsWith('https://mirbahce.com.tr/wp-content/')
    ? site.about.image
    : data.cards.find(card => card.slug === 'garda-3-1-1-sofa-set')?.lifestyle
      ?? cards.find(card => card.lifestyle?.src)?.lifestyle;
  const sections = site.order.map(({ key, visible }) => {
    if (!visible) return null;
    if (key === 'hero')
      return <Hero key={key} slides={site.slides} locale={locale} />;
    if (key === 'categories' && categorySelection.length)
      return (
        <section key={key} className="shell category-strip" id={key} aria-label={loc(site.categories.title, locale)}>
          <CategoryGrid cats={categorySelection} locale={locale} />
          {shortcuts.length > 0 && <nav className="mb-shortcuts" aria-label={homeLabels[locale].shortcuts}>
            <h2>{homeLabels[locale].shortcuts}</h2>
            <div className="mb-shortcut-grid">
              {shortcuts.map(cat => {
                const product = categoryCards(cat, populated, data.cards).find(card => card.gallery[0]?.src);
                const illustration = shortcutIllustration(cat) ?? product?.gallery[0];
                return <Link key={cat.id} href={`/${locale}/kategori/${cat.slug}`}>
                  {illustration && <span className="mb-shortcut-image"><Picture image={illustration} locale={locale} sizes="110px" decorative /></span>}
                  <span>{loc(cat.data.name, locale)}</span>
                </Link>;
              })}
            </div>
          </nav>}
        </section>
      );
    if (key === 'featured' && (cards.length || site.featured.image.src))
      return (
        <section key={key} className="featured-section" id={key}>
          <div className="shell featured-layout">
            <div className={site.featured.image.src ? 'featured-editorial' : undefined}>
              <SectionImage value={site.featured} locale={locale} />
              <SectionTitle value={site.featured} locale={locale} />
            </div>
            {cards.length > 0 && <FeaturedCarousel locale={locale} cards={cards.map(card => {
              const cat = populated.find(item => item.id === card.categoryId);
              return { card, category: cat ? loc(cat.data.name, locale) : undefined };
            })} />}
          </div>
        </section>
      );
    if (key === 'campaign' && promotions.length)
      return (
        <section key={key} className="shell content-section" id={key}>
          <SectionTitle value={site.campaign} locale={locale} />
          <div className="campaign-grid">
            {promotions.map((item) => (
              <article key={item.id} className="campaign-tile">
                <div>
                  <p className="eyebrow">
                    {item.kind === 'percent' && !item.data.specialPrice
                      ? item.amount.replace(/\.00$/, '') + '%'
                      : Intl.NumberFormat(locale, {
                          style: 'currency',
                          currency: site.currency,
                        }).format(Number(item.amount))}{' '}
                    {!item.data.specialPrice && loc(copy.discount, locale)}
                  </p>
                  <SectionTitle value={item.data.content} locale={locale} />
                  {item.data.showCountdown && <CampaignCountdown end={item.endsAt} locale={locale} />}
                </div>
                {(item.data.content.image.src || site.campaign.image.src) && (
                  <div className="campaign-image">
                    <Picture
                      image={
                        item.data.content.image.src
                          ? item.data.content.image
                          : site.campaign.image
                      }
                      locale={locale}
                    />
                  </div>
                )}
              </article>
            ))}
          </div>
        </section>
      );
    if (key === 'about')
      return (
        <section
          key={key}
          className="shell content-section about-section mb-about"
          id={key}
        >
          <EditorialReveal className="about-image">
            <Picture image={aboutPhoto} locale={locale} sizes="(max-width: 780px) 100vw, 55vw" />
          </EditorialReveal>
          <div className="about-copy">
            <SectionTitle value={site.about} locale={locale} />
          </div>
        </section>
      );
    if (key === 'contact')
      return (
        <section key={key} className="contact-band" id={key}>
          <div className="shell content-section">
            <SectionTitle value={site.contact} locale={locale} />
            <SectionImage value={site.contact} locale={locale} />
            <ContactLinks site={site} locale={locale} buttons />
          </div>
        </section>
      );
    return null;
  });
  const afterFeatured = site.order.findIndex((row) => row.key === 'featured');
  sections.splice(
    afterFeatured + 1,
    0,
    <ShopLook
      key="shop-look"
      scene={site.shopLook}
      cards={data.cards}
      locale={locale}
    />,
  );
  return sections;
}
