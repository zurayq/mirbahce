import { SearchDialog } from './search-dialog';
import { MobileNav } from './mobile-nav';
import { EditorialReveal } from './editorial-reveal';
import { ShopLook } from './shop-look';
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
import { Disclosure } from './disclosure';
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
const categoryOrder = ['bahce-mobilyalari', 'pergolalar', 'plastik-paletler', 'cop-konteynerleri', 'plastik-urunler'];
const shadeLabel = {
  tr: 'Tente & Pergola',
  en: 'Awnings & Pergolas',
  ar: 'مظلات وبرجولات',
  ru: 'Навесы и перголы',
};

function referenceCategories(categories: Category[]) {
  const main = categoryOrder.flatMap((slug) => categories.filter((cat) => cat.slug === slug));
  return [...main, ...categories.filter((cat) =>
    !categoryOrder.includes(cat.slug) &&
    (cat.slug !== 'cadirlar' || !main.some((entry) => entry.slug === 'pergolalar')),
  )];
}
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
export function Header({
  site,
  cats,
  locale,
}: {
  site: PublicSite;
  cats: Category[];
  locale: Locale;
}) {
  const base = '/' + locale;
  const roots = cats.filter((cat) => !cat.parentId);
  const desktopCategories = referenceCategories(roots).sort((a, b) => {
    if (a.slug === 'plastik-urunler' && b.slug === 'cop-konteynerleri') return -1;
    if (b.slug === 'plastik-urunler' && a.slug === 'cop-konteynerleri') return 1;
    return 0;
  });
  const about = site.pages.find(
    (page) => page.slug === 'hakkimizda' && page.published,
  );
  const links = (
    <>
      <Disclosure className="products-menu">
        <summary>
          {loc(site.nav.products, locale)} <ChevronDown size={13} />
        </summary>
        <div className="nav-dropdown collection-dropdown">
          <Link href={base + '/urunler'}>{loc(copy.all, locale)}</Link>
          {roots.map((cat) => (
            <Link key={cat.id} href={base + '/kategori/' + cat.slug}>
              {(cat.data.navImage?.src || cat.data.image.src) && (
                <span className="mega-picture">
                  <Picture
                    image={
                      cat.data.navImage?.src
                        ? cat.data.navImage
                        : cat.data.image
                    }
                    locale={locale}
                    decorative
                    sizes="148px"
                  />
                </span>
              )}
              {loc(cat.data.name, locale)}
            </Link>
          ))}
        </div>
      </Disclosure>
      {about && (
        <Link href={base + '/kurumsal/' + about.slug}>
          {loc(site.nav.about, locale)}
        </Link>
      )}
      <Link href={base + '/iletisim'}>{loc(site.nav.contact, locale)}</Link>
    </>
  );
  return (
    <header className="site-header">
      <div className="shell header-inner">
        <MobileNav
          label={loc(copy.menu, locale)}
          closeLabel={loc(copy.close, locale)}
        >
          {links}
          <Language locale={locale} languages={site.languages} />
        </MobileNav>
        <Logo site={site} locale={locale} />
        <nav className="desktop-nav category-nav" aria-label={loc(copy.menu, locale)}>
          {desktopCategories.map((cat) => {
            const related = cats.filter((child) => child.parentId === cat.id ||
              (cat.slug === 'pergolalar' && child.slug === 'cadirlar'));
            const label = cat.slug === 'pergolalar' && related.some(({ slug }) => slug === 'cadirlar')
              ? shadeLabel[locale]
              : loc(cat.data.name, locale);
            const href = base + '/kategori/' + cat.slug;
            return related.length ? (
              <Disclosure className="products-menu" key={cat.id}>
                <summary>{label} <ChevronDown size={12} /></summary>
                <div className="nav-dropdown category-dropdown">
                  {cat.data.image.src && <span className="mega-picture">
                    <Picture image={cat.data.navImage?.src ? cat.data.navImage : cat.data.image}
                      locale={locale} decorative sizes="240px" />
                  </span>}
                  <Link href={href}>{loc(cat.data.name, locale)}</Link>
                  {related.map((child) => (
                    <Link key={child.id} href={base + '/kategori/' + child.slug}>{loc(child.data.name, locale)}</Link>
                  ))}
                </div>
              </Disclosure>
            ) : <Link href={href} key={cat.id}>{label}</Link>;
          })}
        </nav>
        <div className="nav-tools">
          <SearchDialog locale={locale} />
          <Language locale={locale} languages={site.languages} />
          <BasketIcon locale={locale} label={loc(site.nav.quote, locale)} />
        </div>
      </div>
    </header>
  );
}
export function Footer({
  site,
  cats,
  locale,
}: {
  site: PublicSite;
  cats: Category[];
  locale: Locale;
}) {
  const base = '/' + locale;
  return (
    <footer className="site-footer">
      <div className="shell footer-body">
        <div>
          <Logo site={site} locale={locale} />
          {loc(site.footer.eyebrow, locale) && (
            <p className="eyebrow">{loc(site.footer.eyebrow, locale)}</p>
          )}
          <p>{loc(site.footer.description, locale)}</p>
          {site.footer.image.src && (
            <div className="footer-image">
              <Picture image={site.footer.image} locale={locale} />
            </div>
          )}
          {site.footer.href && loc(site.footer.button, locale) && (
            <Link
              className="text-link"
              href={localizeLink(site.footer.href, locale)}
            >
              {loc(site.footer.button, locale)}
            </Link>
          )}
        </div>
        <div>
          <h2>{loc(site.nav.products, locale)}</h2>
          <Link href={base + '/urunler'}>{loc(copy.all, locale)}</Link>
          {cats
            .filter((cat) => !cat.parentId)
            .map((cat) => (
              <Link key={cat.id} href={base + '/kategori/' + cat.slug}>
                {loc(cat.data.name, locale)}
              </Link>
            ))}
        </div>
        <div>
          <h2>{loc(copy.legal, locale)}</h2>
          {site.pages
            .filter((page) => page.published)
            .map((page) => (
              <Link key={page.slug} href={base + '/kurumsal/' + page.slug}>
                {loc(page.content.title, locale)}
              </Link>
            ))}
          <Link href={base + '/iletisim'}>{loc(site.nav.contact, locale)}</Link>
        </div>
        <div>
          <h2>{loc(site.nav.contact, locale)}</h2>
          <ContactLinks site={site} locale={locale} />
          {site.social
            .filter((item) => item.label && item.href)
            .map((item) => (
              <a
                href={item.href}
                key={item.label}
                rel="noreferrer"
                target="_blank"
              >
                {item.label}
              </a>
            ))}
        </div>
      </div>
      <div className="shell footer-bottom">
        <span>
          © {new Date().getFullYear()}{' '}
          {loc(site.footer.title, locale) || site.name}
        </span>
        <Language locale={locale} languages={site.languages} />
        <small>
          Developed by <strong>URAR Space</strong>
        </small>
      </div>
    </footer>
  );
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
              <h3>{cat.slug === 'pergolalar' && !cats.some(({ slug }) => slug === 'cadirlar') ? shadeLabel[locale] : loc(cat.data.name, locale)}</h3>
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
  const categorySelection = site.categoryIds.length
    ? site.categoryIds.flatMap((id) => data.cats.filter((cat) => cat.id === id))
    : referenceCategories(data.cats.filter((cat) => !cat.parentId));
  const cards = site.featuredIds.length
    ? site.featuredIds.flatMap((id) =>
        data.cards.filter((card) => card.id === id),
      )
    : data.cards.filter((card) => card.featured).slice(0, 4);
  const sections = site.order.map(({ key, visible }) => {
    if (!visible) return null;
    if (key === 'hero')
      return <Hero key={key} slides={site.slides} locale={locale} />;
    if (key === 'categories' && categorySelection.length)
      return (
        <section key={key} className="shell category-strip" id={key} aria-label={loc(site.categories.title, locale)}>
          <CategoryGrid cats={categorySelection} locale={locale} />
          <SectionImage value={site.categories} locale={locale} />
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
            {cards.length > 0 && <CardGrid cards={cards} locale={locale} cats={data.cats} />}
          </div>
        </section>
      );
    if (key === 'campaign' && data.active.length)
      return (
        <section key={key} className="shell content-section" id={key}>
          <SectionTitle value={site.campaign} locale={locale} />
          <div className="campaign-grid">
            {data.active.map((item) => (
              <article key={item.id} className="campaign-tile">
                <div>
                  <p className="eyebrow">
                    {item.kind === 'percent'
                      ? item.amount.replace(/\.00$/, '') + '%'
                      : Intl.NumberFormat(locale, {
                          style: 'currency',
                          currency: site.currency,
                        }).format(Number(item.amount))}{' '}
                    {loc(copy.discount, locale)}
                  </p>
                  <SectionTitle value={item.data.content} locale={locale} />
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
          className="shell content-section about-section"
          id={key}
        >
          <EditorialReveal className="about-image">
            <Picture image={site.about.image} locale={locale} />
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
