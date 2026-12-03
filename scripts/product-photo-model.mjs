import assert from 'node:assert/strict';
import { isLegacyPhotoPath, productPhotos } from '../src/lib/product-photos.ts';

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
