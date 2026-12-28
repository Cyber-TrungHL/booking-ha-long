import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '@/utils/format';
import { Checklist } from './parts';

/** Hàng thông tin chính ngay dưới ảnh đầu trang. */
export function FactRow({ items }: { items: { icon: LucideIcon; value: string; label: string }[] }) {
  return (
    <ul className="mb-3 mt-8 grid grid-cols-2 gap-x-6 gap-y-6 lg:mt-10 xl:grid-cols-4">
      {items.map(({ icon: I, value, label }) => (
        <li key={label}>
          <I className="size-6 text-teal" strokeWidth={1.6} aria-hidden />
          <p className="mt-2.5 text-[15px] text-muted">{label}</p>
          <p className="text-[17px] font-bold leading-snug text-navy">{value}</p>
        </li>
      ))}
    </ul>
  );
}

/** Đã / chưa bao gồm, hai cột chữ, không khung. */
export function Includes({ yes, no }: { yes: string[]; no: string[] }) {
  return (
    <div className="grid gap-x-12 gap-y-9 md:grid-cols-2">
      <div>
        <h3 className="mb-4 text-[18px] font-bold">Đã bao gồm</h3>
        <Checklist items={yes} className="space-y-3 [&_li]:text-[16px] [&_svg]:mt-[5px]" />
      </div>
      <div>
        <h3 className="mb-4 text-[18px] font-bold">Chưa bao gồm</h3>
        <Checklist items={no} tone="no" className="space-y-3 [&_li]:text-[16px] [&_svg]:mt-[5px]" />
      </div>
    </div>
  );
}

/** Danh sách nhãn – nội dung cho phần cần biết. */
export function Terms({ rows }: { rows: { label: string; value: ReactNode }[] }) {
  return (
    <dl className="divide-y divide-line">
      {rows.map((r) => (
        <div key={r.label} className="grid gap-1.5 py-5 first:pt-0 last:pb-0 sm:grid-cols-[180px_1fr] sm:gap-8">
          <dt className="text-[16px] font-bold text-navy">{r.label}</dt>
          <dd className="max-w-[42em] text-[16px] leading-relaxed text-ink [&_li]:text-[16px]">{r.value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Các lưu ý, điều kiện: gạch đầu dòng thường, không dùng dấu tích vì có cả điều không được làm. */
export function Lines({ items }: { items: string[] }) {
  return (
    <ul className="list-disc space-y-2 pl-5 marker:text-teal">
      {items.map((t) => (
        <li key={t}>{t}</li>
      ))}
    </ul>
  );
}

/** Điểm nổi bật, kèm danh sách phụ (hoạt động) nếu có. */
export function Highlights({ items, extra }: { items: string[]; extra?: { title: string; items: string[] } }) {
  const both = items.length > 0 && !!extra?.items.length;
  if (!items.length && !extra?.items.length) return null;
  return (
    <div className={cn('mt-9 grid gap-x-12 gap-y-8', both && 'md:grid-cols-2')}>
      {items.length > 0 && (
        <div>
          <h3 className="mb-4 text-[18px] font-bold">Điểm nổi bật</h3>
          <Checklist items={items} className={cn('[&_li]:text-[16px] [&_svg]:mt-[5px]', both ? 'space-y-3' : 'grid gap-x-10 gap-y-3 space-y-0 sm:grid-cols-2')} />
        </div>
      )}
      {!!extra?.items.length && (
        <div>
          <h3 className="mb-4 text-[18px] font-bold">{extra.title}</h3>
          <ul className="grid grid-cols-2 gap-x-6 gap-y-3 text-[16px] leading-relaxed">
            {extra.items.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
