import Link from 'next/link';
import { documentCopy } from '@/lib/document-copy';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { copy } from '@/lib/copy';
import { loc, type Category, type Locale, type PublicSite } from '@/lib/model';
import {
  campaigns,
  catalogue,
  categoryTrail,
  descendants,
  publicPrice,
} from '@/lib/store';
import { toCard } from '@/lib/showroom';
import { Breadcrumbs } from '@/lib/seo';
import { CardGrid } from './showroom';
import { Picture } from './pictures';
import { rows } from '@/lib/db';
import { verifiedAvailability, type Inventory } from '@/lib/stock';
import { saleText } from '@/lib/checkout-copy';
import { normalizeSearch, publicSpecifications } from '@/lib/public-product';
import { catalogueSearch } from '@/lib/catalogue-search';
import { isLegacyPhotoPath, productCoverPhotos } from '@/lib/product-photos';

export type SearchParams = Record<string, string | string[] | undefined>;
export const first = (query: SearchParams, key: string) =>
  (Array.isArray(query[key]) ? query[key][0] : query[key]) || '';
const pageLength = 16;
export async function Catalogue({
  item,
  locale,
  settings,
  query,
}: {
  item?: Category;
  locale: Locale;
  settings: PublicSite;
  query: SearchParams;
}) {
  const [{ cats, items }, active, stock] = await Promise.all([
    catalogue(),
    campaigns(),
    rows<Inventory>('SELECT * FROM inventory'),
  ]);
  const base = '/' + locale;
  const path = base + (item ? '/kategori/' + item.slug : '/urunler');
  const scope = item ? descendants(cats, item.id) : undefined;
  const chosen = cats.find(
    (row) =>
      row.slug === first(query, 'category') && (!scope || scope.has(row.id)),
  );
  const categoryScope = chosen ? descendants(cats, chosen.id) : scope;
  const input = first(query, 'q').trim().slice(0, 90);
  const attr = first(query, 'attribute').slice(0, 200);
  const value = first(query, 'value').trim().slice(0, 200);
  const sorting = first(query, 'sort');
  const colour = first(query, 'colour').slice(0, 150);
  const availability = first(query, 'availability');
  const maxPrice = first(query, 'maxPrice').slice(0, 16);
  const list = items.filter((product) =>
    !categoryScope || (product.categoryId && categoryScope.has(product.categoryId)),
  );
  const configuredCover = item?.data.image;
  const categoryCover = !item ? undefined :
    configuredCover?.src && !isLegacyPhotoPath(configuredCover.src) ? configuredCover :
    items.filter(product => product.categoryId && scope?.has(product.categoryId) && !product.data.placeholder)
      .map(product => productCoverPhotos(product.data).studio).find(Boolean);
  const choices = [
    ...new Set(
      list.flatMap((product) =>
        product.data.variants
          .filter((option) => option.published !== false && option.hex)
          .map((option) => loc(option.name, locale)).filter(Boolean),
      ),
    ),
  ].sort((a, b) => a.localeCompare(b, locale));
  const specs = new Map(list.map(product => [product.id, publicSpecifications(product.data, locale)]));
  const attributes = [...new Set([...specs.values()].flatMap(rows =>
    rows.map(spec => loc(spec.label, locale)),
  ))].sort((a, b) => a.localeCompare(b, locale)).slice(0, 130);
  const ranked = input ? catalogueSearch(input, locale, list, cats).products : list;
  const variantFilter = Boolean(colour || availability || (settings.showPrices && maxPrice));
  const priceSort = settings.showPrices && (sorting === 'price-up' || sorting === 'price-down');
  const selected = new Map<string, { variant: string; price: number | null }>();
  const inventoryByOption = new Map(stock.map(row => [row.product_id + ':' + row.variant, row]));
  const filtered = ranked.filter((product) => {
    const data = product.data;
    if ((attr || value) && !specs.get(product.id)?.some(spec =>
      (!attr || loc(spec.label, locale) === attr) &&
      (!value || normalizeSearch(loc(spec.value, locale), locale).includes(normalizeSearch(value, locale))),
    )) return false;
    if (!variantFilter && !priceSort) return true;
    const variants = data.variants.filter(option => option.published !== false);
    const options = data.variants.length ? variants : [undefined];
    const matched = options.flatMap(option => {
      const inv = inventoryByOption.get(product.id + ':' + (option?.id || ''));
      const actual = verifiedAvailability(inv, data.availability, option?.availability);
      const price = publicPrice(product, settings, active, cats, { variant: option });
      if (
        (colour && (!option?.hex || loc(option.name, locale) !== colour)) ||
        (availability && availability !== actual) ||
        (settings.showPrices && maxPrice && (!price || !(Number(price.final) <= Number(maxPrice))))
      ) return [];
      return [{ variant: option?.hex ? option.id : '', price: price ? Number(price.final) : null }];
    });
    if (priceSort) matched.sort((a, b) => (a.price ?? Infinity) - (b.price ?? Infinity));
    if (matched[0]) selected.set(product.id, matched[0]);
    return !variantFilter || Boolean(matched.length);
  });
  if (sorting === 'latest')
    filtered.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  if (sorting === 'name')
    filtered.sort((a, b) =>
      loc(a.data.name, locale).localeCompare(loc(b.data.name, locale), locale),
    );
  if (priceSort) {
    filtered.sort((a, b) => {
      const av = selected.get(a.id)?.price;
      const bv = selected.get(b.id)?.price;
      if (av == null || bv == null) return av == null ? (bv == null ? 0 : 1) : -1;
      return sorting === 'price-up' ? av - bv : bv - av;
    });
  }
  const last = Math.max(1, Math.ceil(filtered.length / pageLength));
  const current = Math.min(
    last,
    Math.max(1, Number.parseInt(first(query, 'page'), 10) || 1),
  );
  const shown = filtered
    .slice((current - 1) * pageLength, current * pageLength)
    .map((product) => ({
      ...toCard(product, settings, active, cats, locale, stock),
      initialVariant: selected.get(product.id)?.variant,
    }));
  const trail = [
    { label: loc(copy.home, locale), path: base },
    { label: loc(copy.all, locale), path: base + '/urunler' },
    ...categoryTrail(cats, item).map((cat) => ({
      label: loc(cat.data.name, locale),
      path: base + '/kategori/' + cat.slug,
    })),
  ];
  const wasteCategory = item?.slug === 'plastik-urunler'
    ? cats.find(cat => cat.slug === 'cop-konteynerleri')
    : undefined;
  const wasteIds = wasteCategory && descendants(cats, wasteCategory.id);
  const showWaste = wasteIds && items.some(product =>
    !product.data.placeholder && product.categoryId && wasteIds.has(product.categoryId),
  );
  const options = item
    ? cats.filter((cat) => cat.parentId === item.id)
    : cats.filter((cat) => !cat.parentId);
  const pageHref = (index: number) =>
    path +
    '?' +
    new URLSearchParams(
      Object.entries({
        q: input,
        sort: sorting,
        attribute: attr,
        value,
        category: chosen?.slug || '',
        colour,
        availability,
        maxPrice,
        page: String(index),
      }).filter(([, v]) => Boolean(v)),
    );
  const filterCount = [chosen, attr, value, colour, availability, settings.showPrices && maxPrice, sorting].filter(Boolean).length;
  const hasFilters = Boolean(input || filterCount);
  const labels = {
    tr: ['Filtreler ve sıralama', 'Uygula', 'Ara'],
    en: ['Filters and sorting', 'Apply filters', 'Search'],
    ar: ['التصفية والترتيب', 'تطبيق الفلاتر', 'بحث'],
    ru: ['Фильтры и сортировка', 'Применить', 'Найти'],
  }[locale];
  return (
    <main className="shell catalogue-page">
      <Breadcrumbs trail={trail} />
      <div
        className={
          'catalogue-intro' + (categoryCover ? ' illustrated' : '')
        }
      >
        <div>
          <h1>{item ? loc(item.data.name, locale) : loc(copy.all, locale)}</h1>
          {item && <p>{loc(item.data.description, locale)}</p>}
          <div className="document-links">
            <Link href={base + '/katalog'}>{documentCopy[locale].catalogue}</Link>
            <Link href={base + '/karsilastir'}>{documentCopy[locale].compare}</Link>
            {showWaste && wasteCategory && <Link href={base + '/kategori/' + wasteCategory.slug}>
              {loc(wasteCategory.data.name, locale)}
            </Link>}
          </div>
        </div>
        {categoryCover && (
          <div className="catalogue-cover">
            <Picture
              image={categoryCover}
              locale={locale}
              sizes="(max-width: 680px) 100vw, 35vw"
            />
          </div>
        )}
      </div>
      {!!options.length && (
        <nav
          className="category-tabs"
          aria-label={loc(copy.categories, locale)}
        >
          <Link href={path} aria-current="page">
            {loc(copy.all, locale)}
          </Link>
          {options.map((option) => (
            <Link key={option.id} href={base + '/kategori/' + option.slug}>
              {loc(option.data.name, locale)}
            </Link>
          ))}
        </nav>
      )}
      <form action={path} className="filters catalogue-filters">
        <div className="catalogue-search-row">
          <input
            type="search"
            defaultValue={input}
            maxLength={90}
            name="q"
            aria-label={loc(copy.search, locale)}
            placeholder={loc(copy.searchPlaceholder, locale)}
          />
          <button className="button button-dark">{labels[2]}</button>
        </div>
        <details className="catalogue-filter-details" open={filterCount > 0}>
          <summary>{labels[0]}{filterCount > 0 && <span> ({filterCount})</span>}</summary>
          <div className="catalogue-filter-fields">
        {!item && (
          <select
            name="category"
            defaultValue={chosen?.slug || ''}
            aria-label={loc(copy.categories, locale)}
          >
            <option value="">{loc(copy.categories, locale)}</option>
            {cats.map((cat) => (
              <option key={cat.id} value={cat.slug}>
                {loc(cat.data.name, locale)}
              </option>
            ))}
          </select>
        )}
        {item && chosen && (
          <input type="hidden" name="category" value={chosen.slug} />
        )}
        {attributes.length > 0 && (
          <>
            <select
              name="attribute"
              defaultValue={attr}
              aria-label={loc(copy.attribute, locale)}
            >
              <option value="">{loc(copy.attribute, locale)}</option>
              {attributes.map((label) => (
                <option key={label}>{label}</option>
              ))}
            </select>
            <input
              name="value"
              defaultValue={value}
              maxLength={200}
              placeholder={loc(copy.attributeValue, locale)}
              aria-label={loc(copy.attributeValue, locale)}
            />
          </>
        )}
        <select
          name="sort"
          defaultValue={sorting}
          aria-label={loc(copy.sort, locale)}
        >
          <option value="">{loc(copy.defaultSort, locale)}</option>
          <option value="latest">{loc(copy.latest, locale)}</option>
          <option value="name">{loc(copy.name, locale)}</option>
          {settings.showPrices && (
            <>
              <option value="price-up">{loc(copy.priceUp, locale)}</option>
              <option value="price-down">{loc(copy.priceDown, locale)}</option>
            </>
          )}
        </select>
        {choices.length > 0 && (
          <select
            name="colour"
            aria-label={saleText(locale, 'colour')}
            defaultValue={colour}
          >
            <option value="">{saleText(locale, 'colour')}</option>
            {choices.map((item) => (
              <option key={item}>{item}</option>
            ))}
          </select>
        )}
        <select
          name="availability"
          aria-label={saleText(locale, 'availability')}
          defaultValue={availability}
        >
          <option value="">{saleText(locale, 'availability')}</option>
          {Object.entries(copy.stock).map(([key, label]) => (
            <option key={key} value={key}>
              {loc(label, locale)}
            </option>
          ))}
        </select>
        {settings.showPrices && (
          <input
            name="maxPrice"
            type="number"
            min={0}
            step="0.01"
            aria-label={saleText(locale, 'maxPrice')}
            placeholder={saleText(locale, 'maxPrice')}
            defaultValue={maxPrice}
          />
        )}
            <button className="button button-dark">{labels[1]}</button>
          </div>
        </details>
      </form>
      <div className="results-head">
        <span>
          {new Intl.NumberFormat(locale).format(filtered.length)}{' '}
          {loc(copy.result, locale)}
        </span>
        {hasFilters && (
          <Link className="text-link" href={path}>
            {loc(copy.clear, locale)}
          </Link>
        )}
      </div>
      {shown.length ? (
        <CardGrid cards={shown} cats={cats} locale={locale} />
      ) : (
        <div className="empty-state">
          <p>
            {loc(
              item?.data.placeholder ? copy.placeholder : copy.empty,
              locale,
            )}
          </p>
          {hasFilters ? (
            <Link className="button button-outline" href={path}>{loc(copy.clear, locale)}</Link>
          ) : (
            <Link className="button button-outline" href={base + '/iletisim'}>{loc(copy.contact, locale)}</Link>
          )}
        </div>
      )}
      {last > 1 && (
        <nav className="pagination">
          <span>
            {current} / {last}
          </span>
          {current > 1 && (
            <Link
              className="icon-button"
              href={pageHref(current - 1)}
              aria-label={loc(copy.previous, locale)}
            >
              <ArrowLeft className="directional" size={20} />
            </Link>
          )}
          {current < last && (
            <Link
              className="icon-button"
              href={pageHref(current + 1)}
              aria-label={loc(copy.next, locale)}
            >
              <ArrowRight className="directional" size={20} />
            </Link>
          )}
        </nav>
      )}
    </main>
  );
}
