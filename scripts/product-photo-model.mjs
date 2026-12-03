import assert from 'node:assert/strict';
import { isLegacyPhotoPath, normalizeReviewedProductMedia, productCoverPhotos, productPhotos } from '../src/lib/product-photos.ts';

const alt={tr:'',en:'',ar:''};
const studio={src:'/assets/catalogue-staging/test/default/studio.webp',alt};
const lifestyle={src:'/assets/catalogue-staging/test/default/lifestyle.webp',alt};
const obsolete={src:'/seed/0020310ca6812e9b9739.webp',alt};
const other={src:'/media/owner-approved',alt};
assert.deepEqual(productPhotos([lifestyle,studio],undefined,lifestyle).all,[studio,lifestyle]);
assert.deepEqual(productPhotos([lifestyle],undefined,studio).all,[studio,lifestyle]);
assert.deepEqual(productPhotos([obsolete,other]).all,[other]);
assert.deepEqual(productPhotos([studio,studio],undefined,lifestyle).all,[studio,lifestyle]);
assert.deepEqual(productPhotos([],undefined,lifestyle).all,[lifestyle]);
console.log('PASS studio before lifestyle, including swapped fields');
console.log('PASS old imported images are excluded, editor photos retained');
console.log('PASS duplicate photos are removed and lifestyle-only galleries remain usable');

assert.ok(isLegacyPhotoPath('/seed/about.webp'));
assert.ok(isLegacyPhotoPath('https://mirbahce.com.tr/wp-content/uploads/old.webp'));
assert.ok(!isLegacyPhotoPath('/assets/catalogue-staging/test/default/studio.webp'));

const earlierScene = { ...studio, src: '/assets/catalogue-staging/tokyo-set/ivory-teak/studio.webp' };
const earlierStill = { ...studio, src: '/assets/catalogue-staging/tokyo-set/ivory-teak/lifestyle.webp' };
const corrected = productPhotos([earlierScene], earlierScene, earlierStill);
assert.match(corrected.studio.src, /ivory-teak-reviewed\/studio\.webp$/);
assert.match(corrected.lifestyle.src, /ivory-teak-reviewed\/lifestyle\.webp$/);
const historic = { studio: earlierScene, gallery: [earlierScene], lifestyle: earlierStill, variants: [{ gallery: [earlierScene], lifestyle: earlierStill }] };
const current = normalizeReviewedProductMedia(historic);
assert.deepEqual(current.studio, corrected.studio);
assert.deepEqual(current.variants[0].gallery, [corrected.studio]);
assert.equal(normalizeReviewedProductMedia(current), current);
assert.equal(historic.studio, earlierScene);
const matching = productCoverPhotos({ gallery: [studio], variants: [{ gallery: [studio], lifestyle }] });
assert.deepEqual(matching.all, [studio, lifestyle]);
const otherColour = { ...studio, src: '/assets/catalogue-staging/test/other/studio.webp' };
assert.equal(productCoverPhotos({ gallery: [studio], variants: [{ gallery: [otherColour], lifestyle }] }).lifestyle, undefined);
assert.equal(productCoverPhotos({ gallery: [studio], variants: [{ published: false, gallery: [studio], lifestyle }] }).lifestyle, undefined);
const legacyBlue = { ...studio, src: '/assets/catalogue-staging/blue-pop-up-gazebo/blue/studio.webp' };
assert.match(productPhotos([legacyBlue]).studio.src, /blue-cutout\/studio\.webp$/);
console.log('PASS reviewed files, cache-safe blue cutout, and default same-colour hover pair');

assert.ok(isLegacyPhotoPath('/seed/category-tabure.webp'));
assert.ok(!isLegacyPhotoPath('/assets/categories/shortcut-tabure.webp'));
