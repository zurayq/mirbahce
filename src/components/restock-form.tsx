'use client';
import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import type { Locale } from '@/lib/model';

const labels = {
  tr: ['Stok gelince haber ver','E-posta adresiniz','Bana haber ver','Bu ürün tekrar stokta olduğunda seçtiğiniz iletişim bilgisiyle size haber vereceğiz.','Bildirim kaydedilemedi. Lütfen bilgilerinizi kontrol edip tekrar deneyin.','KVKK Aydınlatma Metni','E-posta','Telefon','Telefon numaranız','Stok bildiriminiz kaydedildi.'],
  en: ['Notify me when it’s back','Your email address','Notify me','We’ll use the contact details you choose to let you know when this item is back.','We couldn’t save your alert. Check your details and try again.','KVKK privacy notice','Email','Phone','Your phone number','Your stock alert was saved.'],
  ar: ['أبلغني عند التوفر','بريدك الإلكتروني','أبلغني','سنستخدم وسيلة التواصل التي اخترتها لإبلاغك عند عودة المنتج إلى المخزون.','تعذر حفظ التنبيه. تحقق من بياناتك وحاول مجددًا.','إشعار الخصوصية','البريد الإلكتروني','الهاتف','رقم هاتفك','تم حفظ تنبيه التوفر.'],
  ru: ['Сообщить о поступлении','Ваш email','Сообщить мне','Мы воспользуемся выбранным способом связи, когда товар снова появится.','Не удалось сохранить уведомление. Проверьте данные и попробуйте ещё раз.','Уведомление о конфиденциальности KVKK','Email','Телефон','Ваш номер телефона','Уведомление о наличии сохранено.'],
} as const;
export function RestockForm({ locale, product, variant, noticeHref }: {locale:Locale;product:string;variant:string;noticeHref:string}) {
  const words=labels[locale];
  const [channel,setChannel]=useState<'email'|'phone'>('email');
  const [state,setState]=useState<'idle'|'pending'|'done'|'error'>('idle');
  async function submit(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if(state==='pending') return;
    const contact=new FormData(event.currentTarget).get(channel);
    setState('pending');
    try {
      const r=await fetch('/api/restock',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({product,variant,[channel]:contact,locale})});
      setState(r.ok?'done':'error');
    } catch {setState('error');}
  }
  return <details className="restock-panel">
    <summary className="button button-outline">{words[0]}</summary>
    {state==='done' ? <p role="status">{words[9]}</p> : <form onSubmit={submit}>
      <p>{words[3]} <Link className="text-link" href={noticeHref} target="_blank" rel="noopener noreferrer">{words[5]}</Link></p>
      <fieldset className="restock-channel" aria-label={locale==='tr'?'Bildirim yöntemi':locale==='ar'?'طريقة الإشعار':locale==='ru'?'Способ уведомления':'Notification method'}>
        {(['email','phone'] as const).map((option,index) => (
          <label key={option}><input type="radio" name="restock-channel" checked={channel===option} disabled={state==='pending'}
            onChange={()=>{setChannel(option);setState('idle');}} />{words[6+index]}</label>
        ))}
      </fieldset>
      <label className="input-label" key={channel}>
        <span>{channel==='email'?words[1]:words[8]}</span>
        <input name={channel} type={channel==='email'?'email':'tel'} autoComplete={channel==='email'?'email':'tel'}
          placeholder={channel==='phone'?'+90 5…':undefined} maxLength={channel==='email'?254:35} required />
      </label>
      <button type="submit" className="button button-dark" disabled={state==='pending'}>{words[2]}</button>
      {state==='error' && <p className="form-error" role="alert">{words[4]}</p>}
    </form>}
  </details>;
}
