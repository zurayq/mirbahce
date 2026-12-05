import { isLegacyPhotoPath } from '@/lib/product-photos';
import Image from 'next/image';
import type { CSSProperties } from 'react';
import { copy } from '@/lib/copy';
import { imagePath, loc, type Asset, type Locale } from '@/lib/model';
export function Picture({
  image,
  locale,
  sizes = '(max-width: 720px) 100vw, 40vw',
  priority = false,
  blurDataURL,
  fallback,
  decorative = false,
  eager = false,
  onLoad,
  onError,
}: {
  image?: Asset;
  locale: Locale;
  sizes?: string;
  priority?: boolean;
  blurDataURL?: string;
  fallback?: string;
  decorative?: boolean;
  eager?: boolean;
  onLoad?: () => void;
  onError?: () => void;
}) {
  if (!image?.src || isLegacyPhotoPath(image.src) || !imagePath.safeParse(image.src).success)
    return (
      <div className="no-picture">
        <span>{fallback || loc(copy.noPhoto, locale)}</span>
      </div>
    );
  return (
    <Image
      src={image.src}
      alt={decorative ? '' : loc(image.alt, locale) || fallback || ''}
      fill
      sizes={sizes}
      preload={priority}
      placeholder={blurDataURL ? 'blur' : 'empty'}
      blurDataURL={blurDataURL}
      loading={!priority && eager ? 'eager' : undefined}
      onLoad={onLoad}
      onError={onError}
      className={
        [
          image.focal && 'image-focal',
          image.src.startsWith('/assets/categories/') && 'category-photo',
        ]
          .filter(Boolean)
          .join(' ') || undefined
      }
      style={
        image.focal
          ? ({
              '--focal-desktop':
                image.focal.desktop.x + '% ' + image.focal.desktop.y + '%',
              '--focal-mobile':
                image.focal.mobile.x + '% ' + image.focal.mobile.y + '%',
            } as CSSProperties)
          : undefined
      }
    />
  );
}
