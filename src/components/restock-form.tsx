'use client';
import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import type { Locale } from '@/lib/model';

const labels = {
  tr: ['Stok gelince haber ver','E-posta adresiniz','Bana haber ver','Ürün yeniden stokta olduğunda size bir e-posta göndereceğiz.','Bildirim kaydedilemedi. Lütfen tekrar deneyin.','Gizlilik bilgileri'],
  en: ['Notify me when it’s back','Your email address','Notify me','We’ll email you once when this item is back.','We couldn’t save your alert. Please try again.','Privacy information'],
  ar: ['أبلغني عند التوفر','بريدك الإلكتروني','أبلغني','سنرسل إليك رسالة عند عودة المنتج إلى المخزون.','تعذر حفظ التنبيه. يرجى المحاولة مجددًا.','معلومات الخصوصية'],
  ru: ['Сообщить о поступлении','Ваш email','Сообщить мне','Мы отправим письмо, когда товар снова появится.','Не удалось сохранить уведомление. Попробуйте ещё раз.','Информация о конфиденциальности'],
} as const;
export function RestockForm({ locale, product, variant, privacy }: {locale:Locale;product:string;variant:string;privacy:boolean}) {
  const words=labels[locale];
  const [state,setState]=useState<'idle'|'pending'|'done'|'error'>('idle');
  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if(state==='pending') return;
    const email=new FormData(event.currentTarget).get('email');
    setState('pending');
    try {
      const r=await fetch('/api/restock',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({product,variant,email,locale})});
      setState(r.ok?'done':'error');
    } catch {setState('error');}
  }
  return <div className="restock-panel">
    <h2>{words[0]}</h2>
    {state==='done' ? <p role="status">{words[3]}</p> : <form onSubmit={submit}>
      <label className="input-label"><span>{words[1]}</span><input name="email" type="email" autoComplete="email" maxLength={254} required /></label>
      <button type="submit" className="button button-dark" disabled={state==='pending'}>{words[2]}</button>
      <p>{words[3]} {privacy && <Link className="text-link" href={'/'+locale+'/kurumsal/gizlilik'}>{words[5]}</Link>}</p>
      {state==='error' && <p className="form-error" role="alert">{words[4]}</p>}
    </form>}
  </div>;
}
