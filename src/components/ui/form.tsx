import { forwardRef, useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { Check, ChevronDown, Minus, Plus } from 'lucide-react';
import { cn } from '@/utils/format';

const fieldBase =
  'w-full rounded-input border border-line-strong bg-white px-3.5 text-[15px] text-ink placeholder:text-subtle transition-colors duration-150 hover:border-navy/30 focus:border-teal focus:outline-none focus:ring-3 focus:ring-teal/12 disabled:bg-admin disabled:text-muted aria-[invalid=true]:border-danger aria-[invalid=true]:ring-danger/10';

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(({ className, ...props }, ref) => (
  <input ref={ref} className={cn(fieldBase, 'h-12', className)} {...props} />
));
Input.displayName = 'Input';

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(({ className, ...props }, ref) => (
  <textarea ref={ref} className={cn(fieldBase, 'min-h-28 py-3 leading-relaxed', className)} {...props} />
));
Textarea.displayName = 'Textarea';

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(({ className, children, ...props }, ref) => (
  <div className="relative">
    <select ref={ref} className={cn(fieldBase, 'h-12 appearance-none pr-10', className)} {...props}>
      {children}
    </select>
    <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
  </div>
));
Select.displayName = 'Select';

export function Label({ htmlFor, children, className, required }: { htmlFor?: string; children: ReactNode; className?: string; required?: boolean }) {
  return (
    <label htmlFor={htmlFor} className={cn('mb-1.5 block text-[13.5px] font-medium text-navy', className)}>
      {children}
      {required && <span className="ml-0.5 text-promo" aria-hidden>*</span>}
    </label>
  );
}

/** Trường form: nhãn + điều khiển + gợi ý / lỗi, gắn aria đầy đủ. */
export function Field({
  label,
  error,
  hint,
  required,
  className,
  children,
}: {
  label: ReactNode;
  error?: string;
  hint?: ReactNode;
  required?: boolean;
  className?: string;
  children: (props: { id: string; 'aria-invalid'?: boolean; 'aria-describedby'?: string }) => ReactNode;
}) {
  const id = useId();
  const descId = error || hint ? `${id}-desc` : undefined;
  return (
    <div className={className}>
      <Label htmlFor={id} required={required}>
        {label}
      </Label>
      {children({ id, 'aria-invalid': error ? true : undefined, 'aria-describedby': descId })}
      {error ? (
        <p id={descId} role="alert" className="mt-1.5 text-[13px] text-danger">
          {error}
        </p>
      ) : hint ? (
        <p id={descId} className="mt-1.5 text-[13px] text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export function Checkbox({ checked, onChange, label, description, className, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: ReactNode; description?: ReactNode; className?: string; disabled?: boolean }) {
  return (
    <label className={cn('group flex cursor-pointer items-start gap-3 py-1.5 text-[14.5px]', disabled && 'cursor-not-allowed opacity-50', className)}>
      <input type="checkbox" className="peer sr-only" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span
        aria-hidden
        className="mt-0.5 grid size-[18px] shrink-0 place-items-center rounded-[5px] border border-line-strong bg-white text-white transition-colors group-hover:border-teal peer-checked:border-teal peer-checked:bg-teal peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-teal"
      >
        <Check className="size-3.5" strokeWidth={3} />
      </span>
      <span className="min-w-0">
        <span className="text-ink">{label}</span>
        {description && <span className="block text-[13px] text-muted">{description}</span>}
      </span>
    </label>
  );
}

export function RadioCard({ name, checked, onChange, title, description, aside, disabled, className }: { name: string; checked: boolean; onChange: () => void; title: ReactNode; description?: ReactNode; aside?: ReactNode; disabled?: boolean; className?: string }) {
  return (
    <label
      className={cn(
        'flex cursor-pointer items-start gap-3 rounded-[12px] border bg-white p-4 transition-colors',
        checked ? 'border-teal bg-mist/50 ring-1 ring-teal' : 'border-line hover:border-line-strong',
        disabled && 'cursor-not-allowed opacity-50',
        className,
      )}
    >
      <input type="radio" name={name} className="peer sr-only" checked={checked} onChange={onChange} disabled={disabled} />
      <span aria-hidden className={cn('mt-0.5 grid size-[18px] shrink-0 place-items-center rounded-full border bg-white peer-focus-visible:outline-2 peer-focus-visible:outline-teal', checked ? 'border-teal' : 'border-line-strong')}>
        {checked && <span className="size-2.5 rounded-full bg-teal" />}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-[14.5px] font-semibold text-navy">{title}</span>
        {description && <span className="mt-0.5 block text-[13px] leading-relaxed text-muted">{description}</span>}
      </span>
      {aside && <span className="shrink-0 text-right">{aside}</span>}
    </label>
  );
}

/** Bộ tăng / giảm số lượng, nút 40px (đủ touch target với vùng đệm). */
export function Counter({ value, onChange, min = 0, max = 99, label, description }: { value: number; onChange: (v: number) => void; min?: number; max?: number; label: ReactNode; description?: ReactNode }) {
  const btn = 'grid size-10 place-items-center rounded-full border border-line-strong text-navy transition-colors hover:border-teal hover:text-teal disabled:border-line disabled:text-line-strong';
  return (
    <div className="flex items-center justify-between gap-4 py-3">
      <div className="min-w-0">
        <div className="text-[15px] font-medium text-navy">{label}</div>
        {description && <div className="text-[13px] text-muted">{description}</div>}
      </div>
      <div className="flex items-center gap-3" role="group" aria-label={typeof label === 'string' ? label : undefined}>
        <button type="button" className={btn} onClick={() => onChange(Math.max(min, value - 1))} disabled={value <= min} aria-label="Giảm">
          <Minus className="size-4" />
        </button>
        <output className="w-6 text-center text-[16px] font-semibold tabular text-navy" aria-live="polite">
          {value}
        </output>
        <button type="button" className={btn} onClick={() => onChange(Math.min(max, value + 1))} disabled={value >= max} aria-label="Tăng">
          <Plus className="size-4" />
        </button>
      </div>
    </div>
  );
}
