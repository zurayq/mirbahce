import { t } from './defaults';
import type { Section } from './model';

export const heroEditorialSlides: Section[] = [
  {
    eyebrow: t('Öne Çıkan Koleksiyon', 'Featured collection', 'المجموعة المميزة', 'Избранная коллекция'),
    title: t('Çadırlar ve Toplu Oturma', 'Tents and Event Seating', 'خيام ومقاعد للفعاليات', 'Шатры и места для мероприятий'),
    description: t('Açık hava organizasyonları için çadır ve oturma seçenekleri.', 'Tents and seating options for outdoor events.', 'خيارات الخيام والمقاعد للمناسبات الخارجية.', 'Шатры и варианты рассадки для мероприятий на открытом воздухе.'),
    button: t('Çadırları İncele', 'Explore Tents', 'استكشف الخيام', 'Посмотреть шатры'),
    href: '/kategori/cadirlar',
    image: {
      src: '/assets/editorial/hero-event-seating.webp',
      alt: t('Beyaz etkinlik çadırının altında sıralanmış plastik sandalyeler', 'Rows of white chairs under a white event tent', 'صفوف من الكراسي البيضاء تحت خيمة مناسبات', 'Ряды белых стульев под шатром'),
      focal: { desktop: { x: 52, y: 55 }, mobile: { x: 71, y: 53 } },
    },
  },
  {
    eyebrow: t('Öne Çıkan Koleksiyon', 'Featured collection', 'المجموعة المميزة', 'Избранная коллекция'),
    title: t('Açık Havada Zarafet', 'Outdoor Elegance', 'أناقة في الهواء الطلق', 'Элегантность на открытом воздухе'),
    description: t('Örgü dokusu ve yumuşak hatlarıyla terasınıza şık bir dinlenme köşesi.', 'Woven texture and soft curves for a quiet corner on your terrace.', 'ملمس منسوج وخطوط ناعمة لركن أنيق على شرفتك.', 'Плетёная фактура и мягкие линии для уютного уголка на террасе.'),
    button: t('Salıncağı İncele', 'Explore the Hanging Chair', 'استكشف الأرجوحة', 'Посмотреть кресло-качели'),
    href: '/urun/spw-a040-swing',
    image: {
      src: '/assets/editorial/hero-rattan-chair.webp',
      alt: t('Taş terasta krem minderli A040 rattan bahçe salıncağı', 'A040 rattan hanging chair with a cream cushion on a stone terrace', 'أرجوحة A040 من الروطان بوسادة كريمية على شرفة حجرية', 'Подвесное кресло A040 с кремовой подушкой на каменной террасе'),
      focal: { desktop: { x: 56, y: 54 }, mobile: { x: 74, y: 48 } },
    },
  },
];
