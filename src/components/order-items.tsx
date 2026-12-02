import { Picture } from './pictures';
import { emptyTranslation, loc, type Locale } from '@/lib/model';
import { copy } from '@/lib/copy';

type Item = { id: string; variant: string; name: string; quantity: number; image?: string; colour?: string; price?: string; original?: string };
export function OrderItems({ items, locale }: { items: Item[]; locale: Locale }) {
  return <ul className="order-items">
    {items.map(item => <li key={item.id + ':' + item.variant}>
      <div className="order-item-photo"><Picture locale={locale} image={item.image ? { src: item.image, alt: emptyTranslation } : undefined} decorative sizes="72px" /></div>
      <div><strong>{item.name}</strong>{item.colour && <span>{item.colour}</span>}
        <small>{loc(copy.quantity, locale)} · {item.quantity}</small></div>
      {item.price && <div className="order-item-price">{item.original && <del>{item.original}</del>}<strong>{item.price}</strong></div>}
    </li>)}
  </ul>;
}
