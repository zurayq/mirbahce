import type { Locale } from './model';
export function localizeLink(path: string, locale: Locale) {
  if (!path.startsWith('/') || path.startsWith('//')) return path;
  return path === '/' ? '/' + locale : '/' + locale + path;
}
export function whatsApp(number: string, message: string) {
  return number
    ? 'https://wa.me/' + number + '?text=' + encodeURIComponent(message)
    : '';
}
