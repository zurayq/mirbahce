'use client';

import { useEffect, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';
import Link from 'next/link';
import { copy } from '@/lib/copy';
import { loc, type Asset, type Locale } from '@/lib/model';
import { Picture } from './pictures';
import { useDialogMotion } from './dialog-motion';

type Result = { slug: string; name: string; image?: Asset };
const empty: { products: Result[]; categories: Result[] } = {
  products: [],
  categories: [],
};
export function SearchDialog({ locale }: { locale: Locale }) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const dialog = useDialogMotion(dialogRef);
  const input = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState(empty);
  useEffect(() => {
    if (query.trim().length < 2) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      void fetch(
        '/api/search?' + new URLSearchParams({ q: query, lang: locale }),
        { signal: controller.signal },
      )
        .then((response) => (response.ok ? response.json() : empty))
        .then((value) => {
          if (!controller.signal.aborted) setResults(value);
        })
        .catch(() => undefined);
    }, 160);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, locale]);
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
            action={'/' + locale + '/urunler'}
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
                setResults(empty);
              }}
            />
            <button className="button button-dark">{label}</button>
          </form>
          {query.trim().length >= 2 && (
            <div className="search-matches" aria-live="polite">
              {(
                [
                  ['products', 'urun', copy.products],
                  ['categories', 'kategori', copy.categories],
                ] as const
              ).map(([kind, path, title]) =>
                results[kind].length ? (
                  <section key={kind}>
                    <h3>{loc(title, locale)}</h3>
                    {results[kind].map((row) => (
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
          )}
        </div>
      </dialog>
    </>
  );
}
