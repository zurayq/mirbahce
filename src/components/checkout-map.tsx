'use client';

import 'leaflet/dist/leaflet.css';
import { useEffect, useRef, useState } from 'react';
import { MapPin, X } from 'lucide-react';
import type { Marker, LatLngTuple } from 'leaflet';
import type { Locale } from '@/lib/model';

export type DeliveryPin = { lat: number; lng: number };
const words = {
  tr: ['Teslimat konumu (isteğe bağlı)','Harita merkezini seç','Konumu kaldır','Harita yüklenemedi. Adresinizi yazabilirsiniz.','Haritaya dokunun veya ortadaki konumu seçin.'],
  en: ['Delivery pin (optional)','Use map center','Remove pin','The map is unavailable. You can still type your address.','Tap the map or use its center to place a pin.'],
  ar: ['موقع التوصيل (اختياري)','اختر مركز الخريطة','إزالة الموقع','الخريطة غير متوفرة. يمكنك كتابة عنوانك.','المس الخريطة أو استخدم مركزها لاختيار الموقع.'],
  ru: ['Точка доставки (необязательно)','Выбрать центр карты','Убрать метку','Карта недоступна. Вы можете ввести адрес.','Коснитесь карты или выберите её центр.'],
};
export function CheckoutMap({ locale, pin, onPick }: {locale:Locale; pin:DeliveryPin|null; onPick:(pin:DeliveryPin|null)=>void}) {
  const host = useRef<HTMLDivElement>(null);
  const marker = useRef<Marker | null>(null);
  const chooser = useRef<(() => void) | null>(null);
  const draw = useRef<((point:DeliveryPin|null)=>void)|null>(null);
  const [ready,setReady] = useState(false);
  const [failed,setFailed] = useState(false);
  const label = words[locale];
  useEffect(() => {
    let cleanup: (()=>void) | undefined;
    let stopped=false;
    void import('leaflet').then(L=>{
      if (stopped || !host.current) return;
      const map=L.map(host.current,{scrollWheelZoom:false,attributionControl:true}).setView([39.9334,32.8597],12);
      map.attributionControl.setPrefix(false);
      const tiles=L.tileLayer(process.env.NEXT_PUBLIC_DELIVERY_TILE_URL || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',{
        maxZoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',referrerPolicy:'strict-origin-when-cross-origin',
      }).addTo(map);
      tiles.on('tileerror',()=>setFailed(true)).on('tileload',()=>setFailed(false));
      const choose=(lat:number,lng:number)=>onPick({lat:Number(lat.toFixed(5)),lng:Number(lng.toFixed(5))});
      map.on('click',event=>choose(event.latlng.lat,event.latlng.lng));
      chooser.current=()=>{const center=map.getCenter();choose(center.lat,center.lng);};
      draw.current=point=>{
        if (!point) {if (marker.current) marker.current.remove();marker.current=null;return;}
        const coords:LatLngTuple=[point.lat,point.lng];
        if (marker.current) {marker.current.setLatLng(coords);return;}
        marker.current=L.marker(coords,{draggable:true,title:label[0],icon:L.divIcon({className:'checkout-pin',html:'<span></span>',iconSize:[26,26],iconAnchor:[13,24]})}).addTo(map);
        marker.current.on('dragend',()=>{const p=marker.current!.getLatLng();choose(p.lat,p.lng);});
      };
      const observer=new ResizeObserver(()=>map.invalidateSize({pan:false}));
      observer.observe(host.current);
      cleanup=()=>{observer.disconnect();map.remove();marker.current=null;chooser.current=null;draw.current=null;};
      setReady(true);
    }).catch(()=>{if(!stopped)setFailed(true);});
    return ()=>{stopped=true;cleanup?.();};
  },[label,onPick]);
  useEffect(()=>{if(ready)draw.current?.(pin);},[pin,ready]);
  return <div className="checkout-map-frame">
    <div ref={host} className="checkout-map" role="region" aria-label={label[0]} />
    <div className="checkout-map-controls">
      {ready && !failed && <button type="button" className="text-link" onClick={()=>chooser.current?.()}><MapPin size={15}/>{label[1]}</button>}
      {pin && <button type="button" className="text-link" onClick={()=>onPick(null)}><X size={15}/>{label[2]}</button>}
      <small role="status">{failed ? label[3] : label[4]}</small>
    </div>
  </div>;
}
