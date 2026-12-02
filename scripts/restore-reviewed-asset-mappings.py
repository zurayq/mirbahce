from PIL import Image
from pathlib import Path
import json,shutil
src=Path(r'C:\Users\abdul\.codex\generated_images\01a22ed3-2719-7853-b9a1-f4075824632d'); files=sorted(src.glob('exec-*.png'),key=lambda p:p.stat().st_mtime); review=Path('.runtime/catalogue-review'); products=json.load(open(review/'products.json',encoding='utf-8'))
maps={
'zara-chair':{'white':(17,16),'black':(23,24),'cappuccino':(18,19),'bright-brown':(22,21),'brown':(20,25),'anthracite':(26,29),'gold':(27,28)},
'venus-armchair':{'cappuccino':(30,31),'brown':(34,35),'teak':(37,33),'red':(32,38),'blue':(36,39),'yellow':(43,45),'orange':(41,42),'green':(44,40)},
'zeugma-90x150-glass-set':{'white':(47,48),'cappuccino':(49,50),'brown':(51,52),'black':(53,54),'anthracite':(55,56)},
'garda-3-1-1-sofa-set':{'cappuccino-grey':(57,58),'cappuccino-beige':(59,60),'desert-brown-grey':(61,62),'desert-brown-beige':(64,73),'anthracite-grey':(65,66),'anthracite-beige':(67,68),'white-grey':(69,70),'white-beige':(71,72)},
'miami-sun-lounger':{'white':(74,75)},
'pm311-folding-table':{'dark-green':(76,77),'white':(78,79),'brown':(80,81),'teak':(82,83)},
'pm307-premium-table':{'dark-green':(248,85),'white':(86,87),'brown':(88,89),'teak':(90,91)},
'nara-swing':{'taupe':(93,92)},'spw-a040-swing':{'standard':(94,95)},
'burgundy-garden-parasol':{'burgundy':(96,97)},'blue-pop-up-gazebo':{'blue':(98,99),'white-red':(124,125)},
'bambu-bm702-glass-set':{'white':(101,102),'cappuccino':(105,103),'brown':(100,104),'black':(107,106),'anthracite':(109,110)},
'bambu-bm701-set':{'white':(114,115),'cappuccino':(116,117),'brown':(118,119),'black':(120,121),'anthracite':(122,123)},
'regnum-six-seat-set':{'white-ivory':(126,127),'cappuccino-desert-brown':(249,250),'brown-cappuccino':(130,131),'desert-brown-cappuccino':(134,136)},
'regnum-four-seat-set':{'white-ivory':(135,139),'cappuccino-desert-brown':(137,138),'brown-cappuccino':(141,140),'desert-brown-cappuccino':(134,136)},
'tokyo-set-spg-t035':{'ivory-teak':(142,143)},'capri-set-spg-c035':{'charcoal-pale-slat':(144,145)},
'alaska-sofa-set-spg-a060':{'brown-cream':(146,147)},'aydin-sofa-set-spg-a035':{'white-navy':(148,149)},'hawai-sofa-set-spg-h035':{'tan-cream':(150,151)},
'milano-armchair-mk1002':{'cappuccino':(153,154),'brown':(152,155),'teak':(156,157),'black':(159,160),'anthracite':(158,163),'dark-green':(162,161)},
'roma-armchair-pk303':{'cappuccino':(164,165),'brown':(166,167),'teak':(169,168),'black':(171,172),'anthracite':(170,174),'dark-green':(173,175)},
'rambo-chair-spc-r080':{'white':(178,183),'grey':(182,184),'brown':(179,176),'teak':(185,181),'cappuccino':(177,180)},
'amasya-sofa-set-spg-a050':{'white':(186,187)},
'florya-chair-spc-f028':{'white':(189,188),'grey':(190,192),'brown':(193,191),'teak':(194,195),'cappuccino':(196,197)},
'pm309-folding-table':{'cappuccino':(198,205),'brown':(199,206),'teak':(200,207),'red':(201,208),'blue':(202,209),'orange':(203,210),'green':(204,211)},
'atlantis-dining-set':{'cream':(212,213)},'screening-shelter':{'default':(214,215)},'privacy-enclosure-tent':{'default':(216,217)},'three-bay-event-canopy':{'default':(218,219)},
'hilton-chair-spc-h018':{'cappuccino':(220,225),'red':(221,226),'teal':(222,227),'yellow':(223,228),'black':(224,229)},
'linar-lounge-set-spg-a066':{'cream':(230,231)},'cobra-sofa-set-spg-c020':{'white-blue':(232,233)},'napoli-sofa-set-spg-n030':{'brown':(234,235),'white':(236,237)},'sultana-garden-swing-spw-s020':{'green-white':(238,239)},'jamaica-sofa-set':{'black':(240,243),'grey':(241,244),'black-grey':(242,245)}
}
changed=[]
for prod in products:
 slug=prod['slug']; d=prod['data'] if isinstance(prod['data'],dict) else json.loads(prod['data'])
 for v in d.get('variants',[]):
  if v['id'] not in maps.get(slug,{}):continue
  for kind,idx in zip(('studio','lifestyle'),maps[slug][v['id']]):
   rel=v['gallery'][0]['src'] if kind=='studio' else v['lifestyle']['src']; dest=Path('public')/rel.lstrip('/');dest.parent.mkdir(parents=True,exist_ok=True)
   # Preserve the manually corrected verified Regnum source pair, which exists only in the review archive.
   if slug=='regnum-six-seat-set' and v['id']=='desert-brown-cappuccino':
    srcp=review/('regnum-desert-brown-cappuccino-lifestyle-before-fix.webp' if kind=='studio' else 'regnum-desert-brown-cappuccino-studio-before-fix.webp')
    shutil.copy2(srcp,dest)
   else: Image.open(files[idx]).convert('RGB').save(dest,'WEBP',quality=91,method=6)
   Image.open(dest).verify();changed.append((slug,v['id'],kind,files[idx].name if not (slug=='regnum-six-seat-set' and v['id']=='desert-brown-cappuccino') else srcp.name))
manifest=json.load(open(review/'recovered-assets.json',encoding='utf8'))
lookup={(e['product'],e['variant'],e['kind']):e for e in manifest['restored']}
for slug,var,kind,filename in changed:
 entry=lookup.get((slug,var,kind))
 if entry: entry.update(source=filename,manual_visual_mapping=True)
manifest['manual_overrides']=len(changed);(review/'recovered-assets.json').write_text(json.dumps(manifest,ensure_ascii=False,indent=2),encoding='utf8')
print('manually validated mappings written:',len(changed))
