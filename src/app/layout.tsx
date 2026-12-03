import type { Metadata } from 'next';
import { headers } from 'next/headers';
import { isLocale } from '@/lib/model';
import '@fontsource-variable/manrope';
import '@fontsource-variable/noto-sans-arabic';
import './globals.css';
import '@/components/commerce.css';
import '@/components/storefront.css';
import '@/components/home-redesign.css';
import '@/components/floating-whatsapp.css';
import '@/components/ordering.css';
export const metadata: Metadata = {
  title: 'Mirbahçe',
  icons: {
    icon: [
      { url: '/seed/mirbahce-mark-32-v1.png', type: 'image/png', sizes: '32x32' },
      { url: '/seed/mirbahce-mark-192-v1.png', type: 'image/png', sizes: '192x192' },
    ],
    apple: [{ url: '/seed/mirbahce-mark-192-v1.png', sizes: '192x192' }],
  },
};
export default async function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  const requested = (await headers()).get('x-mirbahce-locale') || 'tr';
  const locale = isLocale(requested) ? requested : 'tr';
  return (
    <html lang={locale} dir={locale === 'ar' ? 'rtl' : 'ltr'}>
      <body>{children}</body>
    </html>
  );
}
