'use client';

import { useEffect, useId, useRef, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, ChevronDown } from 'lucide-react';
import { CardMedia } from './card-media';
import { Picture } from './pictures';
import { homeLabels } from '@/lib/home-catalogue';
import { type Asset, type Locale } from '@/lib/model';
import type { Card } from './showroom';

type Item = { label: string; href: string };
type Menu = Item & { links: Item[]; pictures: { href: string; image: Asset; label: string; cutout?: boolean }[] };

export function MegaNavigation({ menus, locale, label, contact }: { menus: Menu[]; locale: Locale; label: string; contact: Item }) {
  const [open, setOpen] = useState(-1);
  const hover = useRef(false);
  const nav = useRef<HTMLElement>(null);
  const triggers = useRef<(HTMLButtonElement | null)[]>([]);
  const prefix = useId();
  useEffect(() => {
    function outside(event: PointerEvent) {
      if (event.target instanceof Node && !nav.current?.contains(event.target)) setOpen(-1);
    }
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, []);
  return (
    <nav ref={nav} className="desktop-nav mb-mega" aria-label={label}
      onMouseLeave={() => {
        if (hover.current && !nav.current?.querySelector('.mb-mega-panel:focus-within')) setOpen(-1);
      }}
      onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) setOpen(-1); }}
      onKeyDown={event => {
        if (open < 0 || event.key !== 'Escape') return;
        event.stopPropagation();
        triggers.current[open]?.focus();
        setOpen(-1);
      }}>
      {menus.map((menu, index) => (
        <div className="mb-mega-item" key={menu.href}>
          <button type="button" ref={node => { triggers.current[index] = node; }}
            aria-expanded={open === index} aria-controls={prefix + index}
            onMouseEnter={() => { if (matchMedia('(hover: hover)').matches) { hover.current = true; setOpen(index); } }}
            onClick={() => {
              if (hover.current && open === index) { hover.current = false; return; }
              hover.current = false;
              setOpen(open === index ? -1 : index);
            }}
            onKeyDown={event => {
              if (event.key !== 'ArrowDown') return;
              event.preventDefault();
              setOpen(index);
              requestAnimationFrame(() => document.getElementById(prefix + index)?.querySelector('a')?.focus());
            }}>
            {menu.label}<ChevronDown size={13} />
          </button>
          <div id={prefix + index} className="mb-mega-panel" data-open={open === index} inert={open !== index}>
            <div className="shell mb-mega-content">
              <div className="mb-mega-links">
                <Link className="mb-mega-heading" href={menu.href} onClick={() => setOpen(-1)}>{menu.label}</Link>
                {menu.links.map(link => <Link key={link.href} href={link.href} onClick={() => setOpen(-1)}>{link.label}</Link>)}
                <Link className="text-link" href={menu.href} onClick={() => setOpen(-1)}>{homeLabels[locale].viewCategory}<ArrowRight size={16} className="directional" /></Link>
              </div>
              <div className="mb-mega-pictures">
                {menu.pictures.map(({ href, image, label, cutout }) => (
                  <Link key={href} href={href} aria-label={label} data-cutout={cutout || undefined} onClick={() => setOpen(-1)}>
                    <Picture image={image} locale={locale} decorative sizes="(min-width: 1500px) 420px, 29vw" />
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </div>
      ))}
      <Link className="mb-nav-contact" href={contact.href}
        onFocus={() => setOpen(-1)} onMouseEnter={() => setOpen(-1)} onClick={() => setOpen(-1)}>
        {contact.label}
      </Link>
    </nav>
  );
}

export function FeaturedCarousel({ cards, locale }: { cards: { card: Card; category?: string }[]; locale: Locale }) {
  const rail = useRef<HTMLDivElement>(null);
  const id = useId();
  const [edges, setEdges] = useState({ start: true, end: true });
  useEffect(() => {
    const element = rail.current;
    if (!element) return;
    const sync = () => {
      const position = Math.abs(element.scrollLeft);
      const start = position < 2;
      const end = position + element.clientWidth >= element.scrollWidth - 2;
      setEdges(previous => previous.start === start && previous.end === end ? previous : { start, end });
    };
    const observer = new ResizeObserver(sync);
    observer.observe(element);
    element.addEventListener('scroll', sync, { passive: true });
    return () => { observer.disconnect(); element.removeEventListener('scroll', sync); };
  }, [cards.length]);
  function move(direction: number) {
    const element = rail.current;
    const first = element?.firstElementChild;
    const second = first?.nextElementSibling;
    if (!element || !first || !second) return;
    const step = second.getBoundingClientRect().left - first.getBoundingClientRect().left;
    element.scrollBy({ left: direction * step, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  }
  const labels = homeLabels[locale];
  return (
    <div className="mb-featured">
      <div className="mb-featured-heading">
        <h2>{labels.featured}</h2>
        <div>
          <Link href={`/${locale}/urunler`} className="text-link">{labels.explore}<ArrowRight size={16} className="directional" /></Link>
          {!(edges.start && edges.end) && <div className="mb-carousel-controls">
            <button type="button" aria-label={labels.previous} aria-controls={id} disabled={edges.start} onClick={() => move(-1)}><ArrowLeft size={18} className="directional" /></button>
            <button type="button" aria-label={labels.next} aria-controls={id} disabled={edges.end} onClick={() => move(1)}><ArrowRight size={18} className="directional" /></button>
          </div>}
        </div>
      </div>
      <div ref={rail} id={id} className="mb-featured-rail" tabIndex={0} role="region" aria-label={labels.featured}>
        {cards.map(({ card, category }) => <CardMedia key={card.id} card={card} locale={locale} category={category} />)}
      </div>
    </div>
  );
}
