'use client';
import { useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Expand, X } from 'lucide-react';
import { copy } from '@/lib/copy';
import { loc, type Asset, type Locale } from '@/lib/model';
import { Picture } from './pictures';

export function Gallery({
  images,
  lifestyleSrc,
  locale,
  name,
}: {
  images: Asset[];
  lifestyleSrc?: string;
  locale: Locale;
  name: string;
}) {
  const [index, setIndex] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const [failed, setFailed] = useState<string[]>([]);
  const current = images[index];
  const safeIndex = current && !failed.includes(current.src) ? index : images.findIndex(item => !failed.includes(item.src));
  const image = images[safeIndex];
  const markFailed = (src: string) => setFailed(previous => previous.includes(src) ? previous : [...previous,src]);
  return (
    <div className="gallery">
      <div className="gallery-stage" data-lifestyle={Boolean(image?.src && image.src === lifestyleSrc) || undefined}>
        <Picture
          key={image?.src}
          image={image}
          locale={locale}
          sizes="(max-width: 920px) 100vw, 54vw"
          priority
          fallback={image ? name : undefined}
          onError={image ? ()=>markFailed(image.src) : undefined}
        />
        {image?.src && (
          <button
            type="button"
            className="icon-button gallery-zoom"
            aria-label={loc(copy.zoom, locale)}
            onClick={() => dialog.current?.showModal()}
          >
            <Expand size={21} />
          </button>
        )}
      </div>
      {images.length > 1 && (
        <div className="gallery-thumbs" aria-label={loc(copy.gallery, locale)}>
          {images.map((item, n) => (
            <button
              type="button"
              key={n}
              aria-label={loc(copy.gallery, locale) + ' ' + (n + 1)}
              aria-pressed={n === safeIndex}
              data-lifestyle={item.src === lifestyleSrc || undefined}
              disabled={failed.includes(item.src)}
              onClick={() => setIndex(n)}
            >
              <Picture image={item} locale={locale} sizes="92px" decorative onError={()=>markFailed(item.src)} />
            </button>
          ))}
        </div>
      )}
      {image?.src && (
        <dialog
          ref={dialog}
          className="image-dialog"
          aria-label={loc(copy.zoom, locale)}
          onClick={(event) => {
            if (event.target === event.currentTarget) dialog.current?.close();
          }}
        >
          <button
            type="button"
            className="icon-button dialog-close"
            aria-label={loc(copy.close, locale)}
            onClick={() => dialog.current?.close()}
          >
            <X />
          </button>
          <div className="zoom-image">
            <Picture
              image={image}
              locale={locale}
              sizes="90vw"
              fallback={name}
            />
          </div>
          {images.length > 1 && (
            <div className="zoom-controls">
              <button
                type="button"
                className="icon-button"
                aria-label={loc(copy.previous, locale)}
                onClick={() =>
                  setIndex(
                    () => (safeIndex - 1 + images.length) % images.length,
                  )
                }
              >
                <ArrowLeft className="directional" />
              </button>
              <span>
                {safeIndex + 1} / {images.length}
              </span>
              <button
                type="button"
                className="icon-button"
                aria-label={loc(copy.next, locale)}
                onClick={() => setIndex((safeIndex + 1) % images.length)}
              >
                <ArrowRight className="directional" />
              </button>
            </div>
          )}
        </dialog>
      )}
    </div>
  );
}
