from PIL import Image
from pathlib import Path
import json,numpy as np,cv2
BASE=Path('.runtime/catalogue-review'); SRC=Path(r'C:\Users\abdul\.codex\generated_images\01a22ed3-2719-7853-b9a1-f4075824632d'); OUT=Path('public')
files=sorted(SRC.glob('exec-*.png'),key=lambda p:p.stat().st_mtime)
products=json.load(open(BASE/'products.json',encoding='utf-8'))
# Generated source batches, based on the retained visual sheets and original image pairs.
ranges={
'zara-chair':range(14,30),'venus-armchair':range(30,46),'zeugma-90x150-glass-set':range(46,56),'garda-3-1-1-sofa-set':range(58,74),'miami-sun-lounger':range(74,76),'pm311-folding-table':range(76,84),'pm307-premium-table':range(84,92),'nara-swing':range(92,94),'spw-a040-swing':range(238,240),'burgundy-garden-parasol':range(96,98),'blue-pop-up-gazebo':range(98,100),'bambu-bm702-glass-set':range(100,110),'bambu-bm701-set':range(114,124),'regnum-six-seat-set':range(126,134),'regnum-four-seat-set':range(134,142),'tokyo-set-spg-t035':range(142,144),'capri-set-spg-c035':range(144,146),'alaska-sofa-set-spg-a060':range(146,148),'aydin-sofa-set-spg-a035':range(148,150),'hawai-sofa-set-spg-h035':range(150,152),'milano-armchair-mk1002':range(152,164),'roma-armchair-pk303':range(164,176),'rambo-chair-spc-r080':range(176,186),'amasya-sofa-set-spg-a050':range(186,188),'florya-chair-spc-f028':range(188,198),'pm309-folding-table':range(198,212),'atlantis-dining-set':range(212,214),'screening-shelter':range(214,216),'privacy-enclosure-tent':range(216,218),'three-bay-event-canopy':range(218,220),'hilton-chair-spc-h018':range(220,230),'linar-lounge-set-spg-a066':range(230,232),'cobra-sofa-set-spg-c020':range(232,234),'napoli-sofa-set-spg-n030':range(234,238),'sultana-garden-swing-spw-s020':range(238,240),'jamaica-sofa-set':range(240,246)}
# Product's source images are prepared as thumbnails once; studio matching focuses on the product silhouette.
def thumb(im,kind):
 im=im.convert('RGBA'); bg=Image.new('RGBA',im.size,'white'); bg.alpha_composite(im); im=bg.convert('RGB')
 if kind=='studio':
  a=np.asarray(im); mask=a.min(axis=2)<245; ys,xs=np.where(mask)
  if len(xs): im=im.crop((max(0,int(xs.min())-4),max(0,int(ys.min())-4),min(im.width,int(xs.max())+5),min(im.height,int(ys.max())+5)))
 else:
  w,h=im.size; s=min(w,h); im=im.crop(((w-s)//2,(h-s)//2,(w+s)//2,(h+s)//2))
 im=im.resize((128,128),Image.Resampling.LANCZOS)
 return cv2.cvtColor(np.asarray(im),cv2.COLOR_RGB2GRAY).astype(np.float32)
cache={k:np.stack([thumb(Image.open(files[j]),k) for j in range(len(files))]) for k in ('studio','lifestyle')}
manifest={'method':'matched original generated PNG against retained labeled product contact sheets; grouped by catalogue product','restored':[],'already_present':[],'unmatched':[]}
row_index=0
for prod in products:
 data=prod['data'] if isinstance(prod['data'],dict) else json.loads(prod['data']); slug=prod['slug']; pool=list(ranges.get(slug,[]))
 for variant in data.get('variants',[]):
  paths=[('studio',variant.get('gallery',[{}])[0].get('src')),('lifestyle',variant.get('lifestyle',{}).get('src'))]
  for kind,rel in paths:
   i=row_index*2+(0 if kind=='studio' else 1); page=i//28+1; row=(i//2)%14
   if not rel: manifest['unmatched'].append({'product':slug,'variant':variant.get('id'),'kind':kind,'reason':'no path'}); continue
   dest=OUT/rel.lstrip('/')
   if dest.exists(): manifest['already_present'].append(rel); continue
   if not pool:
    manifest['unmatched'].append({'product':slug,'variant':variant.get('id'),'kind':kind,'reason':'no product source pool'}); continue
   sheet=Image.open(BASE/f'assets-contact-{page:02d}.jpg').convert('RGB')
   box=(0,row*165,420,row*165+135) if kind=='studio' else (552,row*165,687,row*165+135)
   target=thumb(sheet.crop(box),kind); ids=np.array(pool,dtype=int); scores=np.mean((cache[kind][ids]-target)**2,axis=(1,2)); best=int(ids[int(np.argmin(scores))]); score=float(np.min(scores))
   try:
    dest.parent.mkdir(parents=True,exist_ok=True)
    im=Image.open(files[best]).convert('RGB'); im.save(dest,'WEBP',quality=91,method=6); Image.open(dest).verify()
    manifest['restored'].append({'product':slug,'variant':variant.get('id'),'kind':kind,'path':rel,'source':files[best].name,'visual_match_mse':round(score,2)})
   except Exception as e: manifest['unmatched'].append({'product':slug,'variant':variant.get('id'),'kind':kind,'path':rel,'error':str(e)})
  row_index+=1
(BASE/'recovered-assets.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding='utf-8')
print(json.dumps({'restored':len(manifest['restored']),'already_present':len(manifest['already_present']),'unmatched':len(manifest['unmatched']),'by_product':{}},ensure_ascii=False))
from collections import Counter
print('restored per product',dict(Counter(x['product'] for x in manifest['restored'])))
print('high visual distances',[(x['product'],x['variant'],x['kind'],x['visual_match_mse']) for x in manifest['restored'] if x['visual_match_mse']>1500][:50])
