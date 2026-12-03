'use client';

import { usePathname } from 'next/navigation';
import { Phone } from 'lucide-react';
import { type Locale } from '@/lib/model';
import { saleText } from '@/lib/checkout-copy';

export function MobileContact({
  locale,
  phone,
}: {
  locale: Locale;
  phone: string;
}) {
  const route = usePathname().split('/')[2];
  if (
    !phone ||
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
    </div>
  );
}
