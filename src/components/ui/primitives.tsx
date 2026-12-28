import { useEffect, useRef, type KeyboardEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import * as A from '@radix-ui/react-accordion';
import { AlertTriangle, ChevronDown, ChevronLeft, ChevronRight, SearchX } from 'lucide-react';
import { cn } from '@/utils/format';
import type { BadgeTone } from '@/constants/labels';
import { Button } from './button';

/* ============================== Badge ============================== */
const TONES: Record<BadgeTone, string> = {
  neutral: 'bg-admin text-muted',
  teal: 'bg-mist text-teal',
  navy: 'bg-navy text-white',
  success: 'bg-success-50 text-success',
  warning: 'bg-warning-50 text-warning',
  danger: 'bg-danger-50 text-danger',
  gold: 'bg-[#f6efe2] text-gold-700',
  info: 'bg-info-50 text-info',
};

export function Badge({ tone = 'neutral', children, className, dot }: { tone?: BadgeTone; children: ReactNode; className?: string; dot?: boolean }) {
  return (
    <span className={cn('badge inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-[3px] text-[12px] font-semibold leading-5', TONES[tone], className)}>
      {dot && <span className="size-1.5 rounded-full bg-current" aria-hidden />}
      {children}
    </span>
  );
}

/* ============================== Tabs (roving focus) ============================== */
export interface TabItem<T extends string> {
  value: T;
  label: ReactNode;
  count?: number;
  disabled?: boolean;
}

export function Tabs<T extends string>({ items, value, onChange, className, variant = 'underline', ariaLabel }: { items: TabItem<T>[]; value: T; onChange: (v: T) => void; className?: string; variant?: 'underline' | 'pill'; ariaLabel?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  // Màn hẹp: kéo thẻ đang chọn vào giữa dải, chỉ cuộn ngang trong dải
  useEffect(() => {
    const box = ref.current;
    const tab = box?.querySelector<HTMLElement>('[aria-selected="true"]');
    if (box && tab && box.scrollWidth > box.clientWidth) box.scrollLeft = tab.offsetLeft - box.offsetLeft - (box.clientWidth - tab.offsetWidth) / 2;
  }, [value]);
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const enabled = items.filter((i) => !i.disabled);
    const idx = enabled.findIndex((i) => i.value === value);
    const next = enabled[(idx + (e.key === 'ArrowRight' ? 1 : -1) + enabled.length) % enabled.length];
    onChange(next.value);
    requestAnimationFrame(() => ref.current?.querySelector<HTMLButtonElement>('[aria-selected="true"]')?.focus());
  };
  return (
    <div ref={ref} role="tablist" aria-label={ariaLabel} onKeyDown={onKey} className={cn('no-scrollbar flex gap-1 overflow-x-auto', variant === 'underline' && 'border-b border-line', className)}>
      {items.map((it) => {
        const active = it.value === value;
        return (
          <button
            key={it.value}
            role="tab"
            type="button"
            aria-selected={active}
            tabIndex={active ? 0 : -1}
            disabled={it.disabled}
            onClick={() => onChange(it.value)}
            className={cn(
              'shrink-0 whitespace-nowrap text-[14.5px] font-medium transition-colors disabled:opacity-40',
              variant === 'underline' && cn('-mb-px border-b-2 px-3 py-3', active ? 'border-teal text-teal' : 'border-transparent text-muted hover:text-navy'),
              variant === 'pill' && cn('h-10 rounded-full border px-4', active ? 'border-navy bg-navy text-white' : 'border-line bg-white text-ink hover:border-navy/40'),
            )}
          >
            {it.label}
            {it.count !== undefined && <span className={cn('ml-1.5 text-[12.5px]', active && variant === 'pill' ? 'text-white/70' : 'text-subtle')}>{it.count}</span>}
          </button>
        );
      })}
    </div>
  );
}

/* ============================== Accordion (FAQ) ============================== */
export function FaqAccordion({ items, className }: { items: { q: string; a: ReactNode }[]; className?: string }) {
  return (
    <A.Root type="multiple" className={cn('divide-y divide-line border-y border-line', className)}>
      {items.map((it, i) => (
        <A.Item key={i} value={String(i)}>
          <A.Header>
            <A.Trigger className="group flex w-full items-center justify-between gap-6 py-5 text-left text-[16px] font-medium text-navy hover:text-teal">
              {it.q}
              <ChevronDown className="size-5 shrink-0 text-muted transition-transform duration-200 group-data-[state=open]:rotate-180" aria-hidden />
            </A.Trigger>
          </A.Header>
          <A.Content className="overflow-hidden data-[state=closed]:animate-[fade-in_0.15s_reverse] data-[state=open]:animate-fade-in">
            <div className="pb-5 pr-10 text-[15px] leading-relaxed text-muted">{it.a}</div>
          </A.Content>
        </A.Item>
      ))}
    </A.Root>
  );
}

/* ============================== Skeleton ============================== */
export function Skeleton({ className }: { className?: string }) {
  return <div className={cn('skeleton rounded-[10px]', className)} aria-hidden />;
}

export function CardSkeleton({ ratio = 'aspect-[4/3]' }: { ratio?: string }) {
  return (
    <div className="space-y-3" aria-hidden>
      <Skeleton className={cn('w-full rounded-card', ratio)} />
      <Skeleton className="h-4 w-3/4" />
      <Skeleton className="h-4 w-1/2" />
    </div>
  );
}

/* ============================== Empty / Error ============================== */
export function EmptyState({ title, description, action, icon, className }: { title: string; description?: ReactNode; action?: ReactNode; icon?: ReactNode; className?: string }) {
  return (
    <div className={cn('flex flex-col items-center rounded-card border border-dashed border-line-strong bg-ivory px-6 py-14 text-center', className)}>
      <div className="mb-4 grid size-14 place-items-center rounded-full bg-white text-teal shadow-soft">{icon ?? <SearchX className="size-6" />}</div>
      <h3 className="text-[18px] font-semibold text-navy">{title}</h3>
      {description && <p className="mt-2 max-w-md text-[14.5px] text-muted">{description}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

export function ErrorState({ title = 'Không tải được dữ liệu', description, onRetry }: { title?: string; description?: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="flex flex-col items-center rounded-card border border-danger/20 bg-danger-50 px-6 py-12 text-center">
      <AlertTriangle className="mb-3 size-8 text-danger" />
      <h3 className="text-[17px] font-semibold text-navy">{title}</h3>
      {description && <p className="mt-1.5 max-w-md text-[14px] text-muted">{description}</p>}
      {onRetry && (
        <Button variant="outline" size="sm" className="mt-5" onClick={onRetry}>
          Thử lại
        </Button>
      )}
    </div>
  );
}

/* ============================== Breadcrumb ============================== */
export function Breadcrumb({ items, className, light }: { items: { label: string; to?: string }[]; className?: string; light?: boolean }) {
  return (
    <nav aria-label="Đường dẫn" className={cn('text-[13px]', className)}>
      <ol className="flex flex-wrap items-center gap-1.5">
        {items.map((it, i) => (
          <li key={i} className="flex items-center gap-1.5">
            {i > 0 && <ChevronRight className={cn('size-3.5', light ? 'text-white/50' : 'text-subtle')} aria-hidden />}
            {it.to && i < items.length - 1 ? (
              <Link to={it.to} className={cn('hover:underline', light ? 'text-white/80 hover:text-white' : 'text-muted hover:text-teal')}>
                {it.label}
              </Link>
            ) : (
              <span aria-current={i === items.length - 1 ? 'page' : undefined} className={cn('line-clamp-1', light ? 'text-white' : 'text-navy')}>
                {it.label}
              </span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

/* ============================== Pagination ============================== */
export function Pagination({ page, pages, onChange }: { page: number; pages: number; onChange: (p: number) => void }) {
  if (pages <= 1) return null;
  const list: (number | '…')[] = [];
  for (let p = 1; p <= pages; p++) {
    if (p === 1 || p === pages || Math.abs(p - page) <= 1) list.push(p);
    else if (list[list.length - 1] !== '…') list.push('…');
  }
  const btn = 'grid h-10 min-w-10 place-items-center rounded-full px-2 text-[14px] font-medium';
  return (
    <nav aria-label="Phân trang" className="flex items-center justify-center gap-1">
      <button className={cn(btn, 'text-navy hover:bg-mist disabled:opacity-30')} disabled={page <= 1} onClick={() => onChange(page - 1)} aria-label="Trang trước">
        <ChevronLeft className="size-4" />
      </button>
      {list.map((p, i) =>
        p === '…' ? (
          <span key={`e${i}`} className="px-1 text-subtle">
            …
          </span>
        ) : (
          <button key={p} onClick={() => onChange(p)} aria-current={p === page ? 'page' : undefined} className={cn(btn, p === page ? 'bg-navy text-white' : 'text-navy hover:bg-mist')}>
            {p}
          </button>
        ),
      )}
      <button className={cn(btn, 'text-navy hover:bg-mist disabled:opacity-30')} disabled={page >= pages} onClick={() => onChange(page + 1)} aria-label="Trang sau">
        <ChevronRight className="size-4" />
      </button>
    </nav>
  );
}

/* ============================== Section heading ============================== */
export function SectionHeading({ eyebrow, title, subtitle, action, className, light }: { eyebrow?: string; title: ReactNode; subtitle?: ReactNode; action?: ReactNode; className?: string; light?: boolean }) {
  return (
    <div className={cn('mb-8 flex flex-col gap-4 md:mb-10 md:flex-row md:items-end md:justify-between', className)}>
      <div className="max-w-2xl">
        {eyebrow && <p className={cn('eyebrow mb-3', light && 'text-gold')}>{eyebrow}</p>}
        <h2 className={cn('text-h2', light && 'text-white')}>{title}</h2>
        {subtitle && <p className={cn('mt-3 text-[15.5px] leading-relaxed', light ? 'text-white/75' : 'text-muted')}>{subtitle}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function Divider({ className }: { className?: string }) {
  return <hr className={cn('border-line', className)} />;
}
