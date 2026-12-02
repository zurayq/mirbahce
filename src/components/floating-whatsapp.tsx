'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { copy } from '@/lib/copy';
import { loc, type Locale } from '@/lib/model';
import { whatsApp } from '@/lib/paths';

// Adapted from Nero Home's public-controls footer shortcut and visibility observer.
export function FloatingWhatsApp({
  number,
  message,
  commerce = false,
}: {
  number: string;
  message: string;
  commerce?: boolean;
}) {
  const [footerVisible, setFooterVisible] = useState(false);

  useEffect(() => {
    const footer = document.querySelector('.site-footer');
    if (!footer || !('IntersectionObserver' in window)) return;
    const observer = new IntersectionObserver(
      ([entry]) => setFooterVisible(entry.isIntersecting),
      { threshold: 0.01 },
    );
    observer.observe(footer);
    return () => observer.disconnect();
  }, []);

  return (
    <div className="floating-whatsapp" data-commerce={commerce} data-footer-visible={footerVisible}>
      <a
        className="floating-whatsapp-link"
        href={whatsApp(number, message)}
        aria-label="WhatsApp"
        aria-hidden={footerVisible}
        tabIndex={footerVisible ? -1 : undefined}
      >
        <Image src="/assets/controls/whatsapp-logo.webp" alt="" width={52} height={52} unoptimized />
      </a>
    </div>
  );
}

export function StorefrontWhatsApp({ number, locale }: { number: string; locale: Locale }) {
  const pathname = usePathname();
  const route = pathname.split('/')[2];
  if (route === 'urun') return null;
  return <FloatingWhatsApp
    number={number}
    message={loc(copy.waGeneral, locale)}
    commerce={route === 'odeme' || route === 'teklif' || route === 'siparis'}
  />;
}
