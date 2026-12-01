'use client';
import { useEffect, useRef, useState } from 'react';
import { gsap } from 'gsap';
import { ArrowRight } from 'lucide-react';
import Link from 'next/link';
import { loc, type Locale, type Section } from '@/lib/model';
import { localizeLink } from '@/lib/paths';
import { Picture } from './pictures';

export function Hero({
  slides,
  locale,
}: {
  slides: Section[];
  locale: Locale;
}) {
  const [selected, setSelected] = useState(0);
  const frame = useRef<HTMLElement>(null);
  const slide = slides[selected] || slides[0];
  useEffect(() => {
    if (
      !frame.current ||
      matchMedia('(prefers-reduced-motion: reduce)').matches
    )
      return;
    const context = gsap.context(() => {
      gsap.from('.hero-image img', {
        scale: 1.055,
        duration: 1.25,
        ease: 'power2.out',
        clearProps: 'transform',
      });
      gsap.from('.hero-copy > *', {
        opacity: 0,
        y: 12,
        duration: 0.55,
        stagger: 0.07,
        ease: 'power2.out',
        clearProps: 'all',
      });
      if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
        const photo = frame.current?.querySelector('.hero-image');
        if (photo) {
          const shift = gsap.quickTo(photo, 'y', {
            duration: 0.4,
            ease: 'power2.out',
          });
          const parallax = () => {
            const bounds = frame.current?.getBoundingClientRect();
            if (bounds && bounds.bottom > 0)
              shift(Math.min(24, Math.max(0, -bounds.top * 0.07)));
          };
          window.addEventListener('scroll', parallax, { passive: true });
          return () => {
            window.removeEventListener('scroll', parallax);
            shift.tween.kill();
          };
        }
      }
    }, frame);
    return () => context.revert();
  }, [selected, slide]);
  if (!slide) return null;
  return (
    <section
      className={'hero ' + (slide.image.src ? '' : 'hero-empty')}
      id="hero"
      ref={frame}
      aria-label={loc(slide.title, locale)}
    >
      {slide.image.src && (
        <div className="hero-image">
          <Picture
            image={slide.image}
            locale={locale}
            sizes="100vw"
            priority={selected === 0}
          />
        </div>
      )}
      <div className="shell hero-inner">
        <div className="hero-copy">
          {loc(slide.eyebrow, locale) && (
            <p className="eyebrow">{loc(slide.eyebrow, locale)}</p>
          )}
          <h1>{loc(slide.title, locale)}</h1>
          {loc(slide.description, locale) && (
            <p className="hero-description">{loc(slide.description, locale)}</p>
          )}
          {loc(slide.button, locale) && slide.href && (
            <Link
              className="button button-dark"
              href={localizeLink(slide.href, locale)}
            >
              {loc(slide.button, locale)}{' '}
              <ArrowRight size={17} className="directional" />
            </Link>
          )}
        </div>
        {slide.image.src === '/seed/terrace.webp' && (
          <small
            className={
              'hero-caption' + (slides.length > 1 ? ' with-controls' : '')
            }
          >
            {
              {
                tr: 'Temsili mekân görseli',
                en: 'Illustrative setting',
                ar: 'مشهد توضيحي',
                ru: 'Иллюстрация',
              }[locale]
            }
          </small>
        )}
        {slides.length > 1 && (
          <div className="hero-controls">
            {slides.map((item, index) => (
              <button key={index} type="button"
                aria-label={loc(item.title, locale) || String(index + 1)}
                aria-current={selected === index ? 'true' : undefined}
                onClick={() => setSelected(index)}>
                {String(index + 1).padStart(2, '0')}
              </button>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
