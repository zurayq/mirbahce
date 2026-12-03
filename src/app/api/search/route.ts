import { isLegacyPhotoPath, productPhotos } from '@/lib/product-photos';
import { isLocale, loc } from '@/lib/model';
import { catalogue, publicSite } from '@/lib/store';
export async function GET(request: Request) {
  const url = new URL(request.url);
  const query = (url.searchParams.get('q') || '').trim().slice(0, 90);
  const lang = url.searchParams.get('lang') || 'tr';
  if (!isLocale(lang) || query.length < 2)
    return Response.json({ products: [], categories: [] });
  const [settings, { items, cats }] = await Promise.all([
    publicSite(),
    catalogue(),
  ]);
  if (!settings.languages.includes(lang))
    return Response.json({ products: [], categories: [] });
  const normalize = (value: string) =>
    value
      .toLocaleLowerCase(lang)
      .normalize('NFD')
      .replace(/\p{M}/gu, '')
      .replaceAll('ı', 'i');
  const words = normalize(query).split(/\s+/);
  const matches = (value: string) =>
    words.every((word) => normalize(value).includes(word));
  return Response.json({
    products: items
      .filter((item) =>
        matches(
          loc(item.data.name, lang) +
            ' ' +
            item.data.name.tr +
            ' ' +
            item.data.sku,
        ),
      )
      .slice(0, 8)
      .map((item) => ({
        name: loc(item.data.name, lang),
        slug: item.slug,
        image: productPhotos(item.data.gallery,item.data.studio,item.data.lifestyle).all[0],
      })),
    categories: cats
      .filter((item) =>
        matches(loc(item.data.name, lang) + ' ' + item.data.name.tr),
      )
      .slice(0, 5)
      .map((item) => ({
        name: loc(item.data.name, lang),
        slug: item.slug,
        image: isLegacyPhotoPath(item.data.image.src) ? undefined : item.data.image,
      })),
  });
}
