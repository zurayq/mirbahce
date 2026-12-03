import type { Asset } from './model';

function isCataloguePhoto(asset: Asset | null | undefined): asset is Asset {
  if (!asset?.src) return false;
  // Retain curated catalogue and owner-uploaded assets, not old WooCommerce imports.
  return !(/^\/seed\/[\da-f]{20}\.webp(?:$|\?)/i.test(asset.src) ||
    /^https?:\/\/(?:www\.)?mirbahce\.com\.tr\/wp-content\/uploads\//i.test(asset.src));
}
export function productPhotos(gallery: readonly (Asset | undefined)[], studio?: Asset, lifestyle?: Asset) {
  const reversedStill=isCataloguePhoto(lifestyle) && /\/studio\.[a-z]+(?:$|\?)/i.test(lifestyle.src) ? lifestyle : undefined;
  const photos=[studio,...gallery,reversedStill].filter(isCataloguePhoto);
  const scene=isCataloguePhoto(lifestyle) && !/\/studio\.[a-z]+(?:$|\?)/i.test(lifestyle.src) ? lifestyle
    : photos.find(asset=>/\/lifestyle\.[a-z]+(?:$|\?)/i.test(asset.src));
  const stills=photos.filter(asset=>asset.src!==scene?.src && !/\/lifestyle\.[a-z]+(?:$|\?)/i.test(asset.src));
  return {studio:stills[0],lifestyle:scene,all:[...new Map([...stills,...(scene?[scene]:[])].map(photo=>[photo.src,photo])).values()]};
}
