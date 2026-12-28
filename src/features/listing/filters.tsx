import { useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Check, ChevronDown, SlidersHorizontal, X } from 'lucide-react';
import { Modal } from '@/components/ui/overlay';
import { Button } from '@/components/ui/button';
import { cn, formatVND } from '@/utils/format';
import '@/styles/list.css';

export interface FilterOption {
  value: string;
  label: string;
  count?: number;
}

export type FilterDef =
  | { key: string; label: string; type: 'single'; options: FilterOption[] }
  | { key: string; label: string; type: 'multi'; options: FilterOption[] }
  | { key: string; label: string; type: 'price'; max: number; step?: number };

/** Đọc / ghi bộ lọc trên URL để chia sẻ link và giữ trạng thái khi quay lại. */
export function useUrlFilters() {
  const [params, setParams] = useSearchParams();
  const get = (k: string) => params.get(k) ?? '';
  const getList = (k: string) => (params.get(k) ?? '').split(',').filter(Boolean);
  const setValue = (k: string, v: string | string[] | null) => {
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        const val = Array.isArray(v) ? v.join(',') : v;
        if (val) next.set(k, val);
        else next.delete(k);
        next.delete('trang');
        return next;
      },
      { replace: true },
    );
  };
  /** Ghi nhiều tham số trong một lần cập nhật URL (tránh các lần ghi đè lẫn nhau). */
  const setMany = (patch: Record<string, string | null>) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        for (const [k, v] of Object.entries(patch)) {
          if (v) next.set(k, v);
          else next.delete(k);
        }
        next.delete('trang');
        return next;
      },
      { replace: true },
    );
  const clear = (keys: string[]) =>
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        keys.forEach((k) => next.delete(k));
        next.delete('trang');
        return next;
      },
      { replace: true },
    );
  return { params, get, getList, setValue, setMany, clear };
}

export function activeFilterCount(defs: FilterDef[], params: URLSearchParams) {
  return defs.filter((d) => params.get(d.key)).length;
}

function FilterGroup({ def, value, onChange }: { def: FilterDef; value: string; onChange: (v: string | null) => void }) {
  if (def.type === 'price') {
    const current = Number(value) || def.max;
    return (
      <fieldset>
        <legend className="text-[16px] font-bold text-navy">{def.label}</legend>
        <p className="mt-1 text-[15px] text-muted">{value ? `Tối đa ${formatVND(current)}` : 'Mọi mức giá'}</p>
        <input
          type="range"
          min={0}
          max={def.max}
          step={def.step ?? 100_000}
          value={current}
          onChange={(e) => onChange(Number(e.target.value) >= def.max ? null : e.target.value)}
          className="list-range"
          style={{ '--v': `${(current / def.max) * 100}%` } as CSSProperties}
          aria-label={def.label}
          aria-valuetext={`Tối đa ${formatVND(current)}`}
        />
      </fieldset>
    );
  }
  const list = def.type === 'multi' ? value.split(',').filter(Boolean) : [value];
  const toggle = (v: string) => {
    if (def.type === 'single') return onChange(value === v ? null : v);
    const next = list.includes(v) ? list.filter((x) => x !== v) : [...list, v];
    onChange(next.length ? next.join(',') : null);
  };
  return (
    <fieldset>
      <legend className="mb-1 text-[16px] font-bold text-navy">{def.label}</legend>
      <ul>
        {def.options.map((o) => {
          const on = list.includes(o.value);
          const disabled = o.count === 0 && !on;
          return (
            <li key={o.value}>
              <button
                type="button"
                role={def.type === 'single' ? 'radio' : 'checkbox'}
                aria-checked={on}
                disabled={disabled}
                onClick={() => toggle(o.value)}
                className={cn('group flex min-h-11 w-full items-center gap-3 rounded-lg text-left text-[15px] hover:text-teal disabled:cursor-not-allowed disabled:text-subtle', on ? 'font-bold text-navy' : 'text-ink')}
              >
                <span className={cn('grid size-5 shrink-0 place-items-center border transition-colors', def.type === 'single' ? 'rounded-full' : 'rounded-[6px]', on ? 'border-teal bg-teal text-white' : disabled ? 'border-line-strong' : 'border-muted/80 bg-white group-hover:border-teal')}>
                  {on && (def.type === 'single' ? <span className="size-2 rounded-full bg-white" /> : <Check className="size-3.5" strokeWidth={3} />)}
                </span>
                <span className="flex-1">{o.label}</span>
              </button>
            </li>
          );
        })}
      </ul>
    </fieldset>
  );
}

export function FilterPanel({ defs, f }: { defs: FilterDef[]; f: ReturnType<typeof useUrlFilters> }) {
  return (
    <div className="space-y-8">
      {defs.map((d) => (
        <FilterGroup key={d.key} def={d} value={f.get(d.key)} onChange={(v) => f.setValue(d.key, v)} />
      ))}
    </div>
  );
}

/** Thanh chip các bộ lọc đang chọn, bấm để bỏ từng điều kiện. */
export function ActiveChips({ defs, f }: { defs: FilterDef[]; f: ReturnType<typeof useUrlFilters> }) {
  const chips: { key: string; value: string; label: string }[] = [];
  for (const d of defs) {
    const raw = f.get(d.key);
    if (!raw) continue;
    if (d.type === 'price') chips.push({ key: d.key, value: raw, label: `Tối đa ${formatVND(Number(raw))}` });
    else
      raw
        .split(',')
        .filter(Boolean)
        .forEach((v) => chips.push({ key: d.key, value: v, label: d.options.find((o) => o.value === v)?.label ?? v }));
  }
  if (!chips.length) return null;
  return (
    <div className="flex flex-wrap items-center gap-2">
      {chips.map((c) => (
        <button
          key={`${c.key}-${c.value}`}
          type="button"
          onClick={() => {
            const d = defs.find((x) => x.key === c.key)!;
            if (d.type === 'multi') f.setValue(c.key, f.getList(c.key).filter((v) => v !== c.value));
            else f.setValue(c.key, null);
          }}
          className="inline-flex min-h-10 items-center gap-2 rounded-full bg-mist px-4 text-[15px] font-semibold text-teal transition-colors hover:bg-teal hover:text-white pointer-coarse:min-h-11"
          aria-label={`Bỏ lọc ${c.label}`}
        >
          {c.label} <X className="size-4" aria-hidden />
        </button>
      ))}
      <button type="button" onClick={() => f.clear(defs.map((d) => d.key))} className="min-h-10 px-2 text-[15px] font-semibold text-muted underline-offset-4 hover:text-navy hover:underline pointer-coarse:min-h-11">
        Xoá tất cả
      </button>
    </div>
  );
}

export interface SortOption {
  value: string;
  label: string;
}

/** Khung trang danh sách: tiêu đề, công cụ, cột lọc (desktop) / sheet lọc (mobile), kết quả. */
export function ListingShell({
  header,
  defs,
  sorts,
  total,
  unitLabel,
  children,
  aside,
}: {
  header: ReactNode;
  defs: FilterDef[];
  sorts: SortOption[];
  total: number;
  unitLabel: string;
  children: ReactNode;
  aside?: ReactNode;
}) {
  const f = useUrlFilters();
  const [open, setOpen] = useState(false);
  const count = useMemo(() => activeFilterCount(defs, f.params), [defs, f.params]);
  const sort = f.get('sap-xep') || sorts[0]?.value;
  return (
    <>
      {header}
      <div className="container-wide grid gap-x-10 pb-20 pt-[84px] lg:grid-cols-[248px_1fr] lg:pb-28 lg:pt-24 xl:gap-x-16">
        <aside className="-mt-4 hidden lg:block" aria-label="Bộ lọc">
          <div className="list-filters sticky top-[80px] -mx-3 max-h-[calc(100dvh-80px)] overflow-y-auto px-3 pb-16 pt-4">
            <div className="mb-4 flex min-h-11 items-center justify-between">
              <p className="text-[20px] font-bold text-navy">Bộ lọc</p>
              {count > 0 && (
                <button type="button" onClick={() => f.clear(defs.map((d) => d.key))} className="min-h-11 text-[15px] font-semibold text-teal underline-offset-4 hover:underline">
                  Xoá lọc
                </button>
              )}
            </div>
            <FilterPanel defs={defs} f={f} />
            {aside}
          </div>
        </aside>
        <div className="min-w-0">
          <div className="sticky top-[68px] z-20 -mx-4 mb-5 flex items-center gap-2 bg-canvas/95 px-4 py-2.5 backdrop-blur sm:-mx-6 sm:px-6 lg:static lg:mx-0 lg:mb-4 lg:bg-transparent lg:p-0 lg:backdrop-blur-none">
            <h2 className="flex-1 text-[17px] font-bold text-navy lg:text-[20px]" aria-live="polite">
              {total} {unitLabel}
            </h2>
            <Button variant="ghost" className="bg-mist px-4 text-[15px] text-teal lg:hidden" onClick={() => setOpen(true)}>
              <SlidersHorizontal /> Lọc{count ? ` (${count})` : ''}
            </Button>
            {sorts.length > 1 && (
              <label className="relative flex min-w-0 items-center text-[15px] text-muted">
                <span className="hidden sm:inline">Sắp xếp</span>
                <select value={sort} onChange={(e) => f.setValue('sap-xep', e.target.value === sorts[0].value ? null : e.target.value)} className="h-11 min-w-0 cursor-pointer appearance-none truncate rounded-button bg-transparent pl-2 pr-7 text-[15px] font-semibold text-navy hover:text-teal max-sm:max-w-[150px]" aria-label="Sắp xếp kết quả">
                  {sorts.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-1 size-[18px] text-navy" aria-hidden />
              </label>
            )}
          </div>
          <div className="mb-6 empty:hidden">
            <ActiveChips defs={defs} f={f} />
          </div>
          {children}
        </div>
      </div>
      <Modal
        open={open}
        onOpenChange={setOpen}
        title="Bộ lọc"
        footer={
          <div className="flex gap-3">
            <Button variant="outline" className="flex-1" onClick={() => f.clear(defs.map((d) => d.key))}>
              Xoá lọc
            </Button>
            <Button className="flex-[2]" onClick={() => setOpen(false)}>
              Xem {total} kết quả
            </Button>
          </div>
        }
      >
        <FilterPanel defs={defs} f={f} />
      </Modal>
    </>
  );
}

/** Đếm số lượng theo từng tuỳ chọn (dựa trên tập đã lọc bởi các bộ lọc khác). */
export function countBy<T>(rows: T[], options: { value: string; label: string }[], match: (row: T, value: string) => boolean): FilterOption[] {
  return options.map((o) => ({ ...o, count: rows.filter((r) => match(r, o.value)).length }));
}
