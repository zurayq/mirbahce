'use client';

import { useState } from 'react';
import type { Locale } from '@/lib/model';
import { analyticsAllowed, analyticsDeclined } from '@/lib/privacy';

const labels = {
  tr: ['Gizlilik tercihleri', 'İsteğe bağlı analiz', 'Siteyi geliştirmek için kullanım istatistikleri toplamak istiyoruz. Sepet ve siparişler bu tercih olmadan çalışır.', 'Analize izin ver', 'Yalnızca gerekli', 'Tercih kaydedilemedi. Tekrar deneyin.'],
  en: ['Privacy preferences', 'Optional analytics', 'We use usage statistics to improve the site. The bag and checkout work with either choice.', 'Allow analytics', 'Essential only', 'Could not save your choice. Please try again.'],
  ar: ['تفضيلات الخصوصية', 'التحليلات الاختيارية', 'نستخدم إحصاءات الاستخدام لتحسين الموقع. تعمل سلة التسوق والطلبات في الحالتين.', 'السماح بالتحليلات', 'الضرورية فقط', 'تعذّر حفظ التفضيل. حاول مرة أخرى.'],
  ru: ['Настройки конфиденциальности', 'Необязательная аналитика', 'Мы собираем статистику для улучшения сайта. Корзина и оформление заказа работают при любом выборе.', 'Разрешить аналитику', 'Только необходимые', 'Не удалось сохранить выбор. Попробуйте ещё раз.'],
} as const;

export function PrivacyPreferences({ locale, choice, analyticsId }: { locale: Locale; choice?: string; analyticsId?: string }) {
  const [open, setOpen] = useState(!choice);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [title, heading, description, accept, decline, error] = labels[locale];
  const provider = {
    tr: 'Bu sitede ölçüm için Google Analytics de kullanılır.',
    en: 'This site also uses Google Analytics for measurement.',
    ar: 'يستخدم هذا الموقع أيضًا إحصاءات Google لقياس الاستخدام.',
    ru: 'Для измерения посещаемости также используется Google Аналитика.',
  }[locale];
  async function save(choice: typeof analyticsAllowed | typeof analyticsDeclined) {
    setBusy(true);
    setFailed(false);
    try {
      const result = await fetch('/api/privacy', {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ choice }),
      });
      if (!result.ok) throw Error('Privacy preference could not be saved.');
      if (choice === analyticsDeclined) {
        if (analyticsId) Reflect.set(window, 'ga-disable-' + analyticsId, true);
        for (const part of document.cookie.split(';')) {
          const name = part.trim().split('=')[0];
          if (name === '_ga' || name.startsWith('_ga_')) {
            document.cookie = name + '=; Max-Age=0; Path=/';
            document.cookie = name + '=; Max-Age=0; Path=/; Domain=' + location.hostname;
          }
        }
      }
      location.reload();
    } catch {
      setFailed(true);
      setBusy(false);
    }
  }
  return <div className="privacy-dock">
    <button type="button" aria-expanded={open} className="privacy-open" onClick={() => setOpen(!open)}>{title}</button>
    {open && <section className="privacy-panel" aria-label={heading}>
      <strong>{heading}</strong><p>{description}{analyticsId && ' ' + provider}</p>
      {failed && <p role="alert">{error}</p>}
      <div>
        <button type="button" className="button button-outline" disabled={busy} onClick={() => void save(analyticsDeclined)}>{decline}</button>
        <button type="button" className="button button-outline" disabled={busy} onClick={() => void save(analyticsAllowed)}>{accept}</button>
      </div>
    </section>}
  </div>;
}
