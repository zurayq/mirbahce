import mysql from 'mysql2/promise';
import nextEnv from '@next/env';

nextEnv.loadEnvConfig(process.cwd(), true);
const db = await mysql.createConnection({
  host: process.env.DB_HOST || '127.0.0.1',
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  charset: 'utf8mb4',
});
const T = (tr, en, ar, ru) => ({ tr, en, ar, ru });
const labels = {
  'Product code': T('Ürün kodu', 'Product code', 'رمز المنتج', 'Код товара'),
  Dimensions: T('Boyutlar', 'Dimensions', 'الأبعاد', 'Размеры'),
  Height: T('Yükseklik', 'Height', 'الارتفاع', 'Высота'),
  Width: T('Genişlik', 'Width', 'العرض', 'Ширина'),
  Depth: T('Derinlik', 'Depth', 'العمق', 'Глубина'),
  Manufacturer: T('Üretici', 'Manufacturer', 'الشركة المصنعة', 'Производитель'),
  'Table dimensions': T('Masa ölçüleri', 'Table dimensions', 'أبعاد الطاولة', 'Размеры стола'),
  'Top dimensions': T('Tabla ölçüleri', 'Top dimensions', 'أبعاد السطح', 'Размеры столешницы'),
  'Set configuration': T('Takım içeriği', 'Set configuration', 'تكوين الطقم', 'Состав комплекта'),
  'Set contents': T('Takım içeriği', 'Set contents', 'محتويات الطقم', 'Состав комплекта'),
  'Available colours': T('Mevcut renkler', 'Available colours', 'الألوان المتاحة', 'Доступные цвета'),
  'Colour options': T('Renk seçenekleri', 'Colour options', 'خيارات الألوان', 'Варианты цветов'),
  Colour: T('Renk', 'Colour', 'اللون', 'Цвет'),
  Construction: T('Yapı', 'Construction', 'التركيب', 'Конструкция'),
  Tabletop: T('Masa tablası', 'Tabletop', 'سطح الطاولة', 'Столешница'),
  'Catalogue source': T('Katalog kaynağı', 'Catalogue source', 'مصدر الكتالوج', 'Источник каталога'),
  'Armchair quantity': T('Koltuk adedi', 'Armchair quantity', 'عدد الكراسي', 'Количество кресел'),
  'Canopy and fabric colour': T('Tente ve kumaş rengi', 'Canopy and fabric colour', 'لون المظلة والقماش', 'Цвет тента и ткани'),
  'Chair load capacity': T('Sandalye taşıma kapasitesi', 'Chair load capacity', 'سعة تحميل الكرسي', 'Нагрузка на стул'),
  'Chair quantity': T('Sandalye adedi', 'Chair quantity', 'عدد الكراسي', 'Количество стульев'),
  'Container capacity': T('Konteyner kapasitesi', 'Container capacity', 'سعة الحاوية', 'Вместимость контейнера'),
  'Container quantity': T('Konteyner adedi', 'Container quantity', 'العدد في الحاوية', 'Количество в контейнере'),
  'Load capacity': T('Taşıma kapasitesi', 'Load capacity', 'سعة التحميل', 'Допустимая нагрузка'),
  'Pack quantity': T('Paket adedi', 'Pack quantity', 'العدد في العبوة', 'Штук в упаковке'),
  'Per box': T('Kutu başına', 'Per box', 'لكل صندوق', 'В коробке'),
  'Pieces per container': T('Konteyner adedi', 'Pieces per container', 'العدد في الحاوية', 'Штук в контейнере'),
  'Pieces per package': T('Paket adedi', 'Pieces per package', 'العدد في العبوة', 'Штук в упаковке'),
  'Pieces per truck': T('Tır adedi', 'Pieces per truck', 'العدد في الشاحنة', 'Штук в грузовике'),
  'Seat load capacity': T('Oturma kapasitesi', 'Seat load capacity', 'قدرة تحميل المقعد', 'Нагрузка на сиденье'),
  Source: T('Kaynak', 'Source', 'المصدر', 'Источник'),
  'Source photograph': T('Kaynak fotoğraf', 'Source photograph', 'الصورة المصدرية', 'Исходное фото'),
  'Stack quantity': T('İstif adedi', 'Stack quantity', 'عدد القطع القابلة للتكديس', 'Количество при штабелировании'),
  'Truck capacity': T('Tır kapasitesi', 'Truck capacity', 'سعة الشاحنة', 'Вместимость грузовика'),
  'Truck quantity': T('Tır adedi', 'Truck quantity', 'العدد في الشاحنة', 'Количество в грузовике'),
  Weight: T('Ağırlık', 'Weight', 'الوزن', 'Вес'),
  Color: T('Renk', 'Color', 'اللون', 'Цвет'),
};
const localized = {
  'sultana-garden-swing-spw-s020': {
    name: T('Sultana Bahçe Salıncağı', 'Sultana Garden Swing', 'أرجوحة حديقة Sultana', 'Садовые качели Sultana'),
    description: T(
      'SPW-S020 kodlu Sultana bahçe salıncağı. Katalogda yeşil ve beyaz çizgili tente ve minderli oturma alanı gösterilmiştir.',
      'Sultana garden swing, model SPW-S020. The catalogue shows a green-and-white striped canopy and cushioned seat.',
      'أرجوحة حديقة Sultana، الطراز SPW-S020. يعرض الكتالوج مظلة مخططة بالأخضر والأبيض ومقعداً مبطناً.',
      'Садовые качели Sultana, модель SPW-S020. В каталоге показаны зелёно-белый полосатый тент и сиденье с подушками.'
    ),
    short: T(
      'Bahçe kullanımı için tente ve minderli salıncak.',
      'Garden swing with canopy and cushioned seat.',
      'أرجوحة حديقة بمظلة ومقعد مبطن.',
      'Садовые качели с тентом и мягким сиденьем.'
    ),
  },
};
const variants = {
  'green-white': T('Yeşil / Beyaz', 'Green / White', 'أخضر / أبيض', 'Зелёный / белый'),
  'dark-green': T('Koyu Yeşil', 'Dark Green', 'أخضر داكن', 'Тёмно-зелёный'),
};
const [rows] = await db.execute('SELECT slug,data FROM products');
await db.beginTransaction();
try {
  for (const row of rows) {
    const data = typeof row.data === 'string' ? JSON.parse(row.data) : row.data;
    const copy = localized[row.slug];
    if (copy) Object.assign(data, copy);
    for (const spec of data.specs || []) {
      const key = spec.label?.en;
      if (labels[key]) spec.label = labels[key];
      const value = spec.value?.en;
      if (!value) continue;
      if (/\.pdf|\.jpeg/i.test(value) && /\bpage\b/i.test(value)) {
        const source = value.match(/(.+?\.(?:pdf|jpeg))\s*,?\s*page\s*(\d+)/i);
        if (source) {
          spec.value = T(
            `${source[1]}, sayfa ${source[2]}`,
            `${source[1]}, page ${source[2]}`,
            `${source[1]}، الصفحة ${source[2]}`,
            `${source[1]}, страница ${source[2]}`
          );
          continue;
        }
      }
      const normalized = value.replace(/\u00c3\u2014/g, '×').replace(/(\d)\s*\?\s*(\d)/g, '$1 × $2');
      if (normalized !== value || /\?/.test(spec.value?.tr || '') || /\u00c3\u2014/.test(spec.value?.tr || '')) {
        spec.value = T(normalized, normalized, normalized, normalized);
      }
    }
    for (const variant of data.variants || []) {
      if (variants[variant.id]) variant.name = variants[variant.id];
      if (row.slug === 'venus-armchair') {
        variant.sourceFilename = '2024 Katalog.pdf';
        variant.sourcePage = 18;
        variant.code = 'VK1202';
      }
      const color = variant.name;
      if (!color) continue;
      const alt = T(
        `${data.name?.tr || ''} — ${color.tr}`,
        `${data.name?.en || ''} — ${color.en}`,
        `${data.name?.ar || ''} — ${color.ar}`,
        `${data.name?.ru || ''} — ${color.ru}`
      );
      for (const image of [...(variant.gallery || []), ...(variant.lifestyle ? [variant.lifestyle] : [])]) image.alt = alt;
    }
    for (const image of data.gallery || []) image.alt = data.name;
    for (const kind of ['studio', 'lifestyle']) if (data[kind]) data[kind].alt = data.name;
    data.seo = { ...(data.seo || {}), title: data.name, description: data.short || data.description };
    if (copy) {
      data.seo.description = data.short;
    }
    await db.execute('UPDATE products SET data=? WHERE slug=?', [JSON.stringify(data), row.slug]);
  }
  await db.commit();
  console.log(JSON.stringify({ productsChecked: rows.length, localeFieldsRepaired: true }));
} catch (error) {
  await db.rollback();
  throw error;
} finally {
  await db.end();
}
