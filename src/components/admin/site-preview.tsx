'use client';
import { useEffect, useRef, useState } from 'react';
import { Monitor, Smartphone } from 'lucide-react';
import {
  Footer,
  Header,
  HomeSections,
  type HomeData,
} from '@/components/showroom';
import { EditorialContent } from '@/components/editorial-content';
import type { Locale, PublicSite } from '@/lib/model';
import { Button } from './ui';

const update = 'mirbahce-preview-update';
const ready = 'mirbahce-preview-ready';
const selectSection = 'mirbahce-preview-select';
// Adapts the Nero Home iframe handshake and renders the same public components in the iframe.
export function LivePreview({
  site,
  locale,
  pageIndex,
  onSelectSection,
}: {
  site: PublicSite;
  locale: Locale;
  pageIndex: number | null;
  onSelectSection: (key: string) => void;
}) {
  const frame = useRef<HTMLIFrameElement>(null);
  const wrapper = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(560);
  const [phone, setPhone] = useState(false);
  const [loaded, setLoaded] = useState(false);
  useEffect(() => {
    const observer = new ResizeObserver((entries) =>
      setWidth(entries[0].contentRect.width),
    );
    if (wrapper.current) observer.observe(wrapper.current);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    function receive(event: MessageEvent) {
      if (
        event.origin === location.origin &&
        event.source === frame.current?.contentWindow
      ) {
        if (event.data?.type === ready) setLoaded(true);
        if (event.data?.type === selectSection && typeof event.data.section === 'string')
          onSelectSection(event.data.section);
      }
    }
    window.addEventListener('message', receive);
    return () => window.removeEventListener('message', receive);
  }, [onSelectSection]);
  useEffect(() => {
    if (!loaded) return;
    const timer = setTimeout(
      () =>
        frame.current?.contentWindow?.postMessage(
          { type: update, site, locale, pageIndex },
          location.origin,
        ),
      140,
    );
    return () => clearTimeout(timer);
  }, [site, locale, pageIndex, loaded]);
  const viewport = phone ? 390 : 1280;
  const scale = Math.min(1, width / viewport);
  const height = Math.min(900, Math.max(670, Math.round(460 / scale)));
  return (
    <section className="preview-panel">
      <div className="preview-head">
        <strong>Canlı önizleme</strong>
        <div className="segmented">
          <Button
            size="icon"
            variant={!phone ? 'default' : 'ghost'}
            aria-label="Masaüstü önizleme"
            aria-pressed={!phone}
            onClick={() => setPhone(false)}
          >
            <Monitor size={17} />
          </Button>
          <Button
            size="icon"
            variant={phone ? 'default' : 'ghost'}
            aria-label="Mobil önizleme"
            aria-pressed={phone}
            onClick={() => setPhone(true)}
          >
            <Smartphone size={17} />
          </Button>
        </div>
      </div>
      <div
        ref={wrapper}
        className="preview-viewport"
        style={{ height: Math.round(height * scale) }}
      >
        <iframe
          ref={frame}
          src="/admin/site-preview"
          title="Canlı site önizlemesi"
          sandbox="allow-scripts allow-same-origin"
          style={{ width: viewport, height, transform: 'scale(' + scale + ')' }}
          onLoad={() =>
            frame.current?.contentWindow?.postMessage(
              { type: update, site, locale, pageIndex },
              location.origin,
            )
          }
        />
      </div>
      <p>Düzenlemek için önizlemede bir bölüme tıklayın. Değişiklikler yayına alınana kadar taslakta kalır.</p>
    </section>
  );
}
export function PreviewDocument({
  initial,
  data,
}: {
  initial: PublicSite;
  data: Record<Locale, HomeData>;
}) {
  const [draft, setDraft] = useState<{
    site: PublicSite;
    locale: Locale;
    pageIndex: number | null;
  }>({ site: initial, locale: 'tr', pageIndex: null });
  useEffect(() => {
    document.documentElement.lang = draft.locale;
    document.documentElement.dir = draft.locale === 'ar' ? 'rtl' : 'ltr';
  }, [draft.locale]);
  useEffect(() => {
    function receive(event: MessageEvent) {
      const payload = event.data;
      if (
        event.origin === location.origin &&
        event.source === window.parent &&
        payload?.type === update &&
        ['tr', 'en', 'ar', 'ru'].includes(payload.locale) &&
        payload.site &&
        Array.isArray(payload.site.order) &&
        Array.isArray(payload.site.slides)
      ) {
        setDraft({
          site: payload.site,
          locale: payload.locale,
          pageIndex: payload.pageIndex,
        });
      }
    }
    window.addEventListener('message', receive);
    window.parent.postMessage({ type: ready }, location.origin);
    return () => window.removeEventListener('message', receive);
  }, []);
  const { site, locale, pageIndex } = draft;
  const current = data[locale];
  const page = pageIndex === null ? undefined : site.pages[pageIndex];
  return (
    <div
      className="preview-document"
      onClickCapture={(event) => {
        if (event.target instanceof Element && !event.target.closest('button, input, select, textarea, summary')) {
          const section = event.target.closest('main section[id]')?.id
            || (event.target.closest('footer') ? 'footer' : event.target.closest('header') ? 'navigation'
              : event.target.closest('.hero') ? 'hero' : page ? 'pages' : '');
          if (section) window.parent.postMessage({ type: selectSection, section }, location.origin);
        }
        if ((event.target as HTMLElement).closest?.('a, .quick-quote')) {
          event.preventDefault();
          event.stopPropagation();
        }
      }}
      onSubmitCapture={(event) => event.preventDefault()}
    >
      <Header site={site} cats={current.cats} cards={current.cards} locale={locale} />
      {page ? (
        <main className="shell subpage">
          <EditorialContent
            content={page.content}
            gallery={page.gallery}
            locale={locale}
          />
        </main>
      ) : (
        <main>
          <HomeSections site={site} locale={locale} data={current} />
        </main>
      )}
      <Footer site={site} cats={current.cats} locale={locale} />
    </div>
  );
}
