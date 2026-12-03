import type {
  Asset,
  Category,
  Product,
  Section,
  Seo,
  Site,
  Translated,
} from './model';
export const t = (tr = '', en = '', ar = '', ru = ''): Translated => ({
  tr,
  en,
  ar,
  ...(ru ? { ru } : {}),
});
export const asset = (src = '', alt = ''): Asset => ({ src, alt: t(alt) });
export const seo = (): Seo => ({
  title: t(),
  description: t(),
  image: '',
  index: true,
  canonical: '',
});
export const section = (
  title = t(),
  description = t(),
  image = asset(),
): Section => ({
  title,
  description,
  image,
  eyebrow: t(),
  button: t(),
  href: '',
});
export const referenceHero: Section = {
  eyebrow: { tr: 'Bahçe Mobilyaları', en: 'Garden furniture', ar: 'أثاث الحدائق', ru: 'Садовая мебель' },
  title: { tr: 'Dış Mekânlarda Konfor ve Stil', en: 'Outdoor Comfort and Style', ar: 'راحة وأناقة في الهواء الطلق', ru: 'Комфорт и стиль на свежем воздухе' },
  description: {
    tr: 'Bahçeniz, terasınız ya da işletmeniz için dayanıklı ve estetik çözümler.',
    en: 'Durable, stylish solutions for your garden, terrace or business.',
    ar: 'حلول متينة وأنيقة لحديقتك أو تراسك أو مشروعك.',
    ru: 'Прочные и стильные решения для сада, террасы или бизнеса.',
  },
  button: { tr: 'Koleksiyonu Keşfet', en: 'Explore the collection', ar: 'اكتشف المجموعة', ru: 'Смотреть коллекцию' },
  href: '/kategori/bahce-mobilyalari',
  image: {
    src: '/assets/editorial/olive-terrace.webp',
    alt: { tr: 'Zeytin yeşili bahçe yemek takımı', en: 'Olive green outdoor dining set', ar: 'طقم طعام خارجي بلون أخضر زيتوني', ru: 'Оливковый обеденный комплект для сада' },
    focal: { desktop: { x: 50, y: 58 }, mobile: { x: 69, y: 55 } },
  },
};

export const referenceCollection: Section = {
  eyebrow: { tr: 'Öne Çıkan Koleksiyon', en: 'Featured collection', ar: 'المجموعة المميزة', ru: 'Избранная коллекция' },
  title: { tr: 'Açık Alanlar İçin Modern Çözümler', en: 'Modern Solutions for Outdoor Spaces', ar: 'حلول عصرية للمساحات الخارجية', ru: 'Современные решения для открытых пространств' },
  description: {
    tr: 'Estetik, dayanıklı ve uzun ömürlü ürünlerle dış mekânlarınıza değer katın.',
    en: 'Bring lasting style to your outdoor spaces with durable furnishings.',
    ar: 'أضف لمسة أنيقة تدوم إلى مساحاتك الخارجية مع أثاث متين.',
    ru: 'Придайте открытым пространствам стиль с помощью долговечной мебели.',
  },
  button: { tr: 'Koleksiyonu İncele', en: 'View the collection', ar: 'تصفح المجموعة', ru: 'Посмотреть коллекцию' },
  href: referenceHero.href,
  image: {
    src: '/assets/editorial/terracotta-collection.webp',
    alt: { tr: 'Terakota bahçe yemek takımı', en: 'Terracotta outdoor dining set', ar: 'طقم طعام خارجي بلون تراكوتا', ru: 'Терракотовый обеденный комплект для сада' },
  },
};

// Preserve the existing URL so any published links keep working.
export const returnsPolicy: Site['pages'][number] = {
  slug: 'teslimat-iade',
  content: {
    ...section(
      t('İade ve Cayma Koşulları', 'Returns and cancellation', 'الإرجاع والعدول عن الشراء', 'Возврат и отказ от покупки'),
      t(
        [
          'İnternet üzerinden satın aldığınız standart ürünlerde, ürünü teslim aldığınız günden itibaren 14 gün içinde gerekçe göstermeden ve cezai şart ödemeden cayma hakkınızı kullanabilirsiniz. Teslimattan önce de cayma bildirimi yapabilirsiniz.',
          'Ürünü kullanmadan ve orijinal durumunda, varsa aksesuarlarıyla birlikte iade etmenizi rica ederiz. Ambalajı açmak, ürünü incelemek veya talimatlarına uygun şekilde denemek cayma hakkınızı ortadan kaldırmaz. Yasal haklarınız saklıdır.',
          'İade başlatmak için cayma bildiriminizi süre dolmadan yazılı olarak iletin. Sipariş numaranızı paylaşırsanız siparişinizi daha hızlı bulabiliriz. İade adresi ve taşıma bilgileri için iletişim sayfasındaki kanalları kullanabilirsiniz. Cayma hakkınızı kullanmak için mağaza onayı gerekmez.',
          'Ürünün geri gönderilmesi ve bedel iadesi, Mesafeli Sözleşmeler Yönetmeliği uyarınca yürütülür. Ödediğiniz bedel, varsa ilk teslimat ücreti de dâhil olmak üzere, mevzuatın öngördüğü süre içinde ödeme yönteminize uygun şekilde iade edilir.',
          'Talebiniz veya kişisel ihtiyaçlarınız doğrultusunda özel olarak hazırlanan ürünlerde cayma hakkı istisnası uygulanabilir. Ayıplı, hasarlı veya yanlış gönderilen ürünlere ilişkin yasal haklarınız saklıdır.',
        ].join('\n\n'),
        [
          'For standard products purchased online, you can cancel within 14 days of receiving your product, without giving a reason or paying a penalty. You can also cancel before delivery.',
          'Please return the product unused and in its original condition, with any included accessories. Opening the packaging, inspecting the product or trying it according to its instructions does not invalidate your right to cancel. Your statutory rights are unaffected.',
          'Send written notice before the deadline. Sharing your order number helps us find your order faster. Use the contact page for the return address and transport details. You do not need store approval to exercise your right to cancel.',
          'Returns and refunds follow Türkiye’s Distance Contracts Regulation. Payments, including any original delivery charge, are refunded within the statutory period using a method appropriate to the original payment.',
          'An exception may apply to products made to your specifications or personal needs. Your statutory rights for defective, damaged or incorrectly supplied products are unaffected.',
        ].join('\n\n'),
        [
          'يمكنك العدول عن شراء المنتجات القياسية عبر الإنترنت خلال 14 يومًا من استلامها، دون إبداء سبب أو دفع غرامة. ويمكنك أيضًا الإبلاغ عن العدول قبل التسليم.',
          'نرجو إعادة المنتج دون استعماله وفي حالته الأصلية مع ملحقاته إن وجدت. فتح العبوة أو فحص المنتج أو تجربته وفقًا لتعليماته لا يسقط حق العدول. تظل حقوقك القانونية محفوظة.',
          'أرسل إشعارًا كتابيًا قبل انتهاء المهلة. يساعدنا رقم الطلب في العثور عليه بسرعة. يمكنك استخدام صفحة التواصل لمعرفة عنوان الإرجاع وخيارات النقل. لا يلزم الحصول على موافقة المتجر لممارسة حق العدول.',
          'يتم الإرجاع ورد المبالغ وفقًا للائحة العقود عن بُعد في تركيا. تُرد المبالغ المدفوعة، بما فيها رسوم التوصيل الأصلية إن وجدت، خلال المهلة القانونية وبطريقة تناسب وسيلة الدفع الأصلية.',
          'قد ينطبق استثناء على المنتجات المصنّعة خصيصًا وفق مواصفاتك أو احتياجاتك الشخصية. تظل حقوقك القانونية المتعلقة بالمنتجات المعيبة أو التالفة أو المرسلة بالخطأ محفوظة.',
        ].join('\n\n'),
        [
          'От покупки стандартных товаров через интернет можно отказаться в течение 14 дней после получения без объяснения причин и без штрафа. Отказаться можно и до доставки.',
          'Просим вернуть неиспользованный товар в первоначальном состоянии, вместе с комплектными принадлежностями. Вскрытие упаковки, осмотр или проверка товара по инструкции не лишают вас права на отказ. Ваши законные права сохраняются.',
          'Направьте письменное уведомление до истечения срока. Номер заказа поможет быстрее его найти. Адрес и способ возврата можно уточнить на странице контактов. Согласие магазина для отказа не требуется.',
          'Возврат товара и денежных средств регулируется правилами дистанционной торговли Турции. Уплаченные суммы, включая первоначальную стоимость доставки, если она взималась, возвращаются в установленный законом срок способом, соответствующим исходной оплате.',
          'Для товаров, изготовленных по вашим индивидуальным параметрам или потребностям, может действовать исключение. Законные права при получении бракованного, повреждённого или другого товара сохраняются.',
        ].join('\n\n'),
      ),
    ),
    button: t('İletişim ve iade bilgileri', 'Contact and return details', 'التواصل ومعلومات الإرجاع', 'Контакты и информация о возврате'),
    href: '/iletisim',
  },
  seo: { ...seo(), index: false },
  published: true,
};

export function applyReturnsPolicy(pages: Site['pages']): Site['pages'] {
  const existing = pages.find(page => page.slug === returnsPolicy.slug);
  if (!existing) return [...pages, returnsPolicy];
  // Upgrade only the untouched stock placeholder, never overwrite store edits.
  if (existing.published ||
      existing.content.title.tr !== 'Teslimat ve İade Koşulları' ||
      existing.content.description.tr !== 'TASLAK · İşletme ve hukuk incelemesi için hazırlanmıştır.')
    return pages;
  return pages.map(page => page.slug === returnsPolicy.slug ? returnsPolicy : page);
}

export const siteDefaults: Site = {
  name: 'Mirbahçe',
  logo: asset('/seed/mirbahce-logo-v2.webp', 'Mirbahçe'),
  phone: '+90 539 798 42 20',
  whatsapp: '905397984220',
  email: '',
  address: t(
    'Ankara Merkez, Türkiye',
    'Central Ankara, Türkiye',
    'وسط أنقرة، تركيا',
  ),
  social: [],
  nav: {
    products: t('Ürünler', 'Products', 'المنتجات', 'Товары'),
    about: t('Hakkımızda', 'About', 'من نحن', 'О компании'),
    contact: t('İletişim', 'Contact', 'تواصل معنا', 'Контакты'),
    quote: t('Teklif Listesi', 'Quote list', 'قائمة طلب العرض'),
  },
  slides: [referenceHero],
  categories: {
    ...section(t('Ürün kategorileri', 'Product categories', 'فئات المنتجات')),
    button: t('Tüm ürünler', 'All products', 'كل المنتجات'),
    href: '/urunler',
  },
  featured: referenceCollection,
  campaign: section(t('Kampanyalar', 'Offers', 'العروض')),
  about: {
    ...section(
      t(
        'Bahçeden iş alanlarına',
        'From gardens to workspaces',
        'من الحدائق إلى مساحات العمل',
      ),
      t(
        'Ankara merkezli Mirbahçe; bahçe mobilyaları, plastik paletler ve çöp konteynerleri sunar. Ürün seçimi, teknik bilgi ve teklif talepleriniz için bize ulaşabilirsiniz.',
        'Based in Ankara, Mirbahçe offers garden furniture, plastic pallets and waste containers. Contact us for product selection, technical information and quotations.',
        'تقدم ميربهتشه، ومقرها أنقرة، أثاث الحدائق والمنصات البلاستيكية وحاويات النفايات. تواصل معنا لاختيار المنتجات أو طلب المعلومات الفنية وعروض الأسعار.',
      ),
      asset('/seed/about.webp', 'Mirbahçe bahçe mobilyaları'),
    ),
    eyebrow: t('MİRBAHÇE', 'MİRBAHÇE', 'ميربهتشه'),
    button: t('Hakkımızda', 'About us', 'من نحن'),
    href: '/kurumsal/hakkimizda',
  },
  contact: {
    ...section(
      t(
        'Birlikte doğru ürünü seçelim',
        'Find the right product with us',
        'لنختر المنتج المناسب معًا',
      ),
      t(
        'Ürün bilgisi veya teklif için Ankara’daki ekibimize ulaşın.',
        'Get in touch with our Ankara team for product information or a quote.',
        'تواصل مع فريقنا في أنقرة للحصول على معلومات عن المنتجات أو طلب عرض سعر.',
      ),
    ),
    button: t('İletişime geçin', 'Contact us', 'تواصل معنا'),
    href: '/iletisim',
  },
  footer: section(
    t('Mirbahçe'),
    t(
      'Bahçe mobilyaları ve endüstriyel ürünler.',
      'Garden furniture and industrial products.',
      'أثاث الحدائق والمنتجات الصناعية.',
    ),
  ),
  pages: [
    ...(
      [
        [
          'kvkk',
          'KVKK Aydınlatma Metni',
          'Personal data notice',
          'إشعار البيانات الشخصية',
          'Уведомление о персональных данных',
        ],
        [
          'cerezler',
          'Çerez Politikası',
          'Cookie policy',
          'سياسة ملفات تعريف الارتباط',
          'Политика файлов cookie',
        ],
        [
          'satis-kosullari',
          'Satış Koşulları',
          'Terms of sale',
          'شروط البيع',
          'Условия продажи',
        ],
        [
          'on-bilgilendirme',
          'Mesafeli Satış Ön Bilgilendirme',
          'Pre-contract information',
          'معلومات ما قبل التعاقد',
          'Преддоговорная информация',
        ],
      ] as const
    ).map(([slug, ...title]) => ({
      slug,
      content: section(
        t(...title),
        t(
          'TASLAK · İşletme ve hukuk incelemesi için hazırlanmıştır.',
          'DRAFT · For business and legal review.',
          'مسودة للمراجعة التجارية والقانونية.',
          'ПРОЕКТ · Для проверки компанией и юристом.',
        ),
      ),
      seo: { ...seo(), index: false },
      published: false,
    })),

    returnsPolicy,
    {
      slug: 'hakkimizda',
      content: section(
        t('Hakkımızda', 'About us', 'من نحن'),
        t(
          'Mirbahçe, Ankara merkezli bir bahçe mobilyaları, plastik paletler ve çöp konteynerleri tedarikçisidir. Ürün ve teknik bilgi talepleriniz için bizimle iletişime geçebilirsiniz.',
          'Mirbahçe is an Ankara-based supplier of garden furniture, plastic pallets and waste containers. Contact us for product details and technical information.',
          'ميربهتشه مورد لأثاث الحدائق والمنصات البلاستيكية وحاويات النفايات، مقره أنقرة. تواصل معنا للحصول على تفاصيل المنتجات والمعلومات الفنية.',
        ),
        asset('/seed/about.webp', 'Mirbahçe bahçe mobilyaları'),
      ),
      seo: seo(),
      published: true,
    },
    {
      slug: 'gizlilik',
      content: section(
        t(
          'Gizlilik ve talep bilgileri',
          'Privacy and request information',
          'الخصوصية وبيانات الطلب',
        ),
        t(
          'Talep formuna yazdığınız iletişim bilgileri, ürün seçimi ve mesajınız, talebinizi değerlendirmek ve size yanıt vermek için kullanılır. Veri işleme hakkında bilgi almak için iletişim kanallarımızı kullanabilirsiniz.',
          'The contact details, product selection and message you enter are used to review and respond to your request. Contact us for information about data processing.',
          'تُستخدم بيانات الاتصال والمنتجات المختارة والرسالة التي تدخلها لدراسة طلبك والرد عليه. تواصل معنا للمزيد عن معالجة البيانات.',
        ),
      ),
      seo: { ...seo(), index: false },
      published: true,
    },
    {
      slug: 'talep-kosullari',
      content: section(
        t(
          'Teklif talebi koşulları',
          'Quotation request terms',
          'شروط طلب عرض السعر',
        ),
        t(
          'Katalog üzerinden iletilen formlar teklif talebidir. Fiyat, stok ve teslimat koşulları ekibimiz tarafından ayrıca bildirilir.',
          'Catalogue submissions are requests for a quote. Our team confirms pricing, availability and delivery terms separately.',
          'النماذج المقدمة عبر الكتالوج هي طلبات عروض أسعار. يؤكد فريقنا الأسعار والتوفر وشروط التسليم بشكل منفصل.',
        ),
      ),
      seo: { ...seo(), index: false },
      published: true,
    },
  ],
  order: ['hero', 'categories', 'featured', 'campaign', 'about', 'contact'].map(
    (key) => ({ key: key as Site['order'][number]['key'], visible: true }),
  ),
  featuredIds: [],
  categoryIds: [],
  currency: 'TRY',
  showPrices: false,
  languages: ['tr', 'en', 'ar', 'ru'],
  seo: {
    ...seo(),
    title: t(
      'Mirbahçe | Bahçe Mobilyaları ve Endüstriyel Ürünler',
      'Mirbahçe | Outdoor Furniture and Industrial Products',
      'ميربهتشه | أثاث الحدائق والمنتجات الصناعية',
    ),
    description: t(
      'Ankara’da bahçe mobilyaları, plastik paletler ve çöp konteynerleri. Ürünleri inceleyin ve Mirbahçe’den teklif isteyin.',
      'Explore garden furniture, plastic pallets and waste containers from Mirbahçe in Ankara.',
      'استكشف أثاث الحدائق والمنصات البلاستيكية وحاويات النفايات من ميربهتشه في أنقرة.',
    ),
    image: '/seed/terrace.webp',
  },
  googleVerification: '',
  analytics: '',
  merchantVerification: '',
  merchantFeed: false,
  notificationTo: '',
};
export const newCategory = (): Omit<Category, 'id'> => ({
  slug: '',
  parentId: null,
  position: 0,
  published: true,
  data: {
    name: t(),
    description: t(),
    image: asset(),
    seo: seo(),
    placeholder: false,
  },
});
export const newProduct = (): Omit<Product, 'id' | 'updatedAt'> => ({
  slug: '',
  categoryId: null,
  status: 'hidden',
  featured: false,
  price: null,
  discount: null,
  priceVisible: false,
  data: {
    name: t(),
    description: t(),
    short: t(),
    sku: '',
    gallery: [],
    specs: [],
    variants: [],
    availability: '',
    seo: seo(),
    placeholder: false,
  },
});
