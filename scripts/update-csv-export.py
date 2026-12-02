from pathlib import Path
p=Path('scripts/sync-curated-progress.mjs');lines=p.read_text(encoding='utf-8').splitlines()
for i,line in enumerate(lines):
 if line.strip().startswith('const lines='):
  lines[i]="  const lines=['slug,product_code,category,source_file,source_page,name_tr,name_en,name_ar,name_ru,description_tr,description_en,description_ar,description_ru,specifications_json,variants_json,studio_image,lifestyle_image,variant_count,price,stock'];"
 if line.strip().startswith('for (const p of products) lines.push('):
  lines[i]="  for (const p of products) { const v=p.data.variants; const first=v[0]; lines.push([p.slug,p.data.sku,p.category,first?.sourceFilename||'',first?.sourcePage??'',p.data.name.tr,p.data.name.en,p.data.name.ar,p.data.name.ru,p.data.description.tr,p.data.description.en,p.data.description.ar,p.data.description.ru,JSON.stringify(p.data.specs),JSON.stringify(v),p.data.studio?.src||p.data.gallery?.[0]?.src||'',p.data.lifestyle?.src||'',v.length,p.price??'',''].map(quote).join(',')); }"
p.write_text('\n'.join(lines)+'\n',encoding='utf-8')
