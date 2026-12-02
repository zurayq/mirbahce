import { readFile, writeFile } from 'node:fs/promises';
const p=JSON.parse(await readFile('.runtime/catalogue-review/regnum-six-seat-set.json','utf8'));
const maps={
 tr:{name:"Regnum 6'lı Bahçe Seti",desc:'Regnum altı kişilik dış mekan seti: dikdörtgen masa ve altı yatay çıtalı sandalye. Dört renk kombinasyonu katalogda belgelenmiştir.',short:'Dikdörtgen masa ve altı yatay çıtalı sandalyeden oluşur.',chairs:'6 adet',color:'4 katalog kombinasyonu',source:'Novussi katalog.pdf, sayfa 11',title:"Regnum 6'lı Bahçe Seti",seo:'Regnum 6 kişilik masa ve sandalye seti.',prefix:'Regnum 6\'lı bahçe seti'},
 en:{name:'Regnum 6-Seat Garden Set',desc:'Regnum six-seat outdoor set with a rectangular table and six horizontally slatted chairs. Four colour combinations are documented in the catalogue.',short:'Rectangular table and six horizontally slatted chairs.',chairs:'6 pcs',color:'4 catalogue combinations',source:'Novussi katalog.pdf, page 11',title:'Regnum 6-Seat Garden Set',seo:'Regnum six-seat outdoor dining set.',prefix:'Regnum six-seat garden set'},
 ar:{name:'طقم حديقة Regnum لستة مقاعد',desc:'طقم Regnum خارجي لستة أشخاص، يتكون من طاولة مستطيلة وستة كراسٍ بشرائح أفقية. الألوان الأربعة موثقة في الكتالوج.',short:'طاولة مستطيلة وستة كراسٍ بشرائح أفقية.',chairs:'6 قطع',color:'4 تركيبات موثقة',source:'Novussi katalog.pdf، الصفحة 11',title:'طقم حديقة Regnum لستة مقاعد',seo:'طقم طعام خارجي Regnum لستة أشخاص.',prefix:'طقم حديقة Regnum لستة مقاعد'},
 ru:{name:'Садовый комплект Regnum на 6 мест',desc:'Уличный комплект Regnum на шесть мест: прямоугольный стол и шесть стульев с горизонтальными планками. В каталоге указаны четыре цветовые комбинации.',short:'Прямоугольный стол и шесть стульев с горизонтальными планками.',chairs:'6 шт.',color:'4 комбинации по каталогу',source:'Novussi katalog.pdf, страница 11',title:'Садовый комплект Regnum на 6 мест',seo:'Уличный обеденный комплект Regnum на шесть мест.',prefix:'Садовый комплект Regnum на шесть мест'}
};
const labels={product:{tr:'Количество стульев',en:'Chair quantity'}};
const specLabels={
 tr:['Sandalye adedi','Renk seçenekleri','Katalog kaynağı'],en:['Chair quantity','Colour options','Catalogue source'],ar:['عدد الكراسي','خيارات الألوان','مصدر الكتالوج'],ru:['Количество стульев','Варианты расцветки','Источник каталога']
};
for(const lang of ['tr','en','ar','ru']){
 const m=maps[lang];p.data.name[lang]=m.name;p.data.description[lang]=m.desc;p.data.short[lang]=m.short;p.data.seo.title[lang]=m.title;p.data.seo.description[lang]=m.seo;
 for(const [i,s] of p.data.specs.entries()){s.label[lang]=specLabels[lang][i];s.value[lang]=i===0?m.chairs:i===1?m.color:m.source;}
}
const variantNames={
 'white-ivory':{tr:'Beyaz / Fildişi',en:'White / Ivory',ar:'أبيض / عاجي',ru:'Белый / цвет слоновой кости'},
 'cappuccino-desert-brown':{tr:'Kapuçino / Çöl Kahve',en:'Cappuccino / Desert Brown',ar:'كابتشينو / بني صحراوي',ru:'Капучино / пустынно-коричневый'},
 'brown-cappuccino':{tr:'Kahve / Kapuçino',en:'Brown / Cappuccino',ar:'بني / كابتشينو',ru:'Коричневый / капучино'},
 'desert-brown-cappuccino':{tr:'Çöl Kahve / Kapuçino',en:'Desert Brown / Cappuccino',ar:'بني صحراوي / كابتشينو',ru:'Пустынно-коричневый / капучино'}
};
const hex={'white-ivory':'#EFECE2','cappuccino-desert-brown':'#C1AA91','brown-cappuccino':'#6C4D3E','desert-brown-cappuccino':'#8A6B53'};
for(const v of p.data.variants){v.name=variantNames[v.id];v.hex=hex[v.id];const alt={};for(const lang of ['tr','en','ar','ru'])alt[lang]=`${maps[lang].prefix}, ${variantNames[v.id][lang]}`;v.gallery[0].alt=alt;v.lifestyle.alt=alt;}
await writeFile('.runtime/catalogue-review/regnum-six-seat-set.json',JSON.stringify(p,null,2),'utf8');
const q=structuredClone(p);q.slug='regnum-four-seat-set';q.featured=false;q.data.name={tr:"Regnum 4'lü Bahçe Seti",en:'Regnum 4-Seat Garden Set',ar:'طقم حديقة Regnum لأربعة مقاعد',ru:'Садовый комплект Regnum на 4 места'};
const desc={tr:'Regnum dört kişilik dış mekan seti: dikdörtgen masa ve dört yatay çıtalı sandalye. Katalogda dört renk kombinasyonu belgelenmiştir.',en:'Regnum four-seat outdoor set with a rectangular table and four horizontally slatted chairs. Four colour combinations are documented in the catalogue.',ar:'طقم Regnum خارجي لأربعة أشخاص: طاولة مستطيلة وأربعة كراسٍ بشرائح أفقية. أربعة تركيبات ألوان موثقة في الكتالوج.',ru:'Уличный комплект Regnum на четыре места: прямоугольный стол и четыре стула с горизонтальными планками. В каталоге указаны четыре комбинации цветов.'};
const short={tr:'Dikdörtgen masa ve dört yatay çıtalı sandalyeden oluşur.',en:'Rectangular table and four horizontally slatted chairs.',ar:'طاولة مستطيلة وأربعة كراسٍ بشرائح أفقية.',ru:'Прямоугольный стол и четыре стула с горизонтальными планками.'};
const title=q.data.name;const seo={tr:'Regnum dört kişilik masa sandalye seti.',en:'Regnum four-seat outdoor dining set.',ar:'طقم طعام خارجي Regnum لأربعة أشخاص.',ru:'Уличный обеденный комплект Regnum на четыре места.'};
for(const l of ['tr','en','ar','ru']){q.data.description[l]=desc[l];q.data.short[l]=short[l];q.data.seo.title[l]=title[l];q.data.seo.description[l]=seo[l];for(const [i,s] of q.data.specs.entries()){if(i===0)s.value[l]=l==='tr'?'4 adet':l==='en'?'4 pcs':l==='ar'?'4 قطع':'4 шт.';if(i===2)s.value[l]=l==='tr'?'Novussi katalog.pdf, sayfa 11':l==='en'?'Novussi katalog.pdf, page 11':l==='ar'?'Novussi katalog.pdf، الصفحة 11':'Novussi katalog.pdf, страница 11';}}
q.data.specs[0].label={tr:'Sandalye adedi',en:'Chair quantity',ar:'عدد الكراسي',ru:'Количество стульев'};q.data.specs[1].label={tr:'Renk seçenekleri',en:'Colour options',ar:'خيارات الألوان',ru:'Варианты расцветки'};q.data.specs[2].label={tr:'Katalog kaynağı',en:'Catalogue source',ar:'مصدر الكتالوج',ru:'Источник каталога'};q.data.specs[1].value={tr:'4 katalog kombinasyonu',en:'4 catalogue combinations',ar:'4 تركيبات موثقة',ru:'4 комбинации по каталогу'};q.data.sku='';q.data.seo.image='/assets/catalogue-staging/regnum-four-seat-set/white-ivory/studio.webp';
for(const v of q.data.variants){const base=`/assets/catalogue-staging/regnum-four-seat-set/${v.id}`;v.sourceFilename='Novussi katalog.pdf';v.sourcePage=11;v.gallery=[{src:`${base}/studio.webp`,alt:v.gallery[0].alt}];v.lifestyle={src:`${base}/lifestyle.webp`,alt:v.name};}
q.data.gallery=[{src:'/assets/catalogue-staging/regnum-four-seat-set/white-ivory/studio.webp',alt:q.data.variants[0].gallery[0].alt}];
await writeFile('.runtime/catalogue-review/regnum-four-seat-set.json',JSON.stringify(q,null,2),'utf8');
console.log('Corrected UTF-8 staging for both Regnum configurations');
