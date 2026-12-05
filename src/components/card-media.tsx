'use client';

import { useEffect, useRef, useState } from 'react';
import { gsap } from 'gsap';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { Picture } from './pictures';
import { QuickAddToBag } from './basket';
import type { Card } from './showroom';
import { copy } from '@/lib/copy';
import { loc, type Asset, type Locale } from '@/lib/model';

export type CardColour = {
  id: string;
  hex: string;
  name: string;
  studio?: Asset;
  lifestyle?: Asset;
  unavailable: boolean;
  price: string;
  original: string;
};
const sizes = '(max-width: 620px) 46vw, (max-width: 980px) 30vw, 23vw';
const discovery = {
  tr: 'Ürünü Keşfet',
  en: 'Discover product',
  ar: 'اكتشف المنتج',
  ru: 'Смотреть товар',
};
const alternate = {
  tr: 'Fotoğrafı değiştir',
  en: 'Switch product photo',
  ar: 'بدّل صورة المنتج',
  ru: 'Сменить фотографию',
};

export function CardMedia({
  card,
  category,
  locale,
}: {
  card: Card;
  category?: string;
  locale: Locale;
}) {
  const { colours, lifestyle } = card;
  const name = loc(card.name, locale);
  const path = '/' + locale + '/urun/' + card.slug;
  const studio = card.gallery[0];
  const [picked, setSelection] = useState<{ initial?: string; id: string }>();
  const selection = picked && picked.initial === card.initialVariant ? picked.id : card.initialVariant;
  const selected = colours.find((item) => item.id === selection);
  const primary = selected?.studio || studio;
  const secondary = selected?.studio ? selected.lifestyle : lifestyle;
  const price = selected?.price ?? card.price;
  const original = selected?.original ?? card.original;
  const destination = selected
    ? path + '?variant=' + encodeURIComponent(selected.id)
    : path;
  const swatches = colours.filter(item => item.hex);
  const initial = swatches.find(item => item.id === card.initialVariant);
  const visible = initial && !swatches.slice(0, 4).includes(initial)
    ? [initial, ...swatches.slice(0, 3)]
    : swatches.slice(0, 4);
  const soldOut = selected?.unavailable ?? card.soldOut;
  return (
    <article className="product-card" data-sold-out={soldOut || undefined}>
      <ProductImages
        key={secondary?.src || 'studio'}
        name={name}
        path={destination}
        studio={primary}
        lifestyle={secondary}
        locale={locale}
      />
      <div className="product-card-info">
        {category && <p className="product-category">{category}</p>}
        <h3>
          <Link href={destination}>{name}</Link>
        </h3>
        {soldOut && <small className="sold-out-badge">{loc(copy.stock['out-of-stock'], locale)}</small>}
        {price && (
          <p className="price">
            {original && <del>{original}</del>} <strong>{price}</strong>
          </p>
        )}
        {card.placeholder ? (
          <small>{loc(copy.placeholder, locale)}</small>
        ) : (
          !card.variants && !soldOut && Boolean(card.price) && (
            <QuickAddToBag
              item={{
                id: card.id,
                slug: card.slug,
                name,
                url: card.url,
                variant: '',
                variantName: '',
                image: studio?.src,
                priceLabel: card.price,
                originalPriceLabel: card.original,
                quantity: 1,
              }}
              locale={locale}
            />
          )
        )}
      </div>
      {visible.length > 0 && (
        <div
          className="card-swatches"
          role="group"
          aria-label={loc(copy.variant, locale)}
        >
          {visible.map((colour) => (
            <button
              key={colour.id}
              type="button"
              aria-pressed={selection === colour.id}
              className={colour.unavailable ? 'swatch-unavailable' : undefined}
              aria-label={[
                colour.name,
                colour.unavailable
                  ? loc(copy.stock['out-of-stock'], locale)
                  : '',
              ]
                .filter(Boolean)
                .join(' · ')}
              title={colour.name}
              onClick={() => setSelection({ initial: card.initialVariant, id: colour.id })}
            >
              <span style={{ backgroundColor: colour.hex }} />
            </button>
          ))}
          {swatches.length > visible.length && (
            <Link
              href={destination}
              aria-label={
                loc(copy.variant, locale) +
                ' +' +
                (swatches.length - visible.length)
              }
            >
              +{swatches.length - visible.length}
            </Link>
          )}
        </div>
      )}
    </article>
  );
}

function ProductImages({
  name,
  path,
  studio,
  lifestyle,
  locale,
}: {
  name: string;
  path: string;
  studio?: Asset;
  lifestyle?: Asset;
  locale: Locale;
}) {
  const stage = useRef<HTMLDivElement>(null);
  const layer = useRef<HTMLSpanElement>(null);
  const callToAction = useRef<HTMLSpanElement>(null);
  const frame = useRef<{ x: number; y: number } | null>(null);
  const suppressClick = useRef(0);
  const [near, setNear] = useState(false);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [alternatePhoto, setAlternatePhoto] = useState(false);
  const show = ready && !failed && (hovered || focused || alternatePhoto);
  useEffect(() => {
    if (!lifestyle?.src || !stage.current) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setNear(true);
          observer.disconnect();
        }
      },
      { rootMargin: '180px' },
    );
    observer.observe(stage.current);
    return () => observer.disconnect();
  }, [lifestyle?.src]);
  useEffect(() => {
    if (!layer.current || !callToAction.current) return;
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const duration = motion.matches ? 0 : show ? 0.55 : 0.36;
    const reveal = gsap.to(layer.current, {
      clipPath: show ? 'inset(0% 0% 0% 0%)' : 'inset(0% 0% 100% 0%)',
      duration,
      ease: 'power3.inOut',
    });
    const action = gsap.to(callToAction.current, {
      y: 0,
      yPercent: show ? 0 : 150,
      duration: duration * 0.75,
      delay: show && duration ? 0.12 : 0,
      ease: 'power2.out',
    });
    return () => {
      reveal.kill();
      action.kill();
    };
  }, [show, near, ready, failed]);
  const hasPair = Boolean(lifestyle?.src && !failed);
  return (
    <div
      className="card-media"
      ref={stage}
      data-photo={show ? 'lifestyle' : 'studio'}
      onPointerEnter={(event) => {
        if (event.pointerType === 'mouse') setHovered(true);
      }}
      onPointerLeave={() => setHovered(false)}
    >
      <Link
        href={path}
        className="product-picture"
        aria-label={name}
        onFocus={(event) => {
          if (event.currentTarget.matches(':focus-visible')) setFocused(true);
        }}
        onBlur={() => setFocused(false)}
        onPointerDown={(event) => {
          if (event.pointerType === 'touch')
            frame.current = { x: event.clientX, y: event.clientY };
        }}
        onPointerCancel={() => {
          frame.current = null;
        }}
        onPointerUp={(event) => {
          const start = frame.current;
          frame.current = null;
          if (
            !hasPair ||
            !start ||
            Math.abs(event.clientX - start.x) < 36 ||
            Math.abs(event.clientX - start.x) <
              Math.abs(event.clientY - start.y) * 1.4
          )
            return;
          suppressClick.current = performance.now() + 350;
          setNear(true);
          setAlternatePhoto((value) => !value);
        }}
        onClick={(event) => {
          if (event.detail > 0 && suppressClick.current > performance.now())
            event.preventDefault();
        }}
      >
        <Picture
          image={studio}
          locale={locale}
          sizes={sizes}
          fallback={studio?.src ? name : undefined}
        />
        {hasPair && (near || hovered || focused || alternatePhoto) && (
          <span ref={layer} className="card-lifestyle" aria-hidden="true">
            <Picture
              image={lifestyle}
              locale={locale}
              sizes={sizes}
              eager
              decorative
              onLoad={() => setReady(true)}
              onError={() => setFailed(true)}
            />
          </span>
        )}
        {hasPair && (
          <span ref={callToAction} className="card-discover" aria-hidden="true">
            {discovery[locale]}
            <ArrowRight className="directional" size={16} />
          </span>
        )}
      </Link>
      {hasPair && (
        <button
          type="button"
          className="card-photo-switch"
          aria-label={alternate[locale]}
          aria-pressed={alternatePhoto}
          onClick={() => {
            setNear(true);
            setAlternatePhoto((value) => !value);
          }}
        >
          <span />
          <span />
        </button>
      )}
    </div>
  );
}
