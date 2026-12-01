export const productStatuses = [
  ['published', 'Yayında'],
  ['hidden', 'Gizli'],
  ['archived', 'Arşivde'],
] as const;
export const dateTr = (value: string) =>
  new Intl.DateTimeFormat('tr-TR', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Europe/Istanbul',
  }).format(
    new Date(value.includes('T') ? value : value.replace(' ', 'T') + 'Z'),
  );
