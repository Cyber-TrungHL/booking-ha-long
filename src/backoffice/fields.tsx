import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { ArrowLeft, ArrowRight, Check, ImagePlus, Images, Search, Star, Trash2 } from 'lucide-react';
import { Field, Input, Select, Textarea } from '@/components/ui/form';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/overlay';
import { Img } from '@/components/media/Img';
import { PHOTOS, type Photo } from '@/data/photos';
import type { ImageRef } from '@/types/models';
import { cn, matchText } from '@/utils/format';
import { Toggle } from './ui';
import '@/styles/office-product.css';

/* ============================== BẢN NHÁP ============================== */
type Obj = Record<string, unknown>;

function getIn(o: unknown, path: string): unknown {
  return path.split('.').reduce<unknown>((cur, k) => (cur && typeof cur === 'object' ? (cur as Obj)[k] : undefined), o);
}
function setIn<T>(o: T, path: string, v: unknown): T {
  const [k, ...rest] = path.split('.');
  const base: Obj = Array.isArray(o) ? ([...o] as unknown as Obj) : { ...((o as Obj) ?? {}) };
  base[k] = rest.length ? setIn(base[k], rest.join('.'), v) : v;
  return base as T;
}

/** Trạng thái form dạng đối tượng với đường dẫn "a.b.c" – dùng cho các biểu mẫu quản trị nhiều trường. */
export function useDraft<T extends object>(initial: T) {
  const [draft, setDraft] = useState<T>(initial);
  const [dirty, setDirty] = useState(false);
  const get = useCallback((path: string) => getIn(draft, path), [draft]);
  const set = useCallback((path: string, v: unknown) => {
    setDraft((d) => setIn(d, path, v));
    setDirty(true);
  }, []);
  const reset = useCallback((next: T) => {
    setDraft(next);
    setDirty(false);
  }, []);
  return { draft, get, set, reset, dirty, setDirty };
}
export type Draft = ReturnType<typeof useDraft<object>>;

interface Base {
  f: Pick<Draft, 'get' | 'set'>;
  path: string;
  label: ReactNode;
  hint?: ReactNode;
  required?: boolean;
  error?: string;
  className?: string;
}

export function TextF({ f, path, label, hint, required, error, className, placeholder, type = 'text' }: Base & { placeholder?: string; type?: string }) {
  return (
    <Field label={label} hint={hint} required={required} error={error} className={className}>
      {(p) => <Input {...p} data-path={path} type={type} placeholder={placeholder} value={String(f.get(path) ?? '')} onChange={(e) => f.set(path, e.target.value)} />}
    </Field>
  );
}

/** Ô nhiều dòng cao theo nội dung, tối thiểu `rows` dòng */
export const growFrom = (rows: number) => ({ minHeight: rows * 25 + 26 });

export function AreaF({ f, path, label, hint, required, error, className, rows = 4, placeholder }: Base & { rows?: number; placeholder?: string }) {
  return (
    <Field label={label} hint={hint} required={required} error={error} className={className}>
      {(p) => <Textarea {...p} data-path={path} className="office-grow" style={growFrom(rows)} rows={rows} placeholder={placeholder} value={String(f.get(path) ?? '')} onChange={(e) => f.set(path, e.target.value)} />}
    </Field>
  );
}

export function NumF({ f, path, label, hint, required, error, className, min = 0, max, step = 1, suffix, nullable }: Base & { min?: number; max?: number; step?: number; suffix?: string; nullable?: boolean }) {
  const v = f.get(path);
  return (
    <Field label={label} hint={hint} required={required} error={error} className={className}>
      {(p) => (
        <div className="relative">
          <Input
            {...p}
            data-path={path}
            type="number"
            inputMode="decimal"
            min={min}
            max={max}
            step={step}
            className={suffix ? 'pr-14' : undefined}
            value={v === null || v === undefined ? '' : String(v)}
            onChange={(e) => f.set(path, e.target.value === '' ? (nullable ? null : 0) : Number(e.target.value))}
          />
          {suffix && <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-[14px] text-muted">{suffix}</span>}
        </div>
      )}
    </Field>
  );
}

/** Tỷ lệ lưu dạng 0..1, nhập dạng % */
export function PercentF({ f, path, label, hint, error, className, max = 100 }: Base & { max?: number }) {
  const v = f.get(path);
  return (
    <Field label={label} hint={hint} error={error} className={className}>
      {(p) => (
        <div className="relative">
          <Input
            {...p}
            type="number"
            inputMode="decimal"
            min={0}
            max={max}
            step={0.5}
            className="pr-10"
            value={typeof v === 'number' ? String(Math.round(v * 10000) / 100) : ''}
            onChange={(e) => f.set(path, e.target.value === '' ? 0 : Number(e.target.value) / 100)}
          />
          <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-[14px] text-muted">%</span>
        </div>
      )}
    </Field>
  );
}

export function SelectF<V extends string>({ f, path, label, hint, required, error, className, options }: Base & { options: { value: V; label: string }[] }) {
  return (
    <Field label={label} hint={hint} required={required} error={error} className={className}>
      {(p) => (
        <Select {...p} data-path={path} value={String(f.get(path) ?? '')} onChange={(e) => f.set(path, e.target.value)}>
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </Select>
      )}
    </Field>
  );
}

/** Danh sách chuỗi – mỗi dòng một mục */
export function LinesF({ f, path, label, hint, required, error, className, rows = 4, placeholder }: Base & { rows?: number; placeholder?: string }) {
  const arr = (f.get(path) as string[] | undefined) ?? [];
  const [text, setText] = useState(arr.join('\n'));
  return (
    <Field label={label} hint={hint ?? 'Mỗi dòng một mục'} required={required} error={error} className={className}>
      {(p) => (
        <Textarea
          {...p}
          data-path={path}
          className="office-grow"
          style={growFrom(rows)}
          rows={rows}
          placeholder={placeholder}
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            f.set(
              path,
              e.target.value
                .split('\n')
                .map((s) => s.trim())
                .filter(Boolean),
            );
          }}
        />
      )}
    </Field>
  );
}

export function BoolF({ f, path, label, description, disabled }: { f: Pick<Draft, 'get' | 'set'>; path: string; label: ReactNode; description?: ReactNode; disabled?: boolean }) {
  return <Toggle checked={!!f.get(path)} onChange={(v) => f.set(path, v)} label={label} description={description} disabled={disabled} />;
}

/** Chọn nhiều dạng chip */
export function ChipsF<V extends string | number>({ f, path, label, options, hint }: { f: Pick<Draft, 'get' | 'set'>; path: string; label: ReactNode; options: { value: V; label: string }[]; hint?: ReactNode }) {
  const sel = (f.get(path) as V[] | undefined) ?? [];
  return (
    <fieldset>
      <legend className="mb-2.5 text-[13.5px] font-medium text-navy">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => {
          const on = sel.includes(o.value);
          return (
            <button
              key={String(o.value)}
              type="button"
              aria-pressed={on}
              onClick={() => f.set(path, on ? sel.filter((x) => x !== o.value) : [...sel, o.value])}
              className="office-chip"
            >
              {on && <Check className="size-4 shrink-0" aria-hidden />}
              {o.label}
            </button>
          );
        })}
      </div>
      {hint && <p className="mt-1.5 text-[13.5px] text-muted">{hint}</p>}
    </fieldset>
  );
}

/* ============================== ẢNH ============================== */
const PHOTO_LIST: Photo[] = Object.values(PHOTOS);

const ICON_BTN = 'grid size-11 shrink-0 place-items-center rounded-full text-navy hover:bg-mist disabled:pointer-events-none disabled:opacity-30';
const altShort = (im: ImageRef) => im.alt.trim().length < 3;

/** Chọn ảnh từ thư viện ảnh đã kiểm tra bản quyền (Wikimedia Commons). Ảnh đầu tiên là ảnh bìa. */
export function ImagesF({ value, onChange, label = 'Ảnh', max = 12, single, error }: { value: ImageRef[]; onChange: (v: ImageRef[]) => void; label?: ReactNode; max?: number; single?: boolean; error?: string }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const list = useMemo(() => PHOTO_LIST.filter((p) => !q || matchText(`${p.alt} ${p.place} ${p.id}`, q)), [q]);
  const move = (i: number, d: -1 | 1) => {
    const next = [...value];
    [next[i], next[i + d]] = [next[i + d], next[i]];
    onChange(next);
  };
  const toCover = (i: number) => onChange([value[i], ...value.filter((_, j) => j !== i)]);
  const remove = (i: number) => onChange(value.filter((_, j) => j !== i));
  const setAlt = (i: number, alt: string) => onChange(value.map((x, j) => (j === i ? { ...x, alt } : x)));
  const [cover, ...rest] = value;
  const full = value.length >= max;
  return (
    <div className="office-img">
      {(label || error) && (
        <p className="mb-2.5 flex flex-wrap items-baseline gap-x-3 gap-y-1 text-[13.5px] font-medium text-navy">
          {label}
          {error && (
            <span className="text-[14px] text-danger" role="alert">
              {error}
            </span>
          )}
        </p>
      )}
      {cover ? (
        <div className="office-img-cover">
          <div className="office-img-photo">
            <Img src={cover.src} alt={cover.alt} sizes="(min-width: 1024px) 460px, 100vw" />
          </div>
          <div className="min-w-0">
            {!single && (
              <>
                <p className="text-[15.5px] font-bold text-navy">Ảnh bìa</p>
                <p className="mb-3 mt-0.5 text-[14px] text-muted">Khách thấy ảnh này đầu tiên.</p>
              </>
            )}
            <label className="block">
              <span className="mb-1.5 block text-[13.5px] font-medium text-navy">Mô tả ảnh</span>
              <Textarea aria-label="Mô tả ảnh 1" aria-invalid={altShort(cover) || undefined} rows={2} className="office-grow" style={growFrom(2)} value={cover.alt} onChange={(e) => setAlt(0, e.target.value)} />
            </label>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {single && (
                <Button variant="outline" className="px-4" onClick={() => setOpen(true)}>
                  <Images /> Đổi ảnh
                </Button>
              )}
              {!single && rest.length > 0 && (
                <Button variant="outline" className="px-4" onClick={() => move(0, 1)}>
                  <ArrowRight /> Chuyển ra sau
                </Button>
              )}
              <Button variant="ghost" className="px-4 text-danger hover:bg-danger-50" onClick={() => remove(0)}>
                <Trash2 /> Bỏ ảnh
              </Button>
            </div>
          </div>
        </div>
      ) : (
        <button type="button" onClick={() => setOpen(true)} className="office-img-add" data-empty="true" data-single={single}>
          <ImagePlus className="size-7" aria-hidden />
          <span className="text-[15.5px] font-bold">Chọn ảnh{single ? '' : ' bìa'}</span>
        </button>
      )}
      {!single && cover && (
        <ul className="office-img-grid">
          {rest.map((im, k) => {
            const i = k + 1;
            return (
              <li key={im.src} className="office-img-item">
                <div className="office-img-photo">
                  <Img src={im.src} alt={im.alt} sizes="260px" />
                </div>
                <div className="min-w-0">
                  <Input aria-label={`Mô tả ảnh ${i + 1}`} placeholder="Mô tả ảnh" aria-invalid={altShort(im) || undefined} title={im.alt} className="h-11 text-[14.5px]" value={im.alt} onChange={(e) => setAlt(i, e.target.value)} />
                  <div className="mt-1 flex items-center">
                    <button type="button" className={ICON_BTN} onClick={() => move(i, -1)} aria-label={`Chuyển ảnh ${i + 1} lên trước`} title="Chuyển lên trước">
                      <ArrowLeft className="size-[18px]" />
                    </button>
                    <button type="button" className={ICON_BTN} disabled={i === value.length - 1} onClick={() => move(i, 1)} aria-label={`Chuyển ảnh ${i + 1} ra sau`} title="Chuyển ra sau">
                      <ArrowRight className="size-[18px]" />
                    </button>
                    <button type="button" className="office-img-lead" onClick={() => toCover(i)} aria-label={`Đặt ảnh ${i + 1} làm ảnh bìa`} title="Đặt làm ảnh bìa">
                      <Star className="size-[18px]" />
                      <span>Làm bìa</span>
                    </button>
                    <button type="button" className={cn(ICON_BTN, 'ml-auto text-danger hover:bg-danger-50')} onClick={() => remove(i)} aria-label={`Bỏ ảnh ${i + 1}`} title="Bỏ ảnh">
                      <Trash2 className="size-[18px]" />
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
          {!full && (
            <li>
              <button type="button" onClick={() => setOpen(true)} className="office-img-add">
                <ImagePlus className="size-6" aria-hidden />
                <span className="text-[14.5px] font-bold">Thêm ảnh</span>
              </button>
            </li>
          )}
        </ul>
      )}
      <Modal
        open={open}
        onOpenChange={setOpen}
        size="xl"
        title="Thư viện ảnh"
        description="Ảnh thật về Hạ Long – Quảng Ninh, đã kiểm tra giấy phép sử dụng. Mỗi ảnh ghi rõ địa điểm chụp."
        footer={
          !single && (
            <div className="flex items-center justify-between gap-4">
              <p className="text-[14.5px] text-muted" role="status">
                Đã chọn {value.length}/{max} ảnh
              </p>
              <Button onClick={() => setOpen(false)}>Xong</Button>
            </div>
          )
        }
      >
        <div className="sticky -top-5 z-10 -mx-1 -mt-5 mb-1 bg-white px-1 pb-3 pt-5">
          <Search className="pointer-events-none absolute left-5 top-[35px] size-[18px] text-muted" aria-hidden />
          <Input aria-label="Tìm ảnh" className="pl-11" placeholder="Bãi Cháy, cabin, kayak…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        {list.length === 0 && <p className="py-12 text-center text-[15px] text-muted">Không có ảnh nào khớp “{q}”.</p>}
        <ul className="grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-3 sm:gap-x-4 lg:grid-cols-4">
          {list.map((p) => {
            const used = value.some((v) => v.src === p.id);
            return (
              <li key={p.id}>
                <button
                  type="button"
                  disabled={used}
                  onClick={() => {
                    const ref = { src: p.id, alt: p.alt };
                    onChange(single ? [ref] : [...value, ref]);
                    if (single || value.length + 1 >= max) setOpen(false);
                  }}
                  className="office-img-pick"
                >
                  <span className="office-img-photo">
                    <Img src={p.id} alt="" sizes="240px" />
                    {used && (
                      <span className="office-img-used">
                        <Check className="size-4" aria-hidden /> Đã chọn
                      </span>
                    )}
                  </span>
                  <span className="mt-2 block truncate text-[14.5px] font-bold text-navy">{p.place}</span>
                  <span className="line-clamp-2 text-[13.5px] leading-snug text-muted">{p.alt}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </Modal>
    </div>
  );
}

export function SectionTitle({ children, actions }: { children: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
      <h2 className="office-h2">{children}</h2>
      {actions}
    </div>
  );
}

export { Button };
