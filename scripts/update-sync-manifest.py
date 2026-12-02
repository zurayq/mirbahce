from pathlib import Path
p=Path('scripts/sync-curated-progress.mjs'); lines=p.read_text(encoding='utf-8').splitlines()
for i,line in enumerate(lines):
 if line.strip().startswith('manifest.products ='):
  lines[i]="  manifest.products = products.map((p) => { const first = p.data.variants[0]; return ({slug:p.slug,id:p.id,category:p.category,variantCount:p.data.variants.length,variants:p.data.variants.map((v)=>({id:v.id,name:v.name,studio:v.gallery?.[0]?.src||'',lifestyle:v.lifestyle?.src||'',sourceFilename:v.sourceFilename||'',sourcePage:v.sourcePage??null,code:v.code||v.sku||''})),price:p.price,discount:p.discount_price,priceVisible:Boolean(p.price_visible),source:first?.sourceFilename?{file:first.sourceFilename,page:first.sourcePage??null}:null}); });"
 if line.strip().startswith('manifest.selectedProducts ='):
  lines[i]="  manifest.selectedProducts = products.map((p) => { const first = p.data.variants[0]; return ({slug:p.slug,name:p.data.name,manufacturer:p.data.manufacturer||'',model:p.data.model||p.data.name.en,category:p.category,productCode:p.data.sku,source:first?.sourceFilename||'',sourcePage:first?.sourcePage??null,variantCount:p.data.variants.length,variants:p.data.variants.map((v)=>({id:v.id,name:v.name,hex:v.hex,studio:v.gallery?.[0]?.src||'',lifestyle:v.lifestyle?.src||'',sourceFilename:v.sourceFilename||'',sourcePage:v.sourcePage??null,code:v.code||v.sku||''})),price:p.price,stock:null}); });"
p.write_text('\n'.join(lines)+'\n',encoding='utf-8')
