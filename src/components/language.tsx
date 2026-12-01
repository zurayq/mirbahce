'use client';
import { Globe2, ChevronDown } from 'lucide-react';
import { usePathname } from 'next/navigation';
import { localeNames, loc, type Locale } from '@/lib/model';
import { copy } from '@/lib/copy';
export function Language({
  locale,
  languages,
}: {
  locale: Locale;
  languages: Locale[];
}) {
  const path = usePathname() || '/' + locale;
  if (languages.length < 2) return null;
  return (
    <details className="language-menu">
      <summary aria-label={loc(copy.languages, locale)}>
        <Globe2 size={18} />
        <span>{locale.toUpperCase()}</span>
        <ChevronDown size={12} />
      </summary>
      <div>
        {languages.map((item) => (
          <a
            key={item}
            href={
              '/api/language?lang=' +
              item +
              '&back=' +
              encodeURIComponent(
                path.replace(/^\/(tr|en|ar|ru)(?=\/|$)/, '/' + item),
              )
            }
            aria-current={item === locale ? 'true' : undefined}
            hrefLang={item}
            lang={item}
          >
            {localeNames[item]}
          </a>
        ))}
      </div>
    </details>
  );
}
