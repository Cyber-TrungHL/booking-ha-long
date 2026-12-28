import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { cn } from '@/utils/format';

/** Tiêu đề khối trang chủ: cỡ lớn, nhãn nhỏ chỉ hiện khi quản trị có nhập. */
export function Heading({ id, eyebrow, title, subtitle, action, dark, className }: { id: string; eyebrow?: string; title: string; subtitle?: string; action?: ReactNode; dark?: boolean; className?: string }) {
  return (
    <div className={cn('flex flex-wrap items-end justify-between gap-x-10 gap-y-5', className)}>
      <div className="max-w-4xl">
        {eyebrow && <p className={cn('mb-2 text-[15px] font-semibold', dark ? 'text-white/80' : 'text-teal')}>{eyebrow}</p>}
        <h2 id={id} className={dark ? 'text-h1 text-white' : 'text-h1'}>
          {title}
        </h2>
        {subtitle && <p className={cn('mt-3 max-w-[38em] text-[16px] leading-relaxed lg:text-[17px]', dark ? 'text-white/75' : 'text-muted')}>{subtitle}</p>}
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function MoreLink({ to, label, dark }: { to: string; label: string; dark?: boolean }) {
  return (
    <Link to={to} className={cn('inline-flex min-h-11 items-center gap-1.5 text-[15px] font-semibold hover:underline', dark ? 'text-white' : 'text-teal')}>
      {label} <ArrowRight className="size-4" aria-hidden />
    </Link>
  );
}

/** Nhóm nút chọn một trong vài giá trị, phím mũi tên trái / phải để đổi. */
export function Segment<T extends string>({ items, value, onChange, label, dark }: { items: { value: T; label: string }[]; value: T; onChange: (v: T) => void; label: string; dark?: boolean }) {
  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cn('grid auto-cols-fr grid-flow-col gap-1 rounded-[13px] p-1', dark ? 'bg-white/10' : 'bg-mist')}
      onKeyDown={(e) => {
        const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
        if (!step) return;
        e.preventDefault();
        const i = items.findIndex((x) => x.value === value);
        const next = (i + step + items.length) % items.length;
        onChange(items[next].value);
        e.currentTarget.querySelectorAll<HTMLButtonElement>('button')[next].focus();
      }}
    >
      {items.map((it) => {
        const active = it.value === value;
        return (
          <button
            key={it.value}
            type="button"
            role="radio"
            aria-checked={active}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(it.value)}
            className={cn(
              'min-h-11 whitespace-nowrap rounded-[10px] text-[15px] font-bold transition-colors',
              items.length > 2 ? 'px-2' : 'px-3 sm:px-5',
              dark ? (active ? 'bg-white text-navy' : 'text-white/90 hover:bg-white/10') : active ? 'bg-teal text-white' : 'text-teal hover:bg-teal/10',
            )}
          >
            {it.label}
          </button>
        );
      })}
    </div>
  );
}
