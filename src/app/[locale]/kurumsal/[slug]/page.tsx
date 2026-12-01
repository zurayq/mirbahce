import { notFound } from 'next/navigation';
import { EditorialContent } from '@/components/editorial-content';
import { copy } from '@/lib/copy';
import { loc } from '@/lib/model';
import {
  Breadcrumbs,
  localeParam,
  pageMetadata,
  translatedLocales,
} from '@/lib/seo';
import { publicSite } from '@/lib/store';
type Props = { params: Promise<{ locale: string; slug: string }> };
async function load(params: Props['params']) {
  const [locale, settings, { slug }] = await Promise.all([
    localeParam(params),
    publicSite(),
    params,
  ]);
  const page = settings.pages.find(
    (page) => page.slug === slug && page.published,
  );
  if (!page) notFound();
  return {
    locale,
    settings,
    slug,
    page,
    title: loc(page.content.title, locale),
  };
}
export async function generateMetadata({ params }: Props) {
  const { locale, settings, slug, page, title } = await load(params);
  return pageMetadata(
    settings,
    locale,
    '/kurumsal/' + slug,
    title,
    loc(page.content.description, locale),
    page.seo,
    translatedLocales(page.content.title, settings),
    page.content.image.src || page.gallery?.[0]?.src,
  );
}
export default async function ContentPage({ params }: Props) {
  const { locale, slug, page, title } = await load(params);
  return (
    <main className="shell subpage">
      <Breadcrumbs
        trail={[
          { label: loc(copy.home, locale), path: '/' + locale },
          { label: title, path: '/' + locale + '/kurumsal/' + slug },
        ]}
      />
      <EditorialContent
        content={page.content}
        gallery={page.gallery}
        locale={locale}
      />
    </main>
  );
}
