'use client';

import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';

export function StorefrontActivity() {
  const pathname = usePathname();
  const last = useRef('');
  useEffect(() => {
    const [, , route, slug] = pathname.split('/');
    const record = (kind: string, subject = '') => {
      if (navigator.doNotTrack === '1') return;
      void fetch('/api/activity', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind, subject }), keepalive: true,
      }).catch(() => undefined);
    };
    if (last.current !== pathname) {
      last.current = pathname;
      if (slug && route === 'urun') record('product', slug);
      if (slug && route === 'kategori') record('category', slug);
    }
    function contact(event: MouseEvent) {
      const link = event.target instanceof Element ? event.target.closest('a[href]') : null;
      const href = link?.getAttribute('href');
      const kind = link?.getAttribute('data-storefront-event');
      if (href?.startsWith('tel:')) record('phone');
      if (href?.startsWith('https://wa.me/')) record('whatsapp');
      if (kind === 'checkout-start' || kind === 'quote-start') record(kind);
    }
    function bag(event: Event) {
      if (event instanceof CustomEvent && typeof event.detail === 'string') record('bag-add', event.detail);
    }
    document.addEventListener('click', contact);
    window.addEventListener('mirbahce-bag-add', bag);
    return () => {
      document.removeEventListener('click', contact);
      window.removeEventListener('mirbahce-bag-add', bag);
    };
  }, [pathname]);
  return null;
}
