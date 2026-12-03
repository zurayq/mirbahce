import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdir } from 'node:fs/promises';
import { chromium, request } from '@playwright/test';
import mysql from 'mysql2/promise';

const env=process.env;
if (!/^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(env.APP_ORIGIN ?? '') ||
    !/^(localhost|127\.0\.0\.1)$/.test(env.DB_HOST ?? '') || !/^mirbahce_(qa|preview)(?:_\w+)?$/.test(env.DB_NAME ?? '') ||
    !/^qa@.+\.invalid$/.test(env.MIRBAHCE_TEST_EMAIL ?? '') || !/^(localhost|127\.0\.0\.1)$/.test(env.SMTP_HOST ?? '')) {
  throw new Error('This regression suite is only safe on a disposable Mirbahçe preview database and SMTP sink.');
}
const origin=env.APP_ORIGIN;
const dir='.runtime/screens';
await mkdir(dir,{recursive:true});
const db=await mysql.createConnection({host:env.DB_HOST,port:Number(env.DB_PORT),database:env.DB_NAME,user:env.DB_USER,password:env.DB_PASSWORD});
const guest=await request.newContext({baseURL:origin,extraHTTPHeaders:{Origin:origin}});
const admin=await request.newContext({baseURL:origin,extraHTTPHeaders:{Origin:origin}});
let browser;
const pass=(label,test)=>{assert.ok(test,label);console.log('PASS',label);};
const data=async (r,status)=>{const txt=await r.text();assert.equal(r.status(),status,txt.slice(0,500));return JSON.parse(txt);};
const qty=async (p,v)=>(await db.execute('SELECT quantity FROM inventory WHERE product_id=? AND variant=?',[p,v]))[0][0]?.quantity;
try {
  browser=await chromium.launch({executablePath:env.MIRBAHCE_TEST_CHROME||undefined,args:['--no-sandbox']});
  const phone=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  const desktop=await browser.newPage({viewport:{width:1440,height:1040}});
  const region=await phone.goto(origin+'/en',{waitUntil:'networkidle'});
  pass('English storefront returns 200',region.ok());
  pass('Only one shop by category section and no duplicate tiles',await phone.locator('#shop-category-heading').count()===1&&await phone.locator('.mb-category-main .category-grid').count()===0);
  const mobileTrack=await phone.locator('.mb-category-main .mb-shortcut-grid').evaluate(e=>({overflow:getComputedStyle(e).overflowX,dir:getComputedStyle(e).gridAutoFlow,width:e.clientWidth,scroll:e.scrollWidth,items:e.children.length}));
  console.log('Category mobile layout',JSON.stringify(mobileTrack));
  pass('Mobile category track is horizontally scrollable',mobileTrack.dir==='column'&&mobileTrack.overflow==='auto'&&(mobileTrack.items<4||mobileTrack.scroll>mobileTrack.width));
  pass('Footer signature is consistent',await phone.locator('.footer-bottom small').innerText()==='Made with love by URAR Space');
  await phone.screenshot({path:dir+'/mirbahce-home-mobile.png'});
  await desktop.goto(origin+'/en',{waitUntil:'networkidle'});
  await desktop.screenshot({path:dir+'/mirbahce-home-desktop.png'});
  const tent='/en/urun/blue-pop-up-gazebo?variant=blue';
  pass('Blue gazebo product returns 200',(await phone.goto(origin+tent,{waitUntil:'networkidle'})).ok());
  pass('Localized product canonical is stable across a variant selection',await phone.locator('link[rel=canonical]').getAttribute('href')===origin+'/en/urun/blue-pop-up-gazebo');
  pass('One floating WhatsApp plus a separate order CTA',await phone.locator('.floating-whatsapp-link').count()===1&&await phone.getByRole('link',{name:'Order on WhatsApp'}).count()===1);
  pass('Tent customization text is visible',(await phone.locator('.product-lede').innerText()).includes('any design and color'));
  pass('Product source engineering fields removed',!(await phone.locator('.product-information-clean').innerText()).match(/source photograph|catalogue source|\.pdf/i));
  const wa=phone.getByRole('link',{name:'Order on WhatsApp'});
  const draft=new URL(await wa.getAttribute('href')).searchParams.get('text');
  pass('WhatsApp draft includes name, color and selected quantity',draft?.includes('I’d like to order')&&draft?.includes('1 ×')&&draft?.includes('Pop-up Gazebo')&&/blue/i.test(draft));
  const gallery=await phone.locator('.product-detail img').evaluateAll(images=>images.map(img=>decodeURIComponent(img.getAttribute('src')??'')));
  const studio=gallery.findIndex(p=>p.includes('/blue/studio.webp'));const lifestyle=gallery.findIndex(p=>p.includes('/blue/lifestyle.webp'));
  pass('Blue studio image comes before lifestyle',studio>=0&&lifestyle>studio);
  pass('Blue studio cutout is served',(await guest.get('/assets/catalogue-staging/blue-pop-up-gazebo/blue/studio.webp')).ok());
  await phone.screenshot({path:dir+'/mirbahce-product-mobile.png'});
  await phone.getByRole('button',{name:/add to bag/i}).click();
  await phone.route('https://tile.openstreetmap.org/**',route=>route.fulfill({status:200,contentType:'image/png',body:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR4nGNgYAAAAAMAASsJTYQAAAAASUVORK5CYII=','base64')}));
  await phone.goto(origin+'/en/odeme',{waitUntil:'networkidle'});
  await phone.screenshot({path:dir+'/mirbahce-checkout-mobile.png'});
  pass('Contact details come before payment controls',await phone.locator('input[name=name]').evaluate(el=>Boolean(el.compareDocumentPosition(document.querySelector('input[name="method-choice"]')) & Node.DOCUMENT_POSITION_FOLLOWING)));
  pass('Only the review action appears before reviewing',await phone.getByRole('button',{name:'Review order'}).isVisible()&&await phone.getByRole('button',{name:'Place order'}).count()===0);
  const addressField=phone.locator('textarea[name=address]');
  pass('Pickup shows an explicitly optional address',await phone.getByLabel('Street address (Optional)',{exact:true}).isVisible() && await addressField.getAttribute('required')===null);
  pass('Pickup map is hidden when address is blank',await phone.locator('.checkout-map').count()===0);
  await addressField.fill('Pickup preview address');
  await phone.getByRole('region',{name:'Location pin (optional)'}).waitFor();
  pass('Pickup map appears when address is entered',await phone.locator('.checkout-map').isVisible());
  await addressField.clear();
  await phone.locator('.checkout-map').waitFor({state:'detached'});
  pass('Clearing the pickup address hides the map',await phone.locator('.checkout-map').count()===0);
  await phone.getByText('Pay on delivery',{exact:true}).click();
  pass('Delivery shows a required address',await phone.getByLabel('Street address (Required)',{exact:true}).isVisible() && await addressField.getAttribute('required')!==null);
  pass('Delivery map stays hidden before typing',await phone.locator('.checkout-map').count()===0);
  await phone.locator('select[name=region]').count().then(async n=>{if(n)await phone.locator('select[name=region]').selectOption('Ankara');});
  await phone.locator('textarea[name=address]').fill('Preview street 10');
  await phone.getByRole('region',{name:'Delivery pin (optional)'}).waitFor();
  if (env.NEXT_PUBLIC_DELIVERY_SEARCH_URL) {
    await phone.route(env.NEXT_PUBLIC_DELIVERY_SEARCH_URL+'**',route=>route.fulfill({json:{features:[
      {geometry:{coordinates:[32.8597,39.9334]},properties:{name:'Preview Address Result',city:'Ankara'}},
    ]}}));
    await phone.getByRole('button',{name:'Find address on map'}).click();
    await phone.getByRole('button',{name:'Preview Address Result, Ankara'}).click();
    pass('Opt-in address lookup can set a matching pin',await phone.getByRole('button',{name:'Remove pin'}).isVisible());
  } else {
    await phone.getByRole('button',{name:'Use map center'}).click();
  }
  pass('Delivery map can set and display a pin',await phone.getByRole('button',{name:'Remove pin'}).isVisible());
  await phone.screenshot({path:dir+'/mirbahce-checkout-pin-test.png'});
  await data(await admin.post('/api/admin/login',{data:{email:env.MIRBAHCE_TEST_EMAIL,password:env.MIRBAHCE_TEST_PASSWORD}}),200);
  const auth=await admin.storageState();
  const adminPage=await browser.newPage({storageState:auth,viewport:{width:390,height:844},isMobile:true,hasTouch:true});
  await adminPage.goto(origin+'/admin',{waitUntil:'networkidle'});
  pass('Admin mobile dashboard and add product action load',await adminPage.getByRole('heading',{name:'Genel Bakış'}).isVisible()&&await adminPage.getByRole('link',{name:'Ürün ekle'}).isVisible());
  await adminPage.screenshot({path:dir+'/mirbahce-admin-mobile.png'});
  await adminPage.getByRole('button',{name:'Yönetim menüsü'}).click();
  pass('Admin mobile menu opens directly to everyday tools',await adminPage.getByRole('link',{name:'Fiyat ve Stok',exact:true}).isVisible()&&await adminPage.locator('.studio-mobile').getByText('Diğer araçlar',{exact:true}).isVisible());
  for(const [path,title] of [['urunler','Ürünler'],['kategoriler','Kategoriler'],['stok','Fiyat ve Stok'],['siparisler','Siparişler'],['ayarlar','Ayarlar']]){
    await adminPage.goto(origin+'/admin/'+path,{waitUntil:'networkidle'});
    pass('Admin mobile '+title+' screen',await adminPage.getByRole('heading',{name:title,exact:true,level:1}).isVisible());
  }

  await adminPage.goto(origin+'/admin/urunler',{waitUntil:'networkidle'});
  await adminPage.locator('main a[href^="/admin/urunler/"]:not([href$="/yeni"])').first().click();
  await adminPage.getByRole('button',{name:'Renkler',exact:true}).click();
  pass('Product editor opens the separate color panel',await adminPage.locator('[data-panel=variants]').isVisible());
  await adminPage.getByRole('button',{name:'Fiyat ve Stok',exact:true}).click();
  pass('Product editor exposes price and stock as a separate step',await adminPage.locator('[data-panel=price]').first().isVisible());
  await adminPage.goto(origin+'/admin/kategoriler',{waitUntil:'networkidle'});
  await adminPage.locator('main a[href^="/admin/kategoriler/"]:not([href$="/yeni"])').first().click();
  await adminPage.getByRole('heading',{name:'Kategori bilgileri'}).waitFor({state:'visible',timeout:8000});
  pass('An existing category can be opened for editing',await adminPage.getByRole('button',{name:'Kaydet',exact:true}).first().isVisible());
  await adminPage.goto(origin+'/admin/stok',{waitUntil:'networkidle'});
  pass('Inventory search and advanced bulk tools stay separate',await adminPage.getByRole('textbox',{name:'Ürün, kod veya renk ara'}).isVisible()&&await adminPage.locator('.studio-bulk-tools:not([open])').count()===1);
  await adminPage.screenshot({path:dir+'/mirbahce-stock-mobile.png'});
  pass('Staging robots excludes indexing',(await (await guest.get('/robots.txt')).text()).includes('Disallow: /'));
  const seoPage=await browser.newPage();
  await seoPage.goto(origin+'/en/urun/zara-chair',{waitUntil:'domcontentloaded'});
  await seoPage.waitForFunction(()=>Array.from(document.querySelectorAll('script[type="application/ld+json"]')).some(el=>el.textContent?.includes('ProductGroup')));
  const ld=(await seoPage.locator('script[type="application/ld+json"]').allTextContents()).map(JSON.parse);
  const group=ld.find(row=>row['@type']==='ProductGroup');
  pass('Product variants have canonical group markup and distinct URLs',
    group?.hasVariant?.length>=2 && new Set(group.hasVariant.map(item=>item.url)).size===group.hasVariant.length && group.url===origin+'/en/urun/zara-chair');
  pass('Demo prices are not emitted as structured offers',group.hasVariant.every(item=>!item.offers));
  await seoPage.goto(origin+'/en/urun/florya-chair-spc-f028',{waitUntil:'networkidle'});
  const floryaSpecs=await seoPage.locator('.product-information-clean').innerText();
  pass('Catalogue filename is never exposed as a public specification',!floryaSpecs.match(/\.pdf|\bSource\b/i) && floryaSpecs.includes('Dimensions'));
  await seoPage.close();
  const [[sale]]=await db.query('SELECT data FROM commerce_settings WHERE id=1');
  const saleConfig=typeof sale.data==='string'?JSON.parse(sale.data):sale.data;
  await data(await admin.post('/api/admin/commerce',{data:{kind:'settings',value:{...saleConfig,emails:true}}}),200);
  const [[fixture]]=await db.execute("SELECT id FROM products WHERE slug='blue-pop-up-gazebo'");
  const id=fixture.id, variant='blue';
  const baseline=await qty(id,variant);assert.equal(baseline,1,'Start with fresh preview stock');
  const selection={locale:'en',method:'delivery',region:'Ankara',items:[{id,variant,quantity:1}]};
  const {review,noticeVersion}=await data(await guest.put('/api/checkout',{data:selection}),200);
  const input={...selection,id:randomUUID(),name:'Preview Customer',email:'shopper@example.invalid',phone:'5555555555',company:'',message:'',website:'',district:'Çankaya',address:'Preview street 10',pin:{lat:39.9334,lng:32.8597},acknowledge:true,privacyAcknowledged:true,noticeVersion,review};
  await data(await guest.post('/api/checkout',{data:{...input,address:''}}),400);
  pass('Server rejects missing delivery address',await qty(id,variant)===1);
  const saved=await data(await guest.post('/api/checkout',{data:input}),201);
  pass('Successful checkout reserves the final unit immediately',await qty(id,variant)===0);
  pass('Guest order page loads',(await guest.get(saved.path)).ok());
  const [[order]]=await db.execute('SELECT snapshot FROM commerce_orders WHERE id=?',[input.id]);
  const snapshot=typeof order.snapshot==='string'?JSON.parse(order.snapshot):order.snapshot;
  pass('Delivery pin is recorded only in private order data',snapshot.pin.lat===39.9334);
  assert.deepEqual(await data(await guest.post('/api/checkout',{data:input}),201),saved);
  pass('Retry is idempotent and checkout blocks overselling',(await guest.put('/api/checkout',{data:selection})).status()===409);
  const restock={product:id,variant,email:'restock@example.invalid',locale:'en'};
  await data(await guest.post('/api/restock',{data:restock}),201);
  await data(await guest.post('/api/restock',{data:{...restock,email:'RESTOCK@example.invalid'}}),201);
  const [[unique]]=await db.execute('SELECT COUNT(*) AS n FROM restock_alerts WHERE product_id=? AND variant=?',[id,variant]);
  pass('Repeat restock signup creates exactly one alert',Number(unique.n)===1);
  await phone.goto(origin+tent,{waitUntil:'networkidle'});
  pass('Sold-out product stays visible with an alert but cannot order',await phone.getByText('Notify me when it’s back',{exact:true}).isVisible()&&await phone.getByRole('button',{name:/add to bag/i}).count()===0&&await phone.getByRole('link',{name:'Order on WhatsApp'}).count()===0);
  const orderUpdate=(status)=>admin.post('/api/admin/commerce',{data:{kind:'order',id:input.id,status,paid:false,notes:''}});
  await data(await orderUpdate('accepted'),200);
  pass('Admin acceptance does not double-decrement stock',await qty(id,variant)===0);
  await data(await orderUpdate('cancelled'),200);
  pass('Admin cancellation restores the unit once',await qty(id,variant)===1);
  const cron=()=>guest.post('/api/maintenance/mail',{headers:{Authorization:'Bearer '+env.MAIL_CRON_SECRET}});
  const deliver=await data(await cron(),200);
  pass('Restock job sends one message to synthetic recipient',deliver.restock===1);
  const next=await data(await cron(),200);
  pass('Restock job does not resend the alert',next.restock===0);
  let confirmed=0;
  for(let i=0;i<12&&confirmed!==2;i++){
    const [[stats]]=await db.execute("SELECT COUNT(*) AS n FROM commerce_mail WHERE order_id=? AND event='pending' AND state='sent'",[input.id]);
    confirmed=Number(stats.n);
    if(confirmed!==2)await new Promise(r=>setTimeout(r,250));
  }
  pass('Customer and shop received order confirmations in the test SMTP sink',confirmed===2);
  const buyer=await browser.newPage({viewport:{width:430,height:920},isMobile:true,hasTouch:true});
  await buyer.goto(origin+tent,{waitUntil:'networkidle'});
  await buyer.getByRole('button',{name:/add to bag/i}).click();
  await buyer.evaluate(()=>{
    const basket=JSON.parse(localStorage.getItem('mirbahce:quote:v1')||'[]');
    if(basket.length!==1)throw new Error('QA basket must contain one real preview product');
    basket.push({...basket[0],id:'preview-quote-only',slug:'preview-quote-only',name:'Quote only QA entry',priceLabel:'',originalPriceLabel:''});
    localStorage.setItem('mirbahce:quote:v1',JSON.stringify(basket));
  });
  await buyer.reload({waitUntil:'networkidle'});
  await buyer.getByRole('button',{name:'Shopping cart'}).click();
  await buyer.getByRole('link',{name:'Checkout',exact:true}).click();
  pass('A quote-only item does not block priced checkout',!(await buyer.locator('.order-items').innerText()).includes('Quote only QA entry'));
  await buyer.locator('input[name=name]').fill('Browser Tester');
  await buyer.locator('input[name=phone]').fill('5555555555');
  await buyer.locator('input[name=email]').fill('browser@example.invalid');
  await buyer.getByRole('button',{name:'Review order'}).click();
  await buyer.getByRole('checkbox').check();
  await Promise.all([buyer.waitForURL('**/en/siparis/**'),buyer.getByRole('button',{name:'Place order'}).click()]);
  pass('Browser buyer completes checkout and reaches confirmation',buyer.url().includes('/en/siparis/'));
  pass('Completing checkout leaves quote-only basket items intact',await buyer.evaluate(()=>{
    const basket=JSON.parse(localStorage.getItem('mirbahce:quote:v1')||'[]');
    return basket.length===1 && basket[0].id==='preview-quote-only';
  }));
  const browserOrder=new URL(buyer.url()).pathname.split('/')[3];
  await data(await admin.post('/api/admin/commerce',{data:{kind:'order',id:browserOrder,status:'cancelled',paid:false,notes:''}}),200);
  await buyer.close();
  console.log('OVERNIGHT REGRESSION PASSED');
} finally {
  await browser?.close();
  await admin.dispose(); await guest.dispose(); await db.end();
}
