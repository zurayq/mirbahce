import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { Gallery } from './gallery';
import { Picture } from './pictures';
import { loc, type Asset, type Locale, type Section } from '@/lib/model';
import { localizeLink } from '@/lib/paths';

export function EditorialContent({
  content,
  gallery = [],
  locale,
}: {
  content: Section;
  gallery?: Asset[];
  locale: Locale;
}) {
  const title = loc(content.title, locale);
  const photos = [
    ...(content.image.src ? [content.image] : []),
    ...gallery.filter((item) => item.src),
  ];
  return (
    <div className={'editorial-page' + (photos.length ? ' with-image' : '')}>
      <div>
        {loc(content.eyebrow, locale) && (
          <p className="eyebrow">{loc(content.eyebrow, locale)}</p>
        )}
        <h1>{title}</h1>
        <p className="prose-copy">{loc(content.description, locale)}</p>
        {content.href && loc(content.button, locale) && (
          <Link
            className="button button-dark"
            href={localizeLink(content.href, locale)}
          >
            {loc(content.button, locale)}
            <ArrowRight className="directional" size={18} />
          </Link>
        )}
      </div>
      {photos.length > 1 ? (
        <Gallery images={photos} locale={locale} name={title} />
      ) : (
        photos[0] && (
          <div className="editorial-picture">
            <Picture image={photos[0]} locale={locale} priority />
          </div>
        )
      )}
    </div>
  );
}
