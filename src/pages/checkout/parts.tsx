import type { ComponentProps, ReactNode } from 'react';
import { Check, Copy } from 'lucide-react';
import { toast } from 'sonner';
import { Img } from '@/components/media/Img';
import { Field, Input } from '@/components/ui/form';
import { isIllustrative } from '@/features/detail/Gallery';
import type { PriceBreakdown } from '@/types/models';
import { cn, formatVND } from '@/utils/format';
import { tidy } from './text';
import '@/styles/book.css';

/* ---------------- Biểu mẫu ---------------- */
const BIG = 'h-[54px] rounded-[12px] text-[16px]';

/** Trường nhập cỡ lớn cho trang đặt chỗ. */
export function BigField({ className, ...rest }: ComponentProps<typeof Field>) {
  return <Field {...rest} className={cn('[&>label]:mb-2 [&>label]:text-[15px] [&>label]:font-semibold [&>p]:text-[15px]', className)} />;
}

export function BigInput({ className, ...rest }: ComponentProps<typeof Input>) {
  return <Input {...rest} className={cn(BIG, className)} />;
}

/** Một phần của trang, ngăn nhau bằng khoảng trắng thay cho khung. */
export function Part({ id, title, note, children, className }: { id?: string; title: ReactNode; note?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={className} aria-labelledby={id}>
      <h2 id={id} className="font-serif text-[25px] font-medium leading-tight lg:text-[30px]">
        {title}
      </h2>
      {note && <p className="mt-2 max-w-[42em] text-[16px] text-muted">{note}</p>}
      <div className="mt-6">{children}</div>
    </section>
  );
}

/** Lựa chọn lớn (phương thức, số tiền trả). */
export function Choice({ name, checked, onChange, icon, title, description, amount, className }: { name: string; checked: boolean; onChange: () => void; icon?: ReactNode; title: ReactNode; description?: ReactNode; amount?: ReactNode; className?: string }) {
  return (
    <label className={cn('flex min-h-[60px] cursor-pointer items-start gap-4 rounded-[16px] p-4 transition-shadow has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-teal sm:p-5', checked ? 'bg-mist shadow-[inset_0_0_0_2px_var(--color-teal)]' : 'bg-white shadow-[inset_0_0_0_1px_var(--color-line-strong)] hover:shadow-[inset_0_0_0_1px_var(--color-teal)]', className)}>
      <input type="radio" name={name} className="sr-only" checked={checked} onChange={onChange} />
      <span aria-hidden className={cn('mt-0.5 grid size-[22px] shrink-0 place-items-center rounded-full border-2 bg-white', checked ? 'border-teal' : 'border-line-strong')}>
        {checked && <span className="size-2.5 rounded-full bg-teal" />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[17px] font-bold leading-snug text-navy">{title}</span>
        {amount && <span className="mt-1 block text-[21px] font-bold tabular-nums text-navy">{amount}</span>}
        {description && <span className="mt-1 block text-[15px] leading-relaxed text-muted">{description}</span>}
      </span>
      {icon && (
        <span className="shrink-0 text-teal max-sm:hidden [&_svg]:size-6" aria-hidden>
          {icon}
        </span>
      )}
    </label>
  );
}

/* ---------------- Tóm tắt đơn ---------------- */
export function PriceTable({ breakdown }: { breakdown: PriceBreakdown }) {
  return (
    <dl className="space-y-2.5 text-[15px]">
      {breakdown.lines.map((l, i) => {
        const off = l.kind === 'discount';
        return (
          <div key={l.label + i} className={cn('flex justify-between gap-5', off ? 'font-semibold text-success' : 'text-muted')}>
            <dt>{tidy(l.label)}</dt>
            <dd className={cn('shrink-0 tabular-nums', !off && 'text-ink')}>{off ? `−${formatVND(Math.abs(l.amount))}` : formatVND(l.amount)}</dd>
          </div>
        );
      })}
      <div className="flex items-baseline justify-between gap-4 border-t border-line pt-4">
        <dt className="text-[16px] font-bold text-navy">Tổng cộng</dt>
        <dd className="text-[24px] font-bold leading-none tabular-nums text-navy">{formatVND(breakdown.total)}</dd>
      </div>
      <p className="text-right text-[14px] text-muted">Đã gồm thuế VAT và phí dịch vụ</p>
    </dl>
  );
}

/** Ảnh lớn của dịch vụ đang đặt ở đầu thẻ tóm tắt. */
export function SummaryPhoto({ src, alt }: { src: string; alt: string }) {
  return (
    <div className="book-card-photo">
      <Img src={src} alt={alt} priority sizes="(min-width: 1024px) 460px, 100vw" className="absolute inset-0 size-full" />
      {isIllustrative(src) && <span className="absolute bottom-3 left-3 rounded-[8px] bg-navy/75 px-2.5 py-1 text-[13px] text-white">Ảnh minh hoạ</span>}
    </div>
  );
}

export function SummaryHead({ title, option, address }: { title: string; option: string; address: string }) {
  return (
    <>
      <h2 className="text-[20px] font-bold leading-snug lg:text-[22px]">{title}</h2>
      {option && <p className="mt-1.5 text-[15px] font-semibold text-teal">{tidy(option)}</p>}
      <p className="mt-1 text-[15px] text-muted">{tidy(address)}</p>
    </>
  );
}

/* ---------------- Sao chép ---------------- */
export function CopyButton({ value, label, className }: { value: string; label: string; className?: string }) {
  return (
    <button
      type="button"
      onClick={() =>
        navigator.clipboard.writeText(value).then(
          () => toast.success(`Đã sao chép ${label.toLowerCase()}`),
          () => toast.error('Không sao chép được'),
        )
      }
      className={cn('inline-flex h-11 shrink-0 items-center gap-2 rounded-[11px] bg-mist px-4 text-[15px] font-semibold text-teal transition-colors hover:bg-teal hover:text-white', className)}
      aria-label={`Sao chép ${label.toLowerCase()}`}
    >
      <Copy className="size-[17px]" aria-hidden />
      Sao chép
    </button>
  );
}

/* ---------------- Các bước ---------------- */
export function Steps({ items, step, onStep }: { items: readonly string[]; step: number; onStep: (i: number) => void }) {
  return (
    <ol className="mt-7 grid grid-cols-3 gap-2 sm:gap-4 lg:mt-8" aria-label="Các bước đặt chỗ">
      {items.map((s, i) => (
        <li key={s} className="min-w-0">
          <button
            type="button"
            disabled={i > step}
            onClick={() => i < step && onStep(i)}
            aria-current={i === step ? 'step' : undefined}
            className={cn('flex min-h-12 w-full items-start gap-1.5 border-t-[3px] pt-2.5 text-left text-[14px] leading-snug transition-colors sm:text-[16px]', i <= step ? 'border-teal' : 'border-line', i === step ? 'font-bold text-navy' : i < step ? 'font-semibold text-teal hover:text-teal-hover' : 'text-muted')}
          >
            {i < step && <Check className="mt-[3px] size-4 shrink-0 max-sm:hidden" strokeWidth={2.6} aria-hidden />}
            {s}
          </button>
        </li>
      ))}
    </ol>
  );
}
