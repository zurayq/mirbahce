import type { Asset, Product } from './model';

const catalogueRoot = '/assets/catalogue-staging/';
const reversedPairs = [
  ['alaska-sofa-set-spg-a060/brown-cream', 'alaska-sofa-set-spg-a060/brown-cream-reviewed'],
  ['tokyo-set/ivory-teak', 'tokyo-set/ivory-teak-reviewed'],
  ['hawai-sofa-set-spg-h035/tan-cream', 'hawai-sofa-set-spg-h035/tan-cream-reviewed'],
] as const;

// The shipped WebPs for these three sets have their roles reversed inside the
// files. New paths also bypass stale, optimized copies from earlier builds.
const revisedPaths = new Map<string, string>(reversedPairs.flatMap(([before, after]) => [
  [catalogueRoot + before + '/studio.webp', catalogueRoot + after + '/lifestyle.webp'],
  [catalogueRoot + before + '/lifestyle.webp', catalogueRoot + after + '/studio.webp'],
]));
revisedPaths.set(catalogueRoot + 'blue-pop-up-gazebo/blue/studio.webp',
  catalogueRoot + 'blue-pop-up-gazebo/blue-cutout/studio.webp');

export function isLegacyPhotoPath(src: string) {
  return /^\/seed\/(?:[\da-f]{20}\.webp|about\.webp|category-[a-z0-9-]+\.webp)(?:$|\?)/i.test(src) ||
    /^https?:\/\/(?:www\.)?mirbahce\.com\.tr\/wp-content\/uploads\//i.test(src);
}
function isCataloguePhoto(asset: Asset | null | undefined): asset is Asset {
  return Boolean(asset?.src && !isLegacyPhotoPath(asset.src));
}
const studioFile = /\/studio\.[a-z]+(?:$|\?)/i;
const lifestyleFile = /\/lifestyle\.[a-z]+(?:$|\?)/i;
const revised = (asset: Asset) => {
  const src = revisedPaths.get(asset.src);
  return src ? { ...asset, src } : asset;
};
const unique = (assets: Asset[]) => [...new Map(assets.map(photo => [photo.src, photo])).values()];

export function productPhotos(gallery: readonly (Asset | undefined)[], studio?: Asset, lifestyle?: Asset) {
  const explicitScene = isCataloguePhoto(lifestyle) ? revised(lifestyle) : undefined;
  const photos = [studio, ...gallery, lifestyle].filter(isCataloguePhoto).map(revised);
  const scene = explicitScene && !studioFile.test(explicitScene.src)
    ? explicitScene : photos.find(asset => lifestyleFile.test(asset.src));
  const stills = photos.filter(asset => asset.src !== scene?.src && !lifestyleFile.test(asset.src));
  return { studio: stills[0], lifestyle: scene, all: unique([...stills, ...(scene ? [scene] : [])]) };
}

type ProductMedia = Pick<Product['data'], 'gallery' | 'studio' | 'lifestyle' | 'variants'>;

// A catalogue card may store its studio cover at product level but the
// companion lifestyle shot only on the same-colour variant.
export function productCoverPhotos(data: ProductMedia) {
  const cover = productPhotos(data.gallery, data.studio, data.lifestyle);
  const options = data.variants.filter(variant => variant.published !== false)
    .map(variant => productPhotos(variant.gallery ?? [], undefined, variant.lifestyle));
  if (!cover.studio) {
    const first = options.find(option => option.studio);
    return first ?? cover;
  }
  if (cover.lifestyle) return cover;
  const match = options.find(option => option.studio?.src === cover.studio?.src && option.lifestyle);
  const lifestyle = match?.lifestyle;
  return lifestyle ? { ...cover, lifestyle, all: unique([...cover.all, lifestyle]) } : cover;
}

// Existing databases and the catalogue seed can still contain the previous
// paths. Normalize only reviewed images; leave owner uploads and other data
// alone. The admin editor then reads the corrected roles too.
export function normalizeReviewedProductMedia(data: Product['data']): Product['data'] {
  const needsReview = (images: (Asset | undefined)[]) =>
    images.some(image => image && revisedPaths.has(image.src));
  let result = data;
  if (needsReview([data.studio, data.lifestyle, ...data.gallery])) {
    const photos = productPhotos(data.gallery, data.studio, data.lifestyle);
    result = { ...result, studio: photos.studio, lifestyle: photos.lifestyle,
      gallery: photos.all.filter(photo => photo.src !== photos.lifestyle?.src) };
  }
  if (data.variants.some(item => needsReview([item.lifestyle, ...(item.gallery ?? [])]))) {
    result = { ...result, variants: data.variants.map(item => {
      if (!needsReview([item.lifestyle, ...(item.gallery ?? [])])) return item;
      const photos = productPhotos(item.gallery ?? [], undefined, item.lifestyle);
      return { ...item, lifestyle: photos.lifestyle,
        gallery: photos.all.filter(photo => photo.src !== photos.lifestyle?.src) };
    }) };
  }
  return result;
}
