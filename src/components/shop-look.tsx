import Link from 'next/link';
import { loc, type PublicSite, type Locale } from '@/lib/model';
import type { Card } from './showroom';
import { Picture } from './pictures';

export function ShopLook({
  scene,
  cards,
  locale,
}: {
  scene: PublicSite['shopLook'];
  cards: Card[];
  locale: Locale;
}) {
  if (!scene?.published || !scene.image.src) return null;
  const spots = scene.hotspots.flatMap((point) => {
    const product = cards.find((card) => card.id === point.product);
    return product && !product.placeholder ? [{ ...point, product }] : [];
  });
  if (!spots.length) return null;
  return (
    <section id="shop-look" className="shell content-section">
      <div className="section-title">
        <h2>{loc(scene.title, locale)}</h2>
      </div>
      <div className="shop-look-image">
        <Picture image={scene.image} locale={locale} sizes="90vw" />
        {spots.map(({ product, x, y }, index) => (
          <Link
            href={'/' + locale + '/urun/' + product.slug}
            key={index}
            style={{ left: x + '%', top: y + '%' }}
            title={loc(product.name, locale)}
            aria-label={loc(product.name, locale)}
          >
            +
          </Link>
        ))}
      </div>
    </section>
  );
}
