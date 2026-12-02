import mysql from 'mysql2/promise';
import nextEnv from '@next/env';
import { readFile, writeFile } from 'node:fs/promises';

nextEnv.loadEnvConfig(process.cwd(), true);
const db = await mysql.createConnection({host:process.env.DB_HOST||'127.0.0.1',port:Number(process.env.DB_PORT||3306),user:process.env.DB_USER,password:process.env.DB_PASSWORD,database:process.env.DB_NAME,charset:'utf8mb4'});
try {
  const [rows] = await db.execute("SELECT p.id,p.slug,p.category_id,p.status,p.featured,p.price,p.discount_price,p.price_visible,p.data,c.slug AS category FROM products p LEFT JOIN categories c ON c.id=p.category_id ORDER BY p.created_at,p.slug");
  const products = rows.map((row) => ({...row,data:typeof row.data==='string'?JSON.parse(row.data):row.data}));
  const manifestPath = '.runtime/catalogue-review/progress.json';
  const manifest = JSON.parse((await readFile(manifestPath,'utf8')).replace(/^\uFEFF/,''));
  manifest.products = products.map((p) => { const first = p.data.variants[0]; return ({slug:p.slug,id:p.id,category:p.category,variantCount:p.data.variants.length,variants:p.data.variants.map((v)=>({id:v.id,name:v.name,studio:v.gallery?.[0]?.src||'',lifestyle:v.lifestyle?.src||'',sourceFilename:v.sourceFilename||'',sourcePage:v.sourcePage??null,code:v.code||v.sku||''})),price:p.price,discount:p.discount_price,priceVisible:Boolean(p.price_visible),source:first?.sourceFilename?{file:first.sourceFilename,page:first.sourcePage??null}:null}); });
  manifest.selectedProducts = products.map((p) => { const first = p.data.variants[0]; return ({slug:p.slug,name:p.data.name,manufacturer:p.data.manufacturer||'',model:p.data.model||p.data.name.en,category:p.category,productCode:p.data.sku,source:first?.sourceFilename||'',sourcePage:first?.sourcePage??null,variantCount:p.data.variants.length,variants:p.data.variants.map((v)=>({id:v.id,name:v.name,hex:v.hex,studio:v.gallery?.[0]?.src||'',lifestyle:v.lifestyle?.src||'',sourceFilename:v.sourceFilename||'',sourcePage:v.sourcePage??null,code:v.code||v.sku||''})),price:p.price,stock:null}); });
  manifest.completedCount = products.length;
  manifest.lastCompletedSlug = products.at(-1)?.slug || null;
  await writeFile(manifestPath,JSON.stringify(manifest,null,2),'utf8');
  await writeFile('.runtime/catalogue-review/products.json',JSON.stringify(products,null,2),'utf8');
  const quote=(v)=>`"${String(v??'').replaceAll('"','""')}"`;
  const lines=['slug,product_code,category,source_file,source_page,name_tr,name_en,name_ar,name_ru,description_tr,description_en,description_ar,description_ru,specifications_json,variants_json,studio_image,lifestyle_image,variant_count,price,stock'];
  for (const p of products) { const v=p.data.variants; const first=v[0]; lines.push([p.slug,p.data.sku,p.category,first?.sourceFilename||'',first?.sourcePage??'',p.data.name.tr,p.data.name.en,p.data.name.ar,p.data.name.ru,p.data.description.tr,p.data.description.en,p.data.description.ar,p.data.description.ru,JSON.stringify(p.data.specs),JSON.stringify(v),p.data.studio?.src||p.data.gallery?.[0]?.src||'',p.data.lifestyle?.src||'',v.length,p.price??'',''].map(quote).join(',')); }
  await writeFile('.runtime/catalogue-review/products.csv',lines.join('\r\n'),'utf8');
  console.log(JSON.stringify({completedCount:products.length,slugs:products.map(p=>p.slug)}));
} finally { await db.end(); }
