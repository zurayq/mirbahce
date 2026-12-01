'use client';

import { usePathname } from 'next/navigation';
import { MessageCircle, Phone } from 'lucide-react';
import { loc, type Locale } from '@/lib/model';
import { saleText } from '@/lib/checkout-copy';
import { copy } from '@/lib/copy';
import { whatsApp } from '@/lib/paths';

export function MobileContact({
  locale,
  phone,
  number,
}: {
  locale: Locale;
  phone: string;
  number: string;
}) {
  const route = usePathname().split('/')[2];
  if (
    (!phone && !number) ||
    ['urun', 'odeme', 'teklif', 'siparis'].includes(route)
  )
    return null;
  return (
    <div className="mobile-commerce-contact">
      {phone && (
        <a href={'tel:' + phone.replace(/[^+\d]/g, '')}>
          <Phone size={15} />
          {saleText(locale, 'call')}
        </a>
      )}
      {number && (
        <a
          href={whatsApp(number, loc(copy.waGeneral, locale))}
          target="_blank"
          rel="noreferrer"
        >
          <MessageCircle size={15} />
          WhatsApp
        </a>
      )}
    </div>
  );
}
