import { useMemo, useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Check, SlidersHorizontal, X } from 'lucide-react';
import { Modal } from '@/components/ui/overlay';
import { Button } from '@/components/ui/button';
import { cn, formatVND } from '@/utils/format';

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
        <legend className="mb-3 text-[14.5px] font-semibold text-navy">{def.label}</legend>
        <input
          type="range"
          min={0}
          max={def.max}
          step={def.step ?? 100_000}
          value={current}
          onChange={(e) => onChange(Number(e.target.value) >= def.max ? null : e.target.value)}
          className="w-full accent-[var(--color-teal)]"
          aria-label={def.label}
          aria-valuetext={`Tối đa ${formatVND(current)}`}
        />
        <p className="mt-1.5 text-[13.5px] text-muted">{value ? `Tối đa ${formatVND(current)}` : 'Mọi mức giá'}</p>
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
      <legend className="mb-2 text-[14.5px] font-semibold text-navy">{def.label}</legend>
      <ul className="space-y-0.5">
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
                className="flex min-h-11 w-full items-center gap-3 rounded-lg px-1 text-left text-[14.5px] text-ink hover:text-teal disabled:cursor-not-allowed disabled:text-subtle"
              >
                <span className={cn('grid size-5 shrink-0 place-items-center border transition-colors', def.type === 'single' ? 'rounded-full' : 'rounded-[6px]', on ? 'border-teal bg-teal text-white' : 'border-line-strong bg-white')}>
                  {on && (def.type === 'single' ? <span className="size-2 rounded-full bg-white" /> : <Check className="size-3.5" strokeWidth={3} />)}
                </span>
                <span className="flex-1">{o.label}</span>
                {o.count !== undefined && <span className="text-[12.5px] tabular text-subtle">{o.count}</span>}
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
    <div className="space-y-7">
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
          className="inline-flex h-9 items-center gap-1.5 rounded-full bg-mist px-3.5 text-[13.5px] font-medium text-teal hover:bg-teal hover:text-white"
          aria-label={`Bỏ lọc ${c.label}`}
        >
          {c.label} <X className="size-3.5" />
        </button>
      ))}
      <button type="button" onClick={() => f.clear(defs.map((d) => d.key))} className="h-9 px-2 text-[13.5px] font-semibold text-muted underline-offset-4 hover:text-navy hover:underline">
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
    <div className="container-page pb-16 pt-6 lg:pt-8">
      {header}
      <div className="mt-8 grid gap-8 lg:grid-cols-[272px_1fr] xl:gap-12">
        <aside className="hidden lg:block" aria-label="Bộ lọc">
          <div className="sticky top-[104px] max-h-[calc(100dvh-124px)] overflow-y-auto pb-6 pr-2">
            <div className="mb-5 flex items-center justify-between">
              <p className="text-[16px] font-semibold text-navy">Bộ lọc</p>
              {count > 0 && (
                <button type="button" onClick={() => f.clear(defs.map((d) => d.key))} className="text-[13.5px] font-semibold text-teal hover:underline">
                  Xoá lọc
                </button>
              )}
            </div>
            <FilterPanel defs={defs} f={f} />
            {aside}
          </div>
        </aside>
        <div className="min-w-0">
          <div className="sticky top-[68px] z-20 -mx-4 mb-4 flex items-center gap-3 border-b border-line bg-canvas/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6 lg:static lg:mx-0 lg:border-0 lg:bg-transparent lg:p-0 lg:backdrop-blur-none">
            <p className="flex-1 text-[14.5px] text-muted" aria-live="polite">
              <span className="font-semibold text-navy">{total}</span> {unitLabel}
            </p>
            <Button variant="outline" size="sm" className="lg:hidden" onClick={() => setOpen(true)}>
              <SlidersHorizontal className="size-4" /> Lọc{count ? ` (${count})` : ''}
            </Button>
            {sorts.length > 1 && (
              <label className="flex items-center gap-2 text-[14px] text-muted">
                <span className="hidden sm:inline">Sắp xếp</span>
                <select value={sort} onChange={(e) => f.setValue('sap-xep', e.target.value === sorts[0].value ? null : e.target.value)} className="h-10 rounded-button border border-line-strong bg-white px-3 text-[14px] font-medium text-navy focus:border-teal focus:outline-none" aria-label="Sắp xếp kết quả">
                  {sorts.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>
          <div className="mb-5">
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
    </div>
  );
}

/** Đếm số lượng theo từng tuỳ chọn (dựa trên tập đã lọc bởi các bộ lọc khác). */
export function countBy<T>(rows: T[], options: { value: string; label: string }[], match: (row: T, value: string) => boolean): FilterOption[] {
  return options.map((o) => ({ ...o, count: rows.filter((r) => match(r, o.value)).length }));
}
