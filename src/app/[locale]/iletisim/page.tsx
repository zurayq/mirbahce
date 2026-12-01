import { ContactLinks } from '@/components/showroom';
import { QuoteForm } from '@/components/basket';
import { loc } from '@/lib/model';
import { copy } from '@/lib/copy';
import { Breadcrumbs, localeParam, pageMetadata } from '@/lib/seo';
import { publicSite } from '@/lib/store';
type Props = { params: Promise<{ locale: string }> };
export async function generateMetadata({ params }: Props) {
  const [locale, settings] = await Promise.all([
    localeParam(params),
    publicSite(),
  ]);
  return pageMetadata(
    settings,
    locale,
    '/iletisim',
    loc(settings.nav.contact, locale),
    loc(settings.contact.description, locale),
  );
}
export default async function ContactPage({ params }: Props) {
  const [locale, settings] = await Promise.all([
    localeParam(params),
    publicSite(),
  ]);
  const title = loc(settings.nav.contact, locale);
  return (
    <main className="shell subpage">
      <Breadcrumbs
        trail={[
          { label: loc(copy.home, locale), path: '/' + locale },
          { label: title, path: '/' + locale + '/iletisim' },
        ]}
      />
      <div className="subpage-heading">
        <h1>{title}</h1>
        <p>{loc(settings.contact.description, locale)}</p>
        <ContactLinks site={settings} locale={locale} buttons />
      </div>
      <QuoteForm
        locale={locale}
        number={settings.whatsapp}
        privacy={settings.pages.some(
          (page) => page.slug === 'gizlilik' && page.published,
        )}
        contactOnly
      />
    </main>
  );
}
