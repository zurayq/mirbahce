'use client';

import { useEffect, useRef } from 'react';
import Script from 'next/script';
import { usePathname } from 'next/navigation';
import type { Locale } from '@/lib/model';
import { analyticsAllowed } from '@/lib/privacy';
import { PrivacyPreferences } from './privacy-preferences';
import { StorefrontActivity } from './storefront-activity';

function gtag(...args: [command: string, ...values: unknown[]]) {
  const browser = window as Window & { dataLayer?: unknown[] };
  // The Google tag bootstrap uses an Arguments object for command entries.
  // eslint-disable-next-line prefer-rest-params
  (browser.dataLayer ??= []).push(arguments);
  return args[0];
}

export function StorefrontMetrics({ locale, choice, analyticsId, googleEnabled }: {
  locale: Locale; choice?: string; analyticsId: string; googleEnabled: boolean;
}) {
  const pathname = usePathname();
  const privatePage = /^\/(?:tr|en|ar|ru)\/(?:siparis|odeme|teklif)(?:\/|$)/.test(pathname);
  const allowed = !privatePage && choice === analyticsAllowed;
  const loadGoogle = allowed && googleEnabled && Boolean(analyticsId);
  const initialized = useRef('');
  useEffect(() => {
    if (analyticsId) Reflect.set(window, 'ga-disable-' + analyticsId, !loadGoogle);
    if (!loadGoogle) return;
    if (initialized.current !== analyticsId) {
      initialized.current = analyticsId;
      gtag('consent', 'default', {
        analytics_storage: 'granted', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied',
      });
      gtag('js', new Date());
      gtag('config', analyticsId, {
        allow_google_signals: false, allow_ad_personalization_signals: false, send_page_view: false,
      });
    }
    gtag('event', 'page_view', { page_location: location.origin + pathname, page_referrer: '' });
  }, [analyticsId, loadGoogle, pathname]);
  if (privatePage) return null;
  return <>
    {allowed && <StorefrontActivity />}
    <PrivacyPreferences locale={locale} choice={choice} analyticsId={analyticsId} />
    {loadGoogle && <Script strategy="afterInteractive" src={'https://www.googletagmanager.com/gtag/js?id=' + analyticsId} />}
  </>;
}
