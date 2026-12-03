'use client';

import 'leaflet/dist/leaflet.css';
import { useEffect, useRef, useState } from 'react';
import { MapPin, Search, X } from 'lucide-react';
import type { Marker, LatLngTuple } from 'leaflet';
import type { Locale } from '@/lib/model';

export type DeliveryPin = { lat: number; lng: number };
const words = {
  tr: ['Teslimat konumu (isteğe bağlı)','Harita merkezini seç','Konumu kaldır','Harita yüklenemedi. Adresinizi yazabilirsiniz.','Haritaya dokunun veya ortadaki konumu seçin.'],
  en: ['Delivery pin (optional)','Use map center','Remove pin','The map is unavailable. You can still type your address.','Tap the map or use its center to place a pin.'],
  ar: ['موقع التوصيل (اختياري)','اختر مركز الخريطة','إزالة الموقع','الخريطة غير متوفرة. يمكنك كتابة عنوانك.','المس الخريطة أو استخدم مركزها لاختيار الموقع.'],
  ru: ['Точка доставки (необязательно)','Выбрать центр карты','Убрать метку','Карта недоступна. Вы можете ввести адрес.','Коснитесь карты или выберите её центр.'],
};
const searchEndpoint=process.env.NEXT_PUBLIC_DELIVERY_SEARCH_URL;
type Place = DeliveryPin & {label:string};
const lookupText = {
  tr:['Adresi haritada bul','Aramak, yazdığınız adresi harita sağlayıcısına iletir.','Adres bulunamadı. Pini elle yerleştirebilirsiniz.','Adres aranıyor…'],
  en:['Find address on map','Searching sends the typed address to the map provider.','No address found. You can place the pin yourself.','Searching for address…'],
  ar:['ابحث عن العنوان على الخريطة','يُرسل البحث العنوان المكتوب إلى مزود الخريطة.','لم نعثر على العنوان. يمكنك اختيار الموقع يدويًا.','جار البحث عن العنوان…'],
  ru:['Найти адрес на карте','Поиск передаёт введённый адрес поставщику карты.','Адрес не найден. Вы можете отметить точку вручную.','Поиск адреса…'],
} as const;
export function CheckoutMap({ locale, pin, onPick, address, region, pickup }: {locale:Locale; pin:DeliveryPin|null; onPick:(pin:DeliveryPin|null)=>void; address:string; region:string; pickup:boolean}) {
  const host = useRef<HTMLDivElement>(null);
  const marker = useRef<Marker | null>(null);
  const chooser = useRef<(() => void) | null>(null);
  const draw = useRef<((point:DeliveryPin|null)=>void)|null>(null);
  const [ready,setReady] = useState(false);
  const [failed,setFailed] = useState(false);
  const [lookup,setLookup]=useState<{query:string;places:Place[];busy:boolean}>({query:'',places:[],busy:false});
  const activeLookup=useRef<AbortController|null>(null);
  const lookupWords=lookupText[locale];
  const query=[address.trim(),region.trim()].filter(Boolean).join(', ');
  async function lookUp() {
    if (!searchEndpoint || address.trim().length<4 || (lookup.busy && lookup.query===query)) return;
    activeLookup.current?.abort();
    const controller=new AbortController();
    activeLookup.current=controller;
    const timer=setTimeout(()=>controller.abort(),5000);
    setLookup({query,places:[],busy:true});
    let places:Place[]=[];
    try {
      const url=new URL(searchEndpoint,window.location.origin);
      if (url.protocol!=='https:' && url.origin!==window.location.origin) throw new Error('Address service must be HTTPS');
      url.searchParams.set('q',query);
      url.searchParams.set('limit','4');
      url.searchParams.set('bbox','25.6,35.7,45.1,42.2');
      const res=await fetch(url,{signal:controller.signal,credentials:'omit',referrerPolicy:'no-referrer'});
      if (!res.ok) throw new Error('Address search unavailable');
      const raw: {features?:{geometry?:{coordinates?:unknown};properties?:Record<string,unknown>}[]} = await res.json();
      places=(Array.isArray(raw.features) ? raw.features.slice(0,4) : []).flatMap(feature=>{
        const pair=feature.geometry?.coordinates;
        if (!Array.isArray(pair) || pair.length<2) return [];
        const [lng,lat]=pair;
        if (typeof lat!=='number'||typeof lng!=='number'||!Number.isFinite(lat)||!Number.isFinite(lng)||lat<35.7||lat>42.2||lng<25.6||lng>45.1) return [];
        const details=feature.properties??{};
        const title=[details.name||details.street,details.housenumber,details.district||details.city,details.state]
          .filter((item):item is string=>typeof item==='string'&&Boolean(item.trim()));
        const label=[...new Set(title)].join(', ').slice(0,220);
        return label ? [{label,lat:Number(lat.toFixed(5)),lng:Number(lng.toFixed(5))}] : [];
      });
    } catch { /* Typed delivery address remains usable without search. */ }
    finally {
      clearTimeout(timer);
      if (activeLookup.current===controller) setLookup({query,places,busy:false});
    }
  }
  useEffect(()=>()=>activeLookup.current?.abort(),[]);
  const label = words[locale];
  const mapLabel = pickup ? {
    tr: 'Konum işareti (isteğe bağlı)', en: 'Location pin (optional)',
    ar: 'موقع على الخريطة (اختياري)', ru: 'Метка на карте (необязательно)',
  }[locale] : label[0];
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
        map.setView(coords,Math.max(13,map.getZoom()),{animate:false});
        if (marker.current) {marker.current.setLatLng(coords);return;}
        marker.current=L.marker(coords,{draggable:true,title:mapLabel,icon:L.divIcon({className:'checkout-pin',html:'<span></span>',iconSize:[26,26],iconAnchor:[13,24]})}).addTo(map);
        marker.current.on('dragend',()=>{const p=marker.current!.getLatLng();choose(p.lat,p.lng);});
      };
      const observer=new ResizeObserver(()=>map.invalidateSize({pan:false}));
      observer.observe(host.current);
      cleanup=()=>{observer.disconnect();map.remove();marker.current=null;chooser.current=null;draw.current=null;};
      setReady(true);
    }).catch(()=>{if(!stopped)setFailed(true);});
    return ()=>{stopped=true;cleanup?.();};
  },[mapLabel,onPick]);
  useEffect(()=>{if(ready)draw.current?.(pin);},[pin,ready,mapLabel]);
  return <div className="checkout-map-frame">
    {searchEndpoint && address.trim().length>=4 && <div className="checkout-address-search">
      <button type="button" className="text-link" onClick={()=>void lookUp()} disabled={lookup.busy&&lookup.query===query}><Search size={15}/>{lookupWords[0]}</button>
      <small>{lookupWords[1]}</small>
      {lookup.query===query && (lookup.busy ? <p role="status">{lookupWords[3]}</p> : lookup.places.length ? <ul>
        {lookup.places.map((place,i)=><li key={i}><button className="text-link" type="button" onClick={()=>{onPick({lat:place.lat,lng:place.lng});setLookup({query:'',places:[],busy:false});}}>{place.label}</button></li>)}
      </ul> : <p role="status">{lookupWords[2]}</p>)}
    </div>}
    <div ref={host} className="checkout-map" role="region" aria-label={mapLabel} />
    <div className="checkout-map-controls">
      {ready && !failed && <button type="button" className="text-link" onClick={()=>chooser.current?.()}><MapPin size={15}/>{label[1]}</button>}
      {pin && <button type="button" className="text-link" onClick={()=>onPick(null)}><X size={15}/>{label[2]}</button>}
      <small role="status">{failed ? label[3] : label[4]}</small>
    </div>
  </div>;
}
