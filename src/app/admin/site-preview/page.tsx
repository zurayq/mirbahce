import { PreviewDocument } from '@/components/admin/site-preview';
import { homeData } from '@/lib/showroom';
import { adminPage } from '@/lib/security';
export default async function Preview() {
  await adminPage();
  const [tr, en, ar, ru] = await Promise.all([
    homeData('tr'),
    homeData('en'),
    homeData('ar'),
    homeData('ru'),
  ]);
  return (
    <PreviewDocument
      initial={tr.settings}
      data={{ tr: tr.data, en: en.data, ar: ar.data, ru: ru.data }}
    />
  );
}
