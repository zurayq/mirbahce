'use client';

import { useEffect, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';
import Link from 'next/link';
import { copy } from '@/lib/copy';
import { loc, type Asset, type Locale } from '@/lib/model';
import { Picture } from './pictures';
import { useDialogMotion } from './dialog-motion';

type Result = { slug: string; name: string; image?: Asset };
type SearchResponse = { products: Result[]; categories: Result[]; total: number };
export function SearchDialog({ locale }: { locale: Locale }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const dialog = useDialogMotion(dialogRef);
  const input = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<
    { query: string; locale: Locale; value?: SearchResponse } | undefined
  >();
  const current = results?.query === query && results.locale === locale ? results : undefined;
  const searchCopy = {
    tr: { loading: 'Aranıyor…', empty: 'Sonuç bulunamadı. Bir ürün adı, renk veya kategori deneyin.', error: 'Arama şu anda yüklenemedi.', all: 'Tüm sonuçları gör', browse: 'Tüm ürünleri incele' },
    en: { loading: 'Searching…', empty: 'No results. Try a product name, colour, or category.', error: 'Search could not load right now.', all: 'View all results', browse: 'Browse all products' },
    ar: { loading: 'جارٍ البحث…', empty: 'لا توجد نتائج. جرّب اسم منتج أو لونًا أو فئة.', error: 'تعذّر تحميل البحث الآن.', all: 'عرض كل النتائج', browse: 'تصفح جميع المنتجات' },
    ru: { loading: 'Идёт поиск…', empty: 'Ничего не найдено. Попробуйте название, цвет или категорию.', error: 'Не удалось загрузить поиск.', all: 'Показать все результаты', browse: 'Все товары' },
  }[locale];
  const eligible = (query.trim().match(/[\p{L}\p{N}]/gu)?.length ?? 0) >= 2;
  const all = '/' + locale + '/urunler';
  const resultsLink = all + '?' + new URLSearchParams({ q: query.trim() });
  useEffect(() => {
    if (!eligible) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      void fetch(
        '/api/search?' + new URLSearchParams({ q: query, lang: locale }),
        { signal: controller.signal },
      )
        .then((response) => {
          if (!response.ok) throw new Error('Search request failed');
          return response.json() as Promise<SearchResponse>;
        })
        .then((value) => {
          if (!controller.signal.aborted) setResults({ query, locale, value });
        })
        .catch(() => {
          if (!controller.signal.aborted) setResults({ query, locale });
        });
    }, 160);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, locale, eligible]);
  const label = loc(copy.search, locale);
  return (
    <>
      <button
        className="icon-button"
        type="button"
        aria-label={label}
        onClick={() => {
          dialog.open();
          input.current?.focus();
        }}
      >
        <Search size={21} />
      </button>
      <dialog
        className="search-dialog"
        ref={dialogRef}
        onCancel={(event) => {
          event.preventDefault();
          dialog.close();
        }}
        aria-label={label}
      >
        <div className="shell">
          <div className="action-row">
            <h2>{label}</h2>
            <button
              type="button"
              className="icon-button"
              aria-label={loc(copy.close, locale)}
              onClick={() => dialog.close()}
            >
              <X />
            </button>
          </div>
          <form
            action={all}
            onSubmit={() => dialog.close(true)}
          >
            <input
              ref={input}
              type="search"
              maxLength={90}
              aria-label={label}
              placeholder={loc(copy.searchPlaceholder, locale)}
              name="q"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setResults(undefined);
              }}
            />
            <button className="button button-dark">{label}</button>
          </form>
          {eligible ? (
            <>
            <p role="status" className="search-status">
              {!current ? searchCopy.loading : !current.value ? searchCopy.error :
                !current.value.total && !current.value.categories.length ? searchCopy.empty :
                new Intl.NumberFormat(locale).format(current.value.total) + ' ' + loc(copy.products, locale).toLocaleLowerCase(locale)}
            </p>
            <div className="search-matches" aria-busy={!current}>

              {(
                [
                  ['products', 'urun', copy.products],
                  ['categories', 'kategori', copy.categories],
                ] as const
              ).map(([kind, path, title]) =>
                (current?.value?.[kind].length ?? 0) > 0 ? (
                  <section key={kind}>
                    <h3>{loc(title, locale)}</h3>
                    {current?.value?.[kind].map((row) => (
                      <Link
                        key={row.slug}
                        href={'/' + locale + '/' + path + '/' + row.slug}
                        onClick={() => dialog.close(true)}
                      >
                        <span className="bag-photo">
                          <Picture
                            image={row.image}
                            decorative
                            locale={locale}
                            sizes="62px"
                          />
                        </span>
                        {row.name}
                      </Link>
                    ))}
                  </section>
                ) : null,
              )}
            </div>
            <Link className="button search-all-results" href={current?.value && !current.value.total ? all : resultsLink}
              onClick={() => dialog.close(true)}>
              {current?.value && !current.value.total ? searchCopy.browse : searchCopy.all}
            </Link>
            </>
          ) : (
            <Link className="button search-all-results" href={all} onClick={() => dialog.close(true)}>{searchCopy.browse}</Link>
          )}
        </div>
      </dialog>
    </>
  );
}
