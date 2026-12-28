import { useCallback, useMemo, useState, type ReactNode } from 'react';
import { ArrowLeft, ArrowRight, ImagePlus, Search, X } from 'lucide-react';
import { Field, Input, Select, Textarea } from '@/components/ui/form';
import { Button } from '@/components/ui/button';
import { Modal } from '@/components/ui/overlay';
import { Img } from '@/components/media/Img';
import { PHOTOS, type Photo } from '@/data/photos';
import type { ImageRef } from '@/types/models';
import { cn, matchText } from '@/utils/format';
import { Toggle } from './ui';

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
      {(p) => <Input {...p} type={type} placeholder={placeholder} value={String(f.get(path) ?? '')} onChange={(e) => f.set(path, e.target.value)} />}
    </Field>
  );
}

export function AreaF({ f, path, label, hint, required, error, className, rows = 4, placeholder }: Base & { rows?: number; placeholder?: string }) {
  return (
    <Field label={label} hint={hint} required={required} error={error} className={className}>
      {(p) => <Textarea {...p} rows={rows} placeholder={placeholder} value={String(f.get(path) ?? '')} onChange={(e) => f.set(path, e.target.value)} />}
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
        <Select {...p} value={String(f.get(path) ?? '')} onChange={(e) => f.set(path, e.target.value)}>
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
      <legend className="mb-2 text-[14.5px] font-medium text-ink">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => {
          const on = sel.includes(o.value);
          return (
            <button
              key={String(o.value)}
              type="button"
              aria-pressed={on}
              onClick={() => f.set(path, on ? sel.filter((x) => x !== o.value) : [...sel, o.value])}
              className={cn('min-h-[36px] rounded-full border px-3.5 text-[14px] transition-colors', on ? 'border-teal bg-teal text-white' : 'border-line bg-white text-ink hover:border-teal')}
            >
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

/** Chọn ảnh từ thư viện ảnh đã kiểm tra bản quyền (Wikimedia Commons). Ảnh đầu tiên là ảnh bìa. */
export function ImagesF({ value, onChange, label = 'Ảnh', max = 12, single }: { value: ImageRef[]; onChange: (v: ImageRef[]) => void; label?: ReactNode; max?: number; single?: boolean }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const list = useMemo(() => PHOTO_LIST.filter((p) => !q || matchText(`${p.alt} ${p.place} ${p.id}`, q)), [q]);
  const move = (i: number, d: -1 | 1) => {
    const next = [...value];
    [next[i], next[i + d]] = [next[i + d], next[i]];
    onChange(next);
  };
  return (
    <div>
      <p className="mb-2 text-[14.5px] font-medium text-ink">{label}</p>
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {value.map((im, i) => (
          <li key={im.src + i} className="overflow-hidden rounded-[12px] border border-line bg-white">
            <div className="relative aspect-[4/3] bg-mist">
              <Img src={im.src} alt={im.alt} sizes="200px" className="absolute inset-0 size-full" />
              {i === 0 && !single && <span className="absolute left-2 top-2 rounded-full bg-navy/85 px-2 py-0.5 text-[13.5px] font-semibold text-white">Ảnh bìa</span>}
            </div>
            <div className="p-2">
              <Input aria-label={`Mô tả ảnh ${i + 1}`} className="h-9 text-[14px]" value={im.alt} onChange={(e) => onChange(value.map((x, j) => (j === i ? { ...x, alt: e.target.value } : x)))} />
              <div className="mt-1.5 flex items-center justify-between">
                <div className="flex">
                  {!single && (
                    <>
                      <button type="button" className="grid size-9 place-items-center rounded-full text-muted hover:bg-admin disabled:opacity-30" disabled={i === 0} onClick={() => move(i, -1)} aria-label="Chuyển lên trước">
                        <ArrowLeft className="size-4" />
                      </button>
                      <button type="button" className="grid size-9 place-items-center rounded-full text-muted hover:bg-admin disabled:opacity-30" disabled={i === value.length - 1} onClick={() => move(i, 1)} aria-label="Chuyển ra sau">
                        <ArrowRight className="size-4" />
                      </button>
                    </>
                  )}
                </div>
                <button type="button" className="grid size-9 place-items-center rounded-full text-danger hover:bg-danger-50" onClick={() => onChange(value.filter((_, j) => j !== i))} aria-label="Bỏ ảnh">
                  <X className="size-4" />
                </button>
              </div>
            </div>
          </li>
        ))}
        {(single ? value.length === 0 : value.length < max) && (
          <li>
            <button type="button" onClick={() => setOpen(true)} className="grid aspect-[4/3] w-full place-items-center rounded-[12px] border border-dashed border-line-strong bg-white text-[14px] text-muted hover:border-teal hover:text-teal">
              <span className="flex flex-col items-center gap-1.5">
                <ImagePlus className="size-6" aria-hidden />
                {single ? 'Chọn ảnh' : 'Thêm ảnh'}
              </span>
            </button>
          </li>
        )}
      </ul>
      <Modal open={open} onOpenChange={setOpen} size="xl" title="Thư viện ảnh" description="Ảnh thật về Hạ Long – Quảng Ninh, đã kiểm tra giấy phép sử dụng. Mỗi ảnh ghi rõ địa điểm chụp.">
        <div className="relative mb-4">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
          <Input aria-label="Tìm ảnh" className="pl-10" placeholder="Tìm theo địa điểm hoặc nội dung: Bãi Cháy, cabin, kayak…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <ul className="grid max-h-[60vh] grid-cols-2 gap-3 overflow-y-auto pr-1 sm:grid-cols-3 lg:grid-cols-4">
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
                  className="group block w-full overflow-hidden rounded-[12px] border border-line text-left disabled:opacity-40"
                >
                  <div className="relative aspect-[4/3] bg-mist">
                    <Img src={p.id} alt="" sizes="220px" className="absolute inset-0 size-full transition-transform group-hover:scale-[1.03]" />
                  </div>
                  <p className="truncate px-2.5 pt-2 text-[13.5px] font-semibold text-navy">{p.place}</p>
                  <p className="line-clamp-2 px-2.5 pb-2 text-[13.5px] text-muted">{used ? 'Đã chọn' : p.alt}</p>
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
    <div className="mb-4 flex items-center justify-between gap-3">
      <h2 className="text-[16px] font-semibold text-navy">{children}</h2>
      {actions}
    </div>
  );
}

export { Button };
