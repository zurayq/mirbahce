import type { Asset } from './model';

export function isLegacyPhotoPath(src: string) {
  return /^\/seed\/(?:[\da-f]{20}\.webp|about\.webp)(?:$|\?)/i.test(src) ||
    /^https?:\/\/(?:www\.)?mirbahce\.com\.tr\/wp-content\/uploads\//i.test(src);
}
function isCataloguePhoto(asset: Asset | null | undefined): asset is Asset {
  return Boolean(asset?.src && !isLegacyPhotoPath(asset.src));
}
export function productPhotos(gallery: readonly (Asset | undefined)[], studio?: Asset, lifestyle?: Asset) {
  const reversedStill=isCataloguePhoto(lifestyle) && /\/studio\.[a-z]+(?:$|\?)/i.test(lifestyle.src) ? lifestyle : undefined;
  const photos=[studio,...gallery,reversedStill].filter(isCataloguePhoto);
  const scene=isCataloguePhoto(lifestyle) && !/\/studio\.[a-z]+(?:$|\?)/i.test(lifestyle.src) ? lifestyle
    : photos.find(asset=>/\/lifestyle\.[a-z]+(?:$|\?)/i.test(asset.src));
  const stills=photos.filter(asset=>asset.src!==scene?.src && !/\/lifestyle\.[a-z]+(?:$|\?)/i.test(asset.src));
  return {studio:stills[0],lifestyle:scene,all:[...new Map([...stills,...(scene?[scene]:[])].map(photo=>[photo.src,photo])).values()]};
}
