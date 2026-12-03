import { isLegacyPhotoPath, productCoverPhotos } from '@/lib/product-photos';
import { isLocale, loc } from '@/lib/model';
import { catalogue, publicSite } from '@/lib/store';
import { catalogueSearch } from '@/lib/catalogue-search';
export async function GET(request: Request) {
  const url = new URL(request.url);
  const query = (url.searchParams.get('q') || '').trim().slice(0, 90);
  const lang = url.searchParams.get('lang') || 'tr';
  if (!isLocale(lang) || query.length < 2)
    return Response.json({ products: [], categories: [], total: 0 });
  const [settings, { items, cats }] = await Promise.all([
    publicSite(),
    catalogue(),
  ]);
  if (!settings.languages.includes(lang))
    return Response.json({ products: [], categories: [], total: 0 });
  const result = catalogueSearch(query, lang, items, cats);
  return Response.json({
    total: result.products.length,
    products: result.products
      .slice(0, 8)
      .map((item) => ({
        name: loc(item.data.name, lang),
        slug: item.slug,
        image: productCoverPhotos(item.data).all[0],
      })),
    categories: result.categories
      .slice(0, 5)
      .map((item) => ({
        name: loc(item.data.name, lang),
        slug: item.slug,
        image: isLegacyPhotoPath(item.data.image.src) ? undefined : item.data.image,
      })),
  });
}
