'use client';
import { useRef, useState } from 'react';
import { ArrowDown, ArrowUp, ImagePlus, Trash2 } from 'lucide-react';
import type {
  Asset,
  Locale,
  Media,
  Section,
  Seo,
  Translated,
} from '@/lib/model';
import { localeNames, locales } from '@/lib/model';
import { asset } from '@/lib/defaults';
import { Button } from './ui';
import { Picture } from '../pictures';

export function Label({
  name,
  children,
}: {
  name: string;
  children: React.ReactNode;
}) {
  return (
    <label className="admin-field">
      <span>{name}</span>
      {children}
    </label>
  );
}
export function Field({
  name,
  value,
  onChange,
  type = 'text',
  placeholder,
}: {
  name: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  placeholder?: string;
}) {
  return (
    <Label name={name}>
      <input
        type={type}
        value={value}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
      />
    </Label>
  );
}
export function Toggle({
  name,
  value,
  onChange,
}: {
  name: string;
  value: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <label className="admin-check">
      <input
        type="checkbox"
        checked={value}
        onChange={(event) => onChange(event.target.checked)}
      />
      {name}
    </label>
  );
}
export function SelectField({
  name,
  value,
  options,
  onChange,
}: {
  name: string;
  value: string;
  options: readonly (readonly [string, string])[];
  onChange: (value: string) => void;
}) {
  return (
    <Label name={name}>
      <select
        aria-label={name}
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        {options.map(([id, label]) => (
          <option value={id} key={id}>
            {label}
          </option>
        ))}
      </select>
    </Label>
  );
}
export function Translation({
  name,
  value,
  onChange,
  area = false,
  locale,
}: {
  name: string;
  value: Translated;
  onChange: (value: Translated) => void;
  area?: boolean;
  locale?: Locale;
}) {
  return (
    <div className={locale ? 'single-trans' : 'translations'}>
      {(locale ? [locale] : locales).map((lang) => (
        <Label
          key={lang}
          name={locale ? name : name + ' · ' + localeNames[lang]}
        >
          {area ? (
            <textarea
              rows={4}
              dir={lang === 'ar' ? 'rtl' : undefined}
              value={value[lang]}
              onChange={(event) =>
                onChange({ ...value, [lang]: event.target.value })
              }
            />
          ) : (
            <input
              dir={lang === 'ar' ? 'rtl' : undefined}
              value={value[lang]}
              onChange={(event) =>
                onChange({ ...value, [lang]: event.target.value })
              }
            />
          )}
        </Label>
      ))}
    </div>
  );
}
export function LocaleTabs({
  value,
  onChange,
}: {
  value: Locale;
  onChange: (locale: Locale) => void;
}) {
  return (
    <div className="segmented" role="group" aria-label="Düzenleme dili">
      {locales.map((lang) => (
        <Button
          variant={lang === value ? 'default' : 'ghost'}
          size="small"
          key={lang}
          aria-pressed={value === lang}
          onClick={() => onChange(lang)}
        >
          {localeNames[lang]}
        </Button>
      ))}
    </div>
  );
}
export function MultiPicker({
  name,
  value,
  options,
  onChange,
}: {
  name: string;
  value: string[];
  options: readonly (readonly [string, string])[];
  onChange: (ids: string[]) => void;
}) {
  const [query, setQuery] = useState('');
  const matching = options.filter(([, label]) =>
    label.toLocaleLowerCase('tr').includes(query.toLocaleLowerCase('tr')),
  );
  return (
    <fieldset className="multi-picker">
      <legend>
        {name} ({value.length})
      </legend>
      {options.length > 8 && (
        <input
          aria-label={name + ' ara'}
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Ara…"
        />
      )}
      <div>
        {matching.map(([id, label]) => (
          <Toggle
            key={id}
            name={label}
            value={value.includes(id)}
            onChange={(checked) =>
              onChange(
                checked ? [...value, id] : value.filter((item) => item !== id),
              )
            }
          />
        ))}
      </div>
    </fieldset>
  );
}
export function Feedback({
  message,
  error,
}: {
  message: string;
  error: string;
}) {
  return error ? (
    <p className="admin-feedback error" role="alert">
      {error}
    </p>
  ) : message ? (
    <p className="admin-feedback" role="status">
      {message}
    </p>
  ) : null;
}
export async function uploadFile(file: File, alt: string) {
  const url =
    '/api/admin/media?' + new URLSearchParams({ filename: file.name, alt });
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': file.type },
    body: file,
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Görsel yüklenemedi.');
  return data as Media;
}
export function UploadButton({
  onAdd,
  multiple = false,
}: {
  onAdd: (items: Media[]) => void;
  multiple?: boolean;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function upload(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true);
    setError('');
    const result: Media[] = [];
    try {
      for (const file of Array.from(files).slice(0, 24))
        result.push(await uploadFile(file, ''));
    } catch (problem) {
      setError(
        problem instanceof Error ? problem.message : 'Görsel yüklenemedi.',
      );
    } finally {
      if (result.length) onAdd(result);
      if (input.current) input.current.value = '';
      setBusy(false);
    }
  }
  return (
    <div className="upload-inline">
      <input
        ref={input}
        type="file"
        hidden
        accept="image/jpeg,image/png,image/webp,image/avif"
        multiple={multiple}
        onChange={(event) => void upload(event.target.files)}
      />
      <Button
        variant="secondary"
        size="small"
        disabled={busy}
        onClick={() => input.current?.click()}
      >
        <ImagePlus size={16} />
        {busy ? 'Yükleniyor…' : 'Görsel yükle'}
      </Button>
      <Feedback message="" error={error} />
    </div>
  );
}
export function AssetField({
  name,
  value,
  onChange,
  media,
  onUpload,
  locale,
}: {
  name: string;
  value: Asset;
  onChange: (value: Asset) => void;
  media: Media[];
  onUpload: (items: Media[]) => void;
  locale?: Locale;
}) {
  return (
    <fieldset className="asset-editor">
      <legend>{name}</legend>
      <div className="asset-flex">
        {value.src && (
          <div className="asset-preview">
            <Picture image={value} locale={locale || 'tr'} sizes="110px" />
          </div>
        )}
        <div>
          <Field
            name="Görsel yolu"
            value={value.src}
            onChange={(src) => onChange({ ...value, src })}
            placeholder="/media/…"
          />
          <SelectField
            name="Medya kütüphanesinden seç"
            value={value.src.startsWith('/media/') ? value.src.slice(7) : ''}
            onChange={(id) => {
              const item = media.find((file) => file.id === id);
              if (item) onChange(asset('/media/' + id, item.alt));
            }}
            options={[
              ['', 'Görsel seçin'],
              ...media.map((item) => [item.id, item.filename] as const),
            ]}
          />
          <UploadButton
            onAdd={(items) => {
              onUpload(items);
              onChange(asset('/media/' + items[0].id, items[0].alt));
            }}
          />
        </div>
      </div>
      {value.src && (
        <details>
          <summary>Görsel odak noktası (%)</summary>
          <div className="admin-two">
            {(['desktop', 'mobile'] as const).flatMap((device) =>
              (['x', 'y'] as const).map((axis) => {
                const focal = value.focal || {
                  desktop: { x: 50, y: 50 },
                  mobile: { x: 50, y: 50 },
                };
                const label =
                  (device === 'desktop' ? 'Masaüstü' : 'Mobil') +
                  ' ' +
                  (axis === 'x' ? 'yatay' : 'dikey');
                return (
                  <label className="admin-field" key={device + axis}>
                    {label}
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={focal[device][axis]}
                      onChange={(event) =>
                        onChange({
                          ...value,
                          focal: {
                            ...focal,
                            [device]: {
                              ...focal[device],
                              [axis]: Math.min(
                                100,
                                Math.max(0, Number(event.target.value)),
                              ),
                            },
                          },
                        })
                      }
                    />
                  </label>
                );
              }),
            )}
          </div>
        </details>
      )}
      <Translation
        name="Alternatif metin"
        value={value.alt}
        onChange={(alt) => onChange({ ...value, alt })}
        locale={locale}
      />
    </fieldset>
  );
}
export function MetaFields({
  value,
  onChange,
  locale,
  media,
  onUpload,
}: {
  value: Seo;
  onChange: (value: Seo) => void;
  locale?: Locale;
  media?: Media[];
  onUpload?: (items: Media[]) => void;
}) {
  return (
    <div className="admin-fields">
      <Translation
        name="SEO başlığı"
        value={value.title}
        onChange={(title) => onChange({ ...value, title })}
        locale={locale}
      />
      <Translation
        name="Meta açıklaması"
        value={value.description}
        onChange={(description) => onChange({ ...value, description })}
        area
        locale={locale}
      />
      {media && onUpload ? (
        <AssetField
          name="Sosyal paylaşım görseli"
          value={asset(value.image)}
          onChange={(next) => onChange({ ...value, image: next.src })}
          media={media}
          onUpload={onUpload}
          locale={locale}
        />
      ) : (
        <Field
          name="Sosyal paylaşım görseli"
          value={value.image}
          onChange={(image) => onChange({ ...value, image })}
        />
      )}
      <Field
        name="Kanonik adres"
        value={value.canonical}
        onChange={(canonical) => onChange({ ...value, canonical })}
      />
      <Toggle
        name="Arama motorlarında yayınla"
        value={value.index}
        onChange={(index) => onChange({ ...value, index })}
      />
    </div>
  );
}
export function SectionFields({
  value,
  onChange,
  locale,
  media,
  onUpload,
  withImage = true,
}: {
  value: Section;
  onChange: (value: Section) => void;
  locale: Locale;
  media: Media[];
  onUpload: (items: Media[]) => void;
  withImage?: boolean;
}) {
  return (
    <div className="admin-fields">
      <Translation
        name="Üst başlık"
        locale={locale}
        value={value.eyebrow}
        onChange={(eyebrow) => onChange({ ...value, eyebrow })}
      />
      <Translation
        name="Başlık"
        locale={locale}
        value={value.title}
        onChange={(title) => onChange({ ...value, title })}
      />
      <Translation
        name="Açıklama"
        locale={locale}
        value={value.description}
        onChange={(description) => onChange({ ...value, description })}
        area
      />
      <Translation
        name="Düğme metni"
        locale={locale}
        value={value.button}
        onChange={(button) => onChange({ ...value, button })}
      />
      <Field
        name="Düğme adresi"
        value={value.href}
        onChange={(href) => onChange({ ...value, href })}
        placeholder="/urunler"
      />
      {withImage && (
        <AssetField
          name="Görsel"
          value={value.image}
          onChange={(image) => onChange({ ...value, image })}
          media={media}
          onUpload={onUpload}
          locale={locale}
        />
      )}
    </div>
  );
}
export function reorder<T>(items: T[], index: number, to: number) {
  if (to < 0 || to >= items.length) return items;
  const copy = [...items];
  const [item] = copy.splice(index, 1);
  copy.splice(to, 0, item);
  return copy;
}
export function RowActions({
  index,
  total,
  move,
  remove,
}: {
  index: number;
  total: number;
  move: (to: number) => void;
  remove?: () => void;
}) {
  return (
    <div className="row-actions">
      <Button
        size="icon"
        variant="secondary"
        aria-label="Yukarı taşı"
        disabled={index === 0}
        onClick={() => move(index - 1)}
      >
        <ArrowUp size={16} />
      </Button>
      <Button
        size="icon"
        variant="secondary"
        aria-label="Aşağı taşı"
        disabled={index === total - 1}
        onClick={() => move(index + 1)}
      >
        <ArrowDown size={16} />
      </Button>
      {remove && (
        <Button
          size="icon"
          variant="danger"
          aria-label="Kaldır"
          onClick={remove}
        >
          <Trash2 size={16} />
        </Button>
      )}
    </div>
  );
}
