'use client';

import { useEffect, useState } from 'react';
import type { Locale } from '@/lib/model';

export function CampaignCountdown({ end, locale }: { end: string; locale: Locale }) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setNow(Date.now()));
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => { cancelAnimationFrame(frame); clearInterval(timer); };
  }, []);
  if (now === null) return null;
  const remaining = Math.max(0, Math.ceil((Date.parse(end) - now) / 1000));
  if (!remaining) return null;
  const labels = { tr: 'Kalan süre', en: 'Time remaining', ar: 'الوقت المتبقي', ru: 'До окончания' };
  const units = ['day', 'hour', 'minute', 'second'] as const;
  const parts = [Math.floor(remaining / 86400), Math.floor(remaining / 3600) % 24, Math.floor(remaining / 60) % 60, remaining % 60];
  return <p role="timer" className="campaign-countdown">{labels[locale]} · {parts.map((value, index) =>
    new Intl.NumberFormat(locale, { style: 'unit', unit: units[index], unitDisplay: 'short' }).format(value),
  ).join(' ')}</p>;
}
