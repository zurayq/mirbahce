import type { MetadataRoute } from 'next';
import { publicSite, publicUrl } from '@/lib/store';
export const dynamic = 'force-dynamic';
export default async function robots(): Promise<MetadataRoute.Robots> {
  const settings = await publicSite();
  return {
    rules: {
      userAgent: '*',
      disallow: settings.seo.index
        ? [
            '/admin/',
            '/api/',
            '/tr/teklif',
            '/en/teklif',
            '/ar/teklif',
            '/ru/teklif',
            '/*/odeme',
            '/*/siparis/',
          ]
        : '/',
    },
    sitemap: settings.seo.index ? publicUrl('/sitemap.xml') : undefined,
  };
}
