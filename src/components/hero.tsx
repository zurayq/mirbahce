'use client';

import { useEffect, useRef, useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react';
import { getImageProps } from 'next/image';
import Link from 'next/link';
import { loc, type Locale, type Section } from '@/lib/model';
import { localizeLink } from '@/lib/paths';
import { Picture } from './pictures';

const terracePlaceholder = 'data:image/webp;base64,UklGRsoAAABXRUJQVlA4IL4AAAAwBQCdASogABIAPwVwrk+rpqQiMAgBcCCJYgCnFCPyYlx65TCevYv+LHLHUIZz0tUmgAD+ZsQvwTHmigI3idglekWNDkjVoTte+XZfblHEbJtnIlWRw3Ygs+t1G0BSI/Ov1YRM0knyW4U8GBs8xvoWHJMr8GxvZLH1z/ZFGmssXrEnxBl8X1yTH60KkEEwVXTbDJ/cTq59eLgE4GsYEGHcgbFoai3FVekOGc60c3nbeYnsm8J8P0QhRleBoAAA';

const delay = 7500;
const phoneImages: Record<string, string> = {
  '/assets/editorial/olive-terrace.webp': '/assets/editorial/olive-terrace-portrait.webp',
  '/assets/editorial/hero-event-seating.webp': '/assets/editorial/hero-event-seating-portrait-close.webp',
  '/assets/editorial/hero-rattan-chair.webp': '/assets/editorial/hero-rattan-chair-portrait.webp',
};
const controls = {
  tr: ['Önceki slayt', 'Sonraki slayt', 'Otomatik geçişi duraklat', 'Otomatik geçişi başlat', 'Ana vitrin'],
  en: ['Previous slide', 'Next slide', 'Pause autoplay', 'Play autoplay', 'Featured slides'],
  ar: ['الشريحة السابقة', 'الشريحة التالية', 'إيقاف العرض التلقائي', 'تشغيل العرض التلقائي', 'العرض الرئيسي'],
  ru: ['Предыдущий слайд', 'Следующий слайд', 'Приостановить показ', 'Запустить показ', 'Главная витрина'],
} as const;

export function Hero({ slides, locale }: { slides: Section[]; locale: Locale }) {
  const [selected, select] = useState(0);
  const [enhanced, setEnhanced] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [inView, setInView] = useState(true);
  const frame = useRef<HTMLElement>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const multiple = slides.length > 1;
  const previous = () => select((s) => (s + slides.length - 1) % slides.length);
  const next = () => select((s) => (s + 1) % slides.length);
  const running = multiple && playing && !hovered && !hidden && inView;

  useEffect(() => {
    const media = matchMedia('(min-width: 641px) and (hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)');
    const sync = () => { setPlaying(media.matches); setEnhanced(true); };
    const syncVisibility = () => setHidden(document.hidden);
    sync();
    syncVisibility();
    media.addEventListener('change', sync);
    document.addEventListener('visibilitychange', syncVisibility);
    const observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting), { threshold: 0.25 });
    if (frame.current) observer.observe(frame.current);
    return () => {
      media.removeEventListener('change', sync);
      document.removeEventListener('visibilitychange', syncVisibility);
      observer.disconnect();
    };
  }, []);

  useEffect(() => {
    if (!running) return;
    const timeout = window.setTimeout(() => select((s) => (s + 1) % slides.length), delay);
    return () => window.clearTimeout(timeout);
  }, [running, selected, slides.length]);

  if (!slides.length) return null;
  const [prevLabel, nextLabel, pauseLabel, playLabel, label] = controls[locale];
  return (
    <section
      className={`hero ${multiple ? 'hero-carousel' : ''} ${slides[selected]?.image.src ? '' : 'hero-empty'} ${selected ? 'hero-editorial' : ''}`}
      id="hero"
      data-enhanced={enhanced ? 'true' : undefined}
      ref={frame}
      aria-label={label}
      onPointerEnter={(event) => { if (event.pointerType === 'mouse') setHovered(true); }}
      onPointerLeave={() => setHovered(false)}
      onFocusCapture={(event) => {
        if (event.target instanceof Element && event.target.closest('a')) setPlaying(false);
      }}
      onKeyDown={(event) => {
        if (!multiple || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
        event.preventDefault();
        setPlaying(false);
        ((event.key === 'ArrowRight') !== (locale === 'ar') ? next : previous)();
      }}
      onTouchStart={(event) => {
        const point = event.touches[0];
        touch.current = point ? { x: point.clientX, y: point.clientY } : null;
      }}
      onTouchEnd={(event) => {
        const start = touch.current;
        touch.current = null;
        const end = event.changedTouches[0];
        if (!multiple || !start || !end) return;
        const x = end.clientX - start.x;
        if (Math.abs(x) < 48 || Math.abs(x) < Math.abs(end.clientY - start.y) * 1.4) return;
        setPlaying(false);
        ((x < 0) !== (locale === 'ar') ? next : previous)();
      }}
      onTouchCancel={() => { touch.current = null; }}
    >
      {slides.map((slide, index) => {
        if (!slide.image.src) return null;
        const portrait = multiple && phoneImages[slide.image.src];
        const mobile = portrait ? getImageProps({ src: portrait, alt: '', width: 1024, height: 1536, sizes: '100vw' }).props : null;
        return (
          <div className={`hero-image ${mobile ? 'hero-image-portrait' : ''} ${selected === index ? 'is-active' : ''}`} aria-hidden={selected !== index} key={index}>
            {mobile ? (
              <picture>
                <source media="(max-width: 640px)" srcSet={mobile.srcSet} sizes={mobile.sizes} />
                <Picture image={slide.image} locale={locale} sizes="100vw" eager={index === 0} />
              </picture>
            ) : (
              <Picture image={slide.image} locale={locale} sizes={multiple ? '(max-width: 640px) 1200px, 100vw' : '100vw'} priority={index === 0}
                blurDataURL={slide.image.src === '/assets/editorial/olive-terrace.webp' ? terracePlaceholder : undefined} />
            )}
          </div>
        );
      })}
      <div className="shell hero-inner">
        <div className="hero-slides" aria-live={running ? 'off' : 'polite'}>
          {slides.map((slide, index) => {
            const Heading = index === 0 ? 'h1' : 'h2';
            return (
              <div className="hero-copy" hidden={selected !== index} key={index} aria-hidden={selected !== index}>
                {loc(slide.eyebrow, locale) && <p className="eyebrow">{loc(slide.eyebrow, locale)}</p>}
                <Heading>{loc(slide.title, locale)}</Heading>
                {loc(slide.description, locale) && <p className="hero-description">{loc(slide.description, locale)}</p>}
                {loc(slide.button, locale) && slide.href && (
                  <Link className="button button-dark" href={localizeLink(slide.href, locale)}>
                    {loc(slide.button, locale)} <ArrowRight size={17} className="directional" />
                  </Link>
                )}
              </div>
            );
          })}
        </div>
        {multiple && (
          <div className="hero-controls" aria-label={label}>
            <button type="button" disabled={!enhanced} aria-label={prevLabel} onClick={() => { setPlaying(false); previous(); }}><ChevronLeft size={18} className="directional" /></button>
            {slides.map((item, index) => (
              <button className="hero-slide-indicator" key={index} type="button" disabled={!enhanced}
                aria-label={loc(item.title, locale) || String(index + 1)}
                aria-current={selected === index ? 'true' : undefined}
                onClick={() => { setPlaying(false); select(index); }}>
                <span className={selected === index && running ? 'is-counting' : undefined} />
              </button>
            ))}
            <button type="button" disabled={!enhanced} aria-label={nextLabel} onClick={() => { setPlaying(false); next(); }}><ChevronRight size={18} className="directional" /></button>
            <button type="button" disabled={!enhanced} aria-label={playing ? pauseLabel : playLabel} onClick={() => { setHovered(false); setPlaying((v) => !v); }}>
              {playing ? <Pause size={15} /> : <Play size={15} />}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
