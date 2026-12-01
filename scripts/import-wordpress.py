"""Build a sanitized seed from Mirbahçe's public WooCommerce Store API exports."""
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
import argparse
import hashlib
import html
import json
import re
import unicodedata
from urllib.parse import urlparse
from urllib.request import Request, urlopen

from PIL import Image, ImageOps

parser = argparse.ArgumentParser()
parser.add_argument('--categories', type=Path, required=True)
parser.add_argument('--products', type=Path, nargs='+', required=True)
parser.add_argument('--all-images', action='store_true')
args = parser.parse_args()
root = Path(__file__).resolve().parent.parent
asset_dir = root / 'public' / 'seed'
asset_dir.mkdir(parents=True, exist_ok=True)
base = 'https://mirbahce.com.tr/wp-content/uploads/2026/06/'
jobs = {}
featured_names = ['istanbul-bahce-mobilya-takimi-stone-gray-is0104026','mana-bahce-mobilya-takimi-stone-gray',
                  'ck-770-770-litre-tekerlekli-cop-konteyneri','100x120-kapali-3-kizakli-plastik-palet',
                  'shangai-dining-bahce-yemek-takimi-copper','otto-bahce-mobilya-takimi-sand']

def translate(tr='', en='', ar=''):
    return {'tr': tr, 'en': en, 'ar': ar}

def strip_markup(source):
    source = re.sub(r'<(?:script|style)\b[^>]*>.*?</(?:script|style)>', '', source, flags=re.I | re.S)
    source = re.sub(r'</(?:p|h[1-6]|div|ul|ol|figure)>\s*', '\n\n', source, flags=re.I)
    source = re.sub(r'<li(?:\s[^>]*)?>', '• ', source, flags=re.I)
    source = re.sub(r'</li>|<br\s*/?>', '\n', source, flags=re.I)
    return re.sub(r'\n{3,}', '\n\n', html.unescape(re.sub(r'<[^>]+>', '', source))).strip()

def asset(src='', alt=''):
    return {'src': src, 'alt': translate(alt[:250])}

fallbacks = {}

def media(source, name='', alt='', local=False, alternatives=()):
    if not source or urlparse(source).hostname != 'mirbahce.com.tr' or '/wp-content/uploads/' not in source:
        return asset()
    if local:
        filename = (name or hashlib.sha256(source.encode()).hexdigest()[:20]) + '.webp'
        jobs[filename] = source
        fallbacks[filename] = [url for url in alternatives if urlparse(url).hostname == 'mirbahce.com.tr' and '/wp-content/uploads/' in url]
        return asset('/seed/' + filename, alt)
    return asset(source, alt)

def search_meta(description=''):
    return {'title': translate(), 'description': translate(description[:400]), 'image': '', 'index': True, 'canonical': ''}

def slugify(value):
    value = unicodedata.normalize('NFKD', value.lower().replace('ı','i'))
    value = ''.join(c for c in value if not unicodedata.combining(c))
    return re.sub('[^a-z0-9]+', '-', value).strip('-')

def read(path):
    return json.loads(path.read_text(encoding='utf-8-sig'))

category_labels = {
    'bahce-mobilyalari': ('Garden furniture','أثاث الحدائق','Ankara’da bahçe, balkon ve teraslar için oturma grupları, masalar ve sandalyeler.','Seating sets, tables and chairs for gardens, balconies and terraces.','أطقم جلوس وطاولات وكراسٍ للحدائق والشرفات والتراسات.'),
    'cadirlar': ('Tents','الخيام','','',''),
    'plastik-paletler': ('Plastic pallets','المنصات البلاستيكية','Depolama ve sevkiyat için plastik palet seçenekleri.','Plastic pallet options for storage and shipping.','خيارات المنصات البلاستيكية للتخزين والشحن.'),
    'cop-konteynerleri': ('Waste containers','حاويات النفايات','Tekerlekli konteynerleri ve pedallı çöp kovalarını inceleyin.','Browse wheeled containers and pedal bins.','تصفح الحاويات ذات العجلات وسلال النفايات بدواسة.'),
    'plastik-urunler': ('Plastic products','المنتجات البلاستيكية','','',''),
    'masa': ('Tables','الطاولات','','',''), 'sandalye': ('Chairs','الكراسي','','',''), 'setler': ('Sets','الأطقم','','',''),
    'sezlong': ('Sun loungers','كراسي الاستلقاء','','',''), 'tabure': ('Stools','المقاعد','','',''),
    'pedalli-cop-kovalari': ('Pedal bins','سلال بدواسة','','',''),
    'tekerlekli-konteynerler': ('Wheeled containers','حاويات بعجلات','','',''),
    'standart-plastik-paletler': ('Standard plastic pallets','منصات بلاستيكية قياسية','','',''),
    'tekyon-paletler': ('One-way pallets','منصات للشحن أحادي الاتجاه','','',''),
}
positions = ['bahce-mobilyalari','plastik-paletler','cop-konteynerleri','cadirlar','plastik-urunler']
tbd = translate('Kategori hazırlık aşamasında.', 'This category is being prepared.', 'يجري إعداد هذه الفئة.')
raw_cats = [c for c in read(args.categories) if c['slug'] != 'uncategorized']
raw_cats += [{'id': -1, 'parent': 0, 'slug': 'cadirlar', 'name': 'Çadırlar', 'image': None}, {'id': -2, 'parent': 0, 'slug': 'plastik-urunler', 'name': 'Plastik Ürünler', 'image': None}]
raw_cats.sort(key=lambda c: (bool(c['parent']), positions.index(c['slug']) if c['slug'] in positions else 8, c['slug']))
cat_by_id = {c['id']: c for c in raw_cats}
categories = []
redirects = [{'source': a, 'target': b} for a,b in [
    ('/index.php','/tr'),('/index.php/shop','/tr/urunler'),('/shop','/tr/urunler'),('/index.php/cart','/tr/teklif'),
    ('/index.php/hakkimizda','/tr/kurumsal/hakkimizda'),('/hakkimizda','/tr/kurumsal/hakkimizda'),
    ('/index.php/iletisim','/tr/iletisim'),('/contact','/tr/iletisim')]]
cat_pictures = {'bahce-mobilyalari':base+'mana-bahce-mobilya-takimi-stone-gray.jpg', 'cop-konteynerleri':base+'ck-770.png', 'plastik-paletler':base+'6-100120-3k.png'}
for index, c in enumerate(raw_cats):
    slug = c['slug']
    parent = cat_by_id.get(c['parent'],{}).get('slug')
    en,ar,tr_desc,en_desc,ar_desc = category_labels.get(slug,('','','','',''))
    source = cat_pictures.get(slug) or (c['image'] or {}).get('src')
    picture = media(source, 'category-'+slug, c['name'], not parent or args.all_images) if source else asset()
    categories.append({'slug':slug,'parent':parent,'position':index,'data':{
        'name':translate(html.unescape(c['name']),en,ar),
        'description':tbd if c['id'] < 0 else translate(tr_desc,en_desc,ar_desc), 'image':picture,
        'seo':{**search_meta(tr_desc),'index':c['id'] > 0},'placeholder':c['id'] < 0}})
    if c['id'] > 0:
        old = 'urun-kategori/' + (parent+'/' if parent else '') + slug
        for prefix in ('/index.php/','/'):
            redirects.append({'source':prefix+old,'target':'/tr/kategori/'+slug})

def specs(product):
    values = {}
    for attribute in product['attributes']:
        label = strip_markup(attribute['name'])
        value = ', '.join(strip_markup(term['name']) for term in attribute['terms'])
        if label and value:
            values[label] = value
    for row in re.findall(r'<tr\b[^>]*>(.*?)</tr>', product['description'], re.S | re.I):
        cols = [strip_markup(x) for x in re.findall(r'<t[dh]\b[^>]*>(.*?)</t[dh]>',row,re.S | re.I)]
        if len(cols) == 2 and all(cols) and cols[0].casefold() not in ('özellik','teknik özellik','ölçü'):
            values.setdefault(*cols)
    return [{'label':translate(k[:200]),'value':translate(v[:500])} for k,v in list(values.items())[:90]]

products = []
seen = set()
for product in (p for path in args.products for p in read(path)):
    slug = product['slug']
    if slug in seen or not re.fullmatch('[a-z0-9]+(?:-[a-z0-9]+)*', slug):
        continue
    assigned = sorted((cat_by_id[c['id']] for c in product['categories'] if c['id'] in cat_by_id), key=lambda c: bool(c['parent']), reverse=True)
    if not assigned:
        continue
    seen.add(slug)
    name = strip_markup(product['name'])[:220]
    short = strip_markup(product['short_description'])[:1200]
    description = strip_markup(re.sub(r'<(?:figure|table)\b[^>]*>.*?</(?:figure|table)>','',product['description'],flags=re.S | re.I))[:18000]
    if description.startswith(name+'\n'):
        description = description[len(name):].strip()
    gallery = []
    for pic in product['images'][:24]:
        if not pic.get('src'):
            continue
        options = []
        for entry in pic.get('srcset','').split(', '):
            parts = entry.split()
            if len(parts) == 2 and parts[1].endswith('w') and parts[1][:-1].isdigit():
                width = int(parts[1][:-1])
                if 400 <= width <= 1250:
                    options.append((abs(850-width),parts[0]))
        preferred = [url for _,url in sorted(options)] + [pic.get('thumbnail','')]
        gallery.append(media(pic['src'],alt=html.unescape(pic['alt'] or name),local=args.all_images or slug in featured_names,alternatives=preferred))
    prices = product['prices']
    # A zero price is a legacy placeholder, and the new shop defaults to TRY.
    price = discount = None
    if prices.get('currency_code') == 'TRY' and prices.get('currency_minor_unit') == 2:
        regular = prices.get('regular_price') or ''
        sale = prices.get('sale_price') or ''
        def as_decimal(value):
            return str(int(value)//100) + '.' + str(int(value)%100).zfill(2)
        if regular.isdigit() and int(regular)>0:
            price = as_decimal(regular)
        if price and sale.isdigit() and 0 < int(sale) < int(regular):
            discount = as_decimal(sale)
    products.append({'slug':slug,'category':assigned[0]['slug'],'featured':slug in featured_names,'price':price,'discount':discount,'data':{
        'name':translate(name), 'short':translate(short), 'description':translate(description),
        'sku':strip_markup(product['sku'])[:120], 'gallery':gallery,'specs':specs(product),'variants':[],
        'availability':'','seo':search_meta(),'placeholder':False}})
    path = urlparse(product['permalink']).path.rstrip('/')
    for alias in {path,'/urun/'+slug,'/index.php/urun/'+slug}:
        redirects.append({'source':alias,'target':'/tr/urun/'+slug})

media(base+'istanbul-dining-hero.jpg','hero','',True)
media(base+'istanbul-bahce-mobilya-takimi-stone-gray.jpg','about','',True)
media(base+'mirbahce-logo.png','logo','',True)

def download(job):
    name, url = job
    path = asset_dir / name
    if path.is_file() and path.stat().st_size > 0:
        return True
    sources = list(dict.fromkeys([*fallbacks.get(name,[]), url, url]))
    for candidate in sources:
        try:
            with urlopen(Request(candidate,headers={'User-Agent':'Mozilla/5.0'}),timeout=12) as response:
                with Image.open(response) as source:
                    image = ImageOps.exif_transpose(source)
                    image.thumbnail((1920,1920) if name in ('hero.webp','about.webp') else (1250,1250))
                    image.convert('RGBA' if 'A' in image.getbands() else 'RGB').save(path,'WEBP',quality=86,method=4)
            return True
        except Exception as error:
            print(name,str(error),flush=True)
    return False

with ThreadPoolExecutor(8) as pool:
    results = list(pool.map(download,jobs.items()))
by_path = {'/seed/'+filename:url for (filename,url),success in zip(jobs.items(),results) if not success}
for item in [*products,*categories]:
    for picture in item['data'].get('gallery', [item['data'].get('image')]):
        if picture and picture['src'] in by_path:
            picture['src'] = by_path[picture['src']]
redirects = sorted({r['source']:r for r in redirects}.values(),key=lambda r:r['source'])
(root/'db'/'wordpress-seed.json').write_text(json.dumps({'categories':categories,'products':products,'redirects':redirects},ensure_ascii=False,indent=2)+'\n',encoding='utf8')
print(f'{len(products)} products, {len(categories)} categories, {sum(results)}/{len(jobs)} local images.')
