import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Check, Info, MapPin, Minus, Share2 } from 'lucide-react';
import { toast } from 'sonner';
import { Breadcrumb } from '@/components/ui/primitives';
import { Icon } from '@/components/ui/Icon';
import { FavoriteButton, RatingInline } from '@/components/product/ProductCard';
import { AMENITIES } from '@/data/defaults';
import type { AddonPick, BookingRequest } from '@/types/booking';
import type { PriceBreakdown, ServiceKind } from '@/types/models';
import { cn, formatVND } from '@/utils/format';

/* ---------------- Chuyển yêu cầu đặt chỗ sang trang thanh toán ---------------- */
const b64 = (s: string) => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64 = (s: string) => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0)));

export interface CheckoutDraft {
  request: BookingRequest;
  addons: AddonPick[];
  /** Tổng khách đã thấy ở trang chi tiết – dùng để báo khi giá thay đổi */
  seenTotal?: number;
}

export function checkoutHref(draft: CheckoutDraft): string {
  return `/dat-dich-vu?yc=${b64(JSON.stringify(draft))}`;
}

export function parseCheckoutDraft(v: string | null): CheckoutDraft | null {
  if (!v) return null;
  try {
    const d = JSON.parse(unb64(v)) as CheckoutDraft;
    if (!d || typeof d !== 'object' || !d.request || typeof d.request.kind !== 'string') return null;
    return { request: d.request, addons: Array.isArray(d.addons) ? d.addons : [], seenTotal: typeof d.seenTotal === 'number' ? d.seenTotal : undefined };
  } catch {
    return null;
  }
}

/* ---------------- Đầu trang chi tiết ---------------- */
export function DetailHeading({
  crumbs,
  eyebrow,
  title,
  rating,
  address,
  fav,
  aside,
}: {
  crumbs: { label: string; to?: string }[];
  eyebrow: ReactNode;
  title: string;
  rating: { value: number; count: number };
  address: string;
  fav: { kind: ServiceKind; id: string };
  aside?: ReactNode;
}) {
  const share = async () => {
    const url = location.href;
    try {
      if (navigator.share) await navigator.share({ title, url });
      else {
        await navigator.clipboard.writeText(url);
        toast.success('Đã sao chép liên kết');
      }
    } catch {
      /* người dùng huỷ chia sẻ */
    }
  };
  return (
    <div className="pt-4 sm:pt-6">
      <Breadcrumb items={crumbs} className="hidden sm:flex" />
      <div className="mt-3 flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <div className="min-w-0 max-w-3xl">
          <p className="text-[12.5px] font-medium uppercase tracking-[0.1em] text-teal">{eyebrow}</p>
          <h1 className="text-h1 mt-1.5">{title}</h1>
          <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[14.5px] text-muted">
            <a href="#danh-gia" className="hover:underline">
              <RatingInline value={rating.value} count={rating.count} />
            </a>
            <a href="#vi-tri" className="inline-flex items-center gap-1.5 hover:text-navy hover:underline">
              <MapPin className="size-4 shrink-0" aria-hidden />
              {address}
            </a>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {aside}
          <button type="button" onClick={share} className="inline-flex h-11 items-center gap-2 rounded-button border border-line bg-white px-4 text-[14px] font-medium text-navy hover:border-line-strong">
            <Share2 className="size-4" aria-hidden />
            Chia sẻ
          </button>
          <FavoriteButton kind={fav.kind} id={fav.id} name={title} className="relative size-11 border border-line shadow-none" />
        </div>
      </div>
    </div>
  );
}

/* ---------------- Thanh mục lục dính ---------------- */
export function SectionNav({ items }: { items: { id: string; label: string }[] }) {
  const [active, setActive] = useState(items[0]?.id);
  const list = useRef<HTMLUListElement>(null);
  useEffect(() => {
    const els = items.map((i) => document.getElementById(i.id)).filter((e): e is HTMLElement => !!e);
    const seen = new Map<string, boolean>();
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => seen.set(e.target.id, e.isIntersecting));
        const first = items.find((i) => seen.get(i.id));
        if (first) setActive(first.id);
      },
      { rootMargin: '-140px 0px -55% 0px' },
    );
    els.forEach((e) => io.observe(e));
    return () => io.disconnect();
  }, [items]);
  // Màn hẹp: kéo thanh ngang theo mục đang đọc
  useEffect(() => {
    const ul = list.current;
    const on = ul?.querySelector<HTMLElement>('[aria-current]');
    if (ul && on) ul.scrollTo({ left: on.offsetLeft - ul.offsetLeft - (ul.clientWidth - on.offsetWidth) / 2, behavior: 'smooth' });
  }, [active]);
  return (
    <nav aria-label="Mục lục trang" className="sticky top-[68px] z-30 -mx-4 border-b border-line bg-white/95 px-4 backdrop-blur lg:top-20 sm:mx-0 sm:px-0">
      <ul ref={list} className="no-scrollbar flex gap-6 overflow-x-auto">
        {items.map((i) => (
          <li key={i.id} className="shrink-0">
            <a
              href={`#${i.id}`}
              aria-current={active === i.id ? 'true' : undefined}
              className={cn('inline-flex h-12 items-center border-b-2 text-[14.5px] font-medium transition-colors', active === i.id ? 'border-teal text-teal' : 'border-transparent text-muted hover:text-navy')}
            >
              {i.label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

export function Section({ id, title, children, className, action }: { id?: string; title: ReactNode; children: ReactNode; className?: string; action?: ReactNode }) {
  return (
    <section id={id} className={cn('scroll-mt-7 border-b border-line py-10 last:border-b-0 lg:py-14', className)} aria-labelledby={id ? `${id}-title` : undefined}>
      <div className="mb-6 flex items-end justify-between gap-4">
        <h2 id={id ? `${id}-title` : undefined} className="font-serif text-[27px] font-medium leading-[1.15] lg:text-[34px]">
          {title}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}

export function Checklist({ items, tone = 'yes', className }: { items: string[]; tone?: 'yes' | 'no'; className?: string }) {
  return (
    <ul className={cn('space-y-2.5', className)}>
      {items.map((t) => (
        <li key={t} className="flex gap-2.5 text-[15px] leading-relaxed">
          {tone === 'yes' ? <Check className="mt-1 size-4 shrink-0 text-success" aria-hidden /> : <Minus className="mt-1 size-4 shrink-0 text-subtle" aria-hidden />}
          <span className={tone === 'no' ? 'text-muted' : undefined}>{t}</span>
        </li>
      ))}
    </ul>
  );
}

export function AmenityGrid({ codes, limit }: { codes: string[]; limit?: number }) {
  const [all, setAll] = useState(false);
  const list = codes.map((c) => AMENITIES.find((a) => a.code === c)).filter((a): a is (typeof AMENITIES)[number] => !!a);
  const shown = all || !limit ? list : list.slice(0, limit);
  return (
    <>
      <ul className="grid grid-cols-2 gap-x-6 gap-y-3.5 sm:grid-cols-3">
        {shown.map((a) => (
          <li key={a.code} className="flex items-center gap-3 text-[15px]">
            <Icon name={a.icon} className="size-5 shrink-0 text-teal" />
            {a.name}
          </li>
        ))}
      </ul>
      {limit && list.length > limit && (
        <button type="button" onClick={() => setAll((v) => !v)} className="mt-5 text-[14.5px] font-semibold text-teal underline-offset-4 hover:underline">
          {all ? 'Thu gọn' : `Xem tất cả ${list.length} tiện ích`}
        </button>
      )}
    </>
  );
}

export function ReadMore({ text, lines = 4 }: { text: string; lines?: number }) {
  const [open, setOpen] = useState(false);
  const paras = text.split(/\n{2,}/);
  const long = text.length > 420;
  return (
    <div>
      <div className={cn('space-y-3 text-[15.5px] leading-[1.75] text-ink', !open && long && 'line-clamp-[var(--lines)]')} style={{ ['--lines' as string]: lines }}>
        {paras.map((p) => (
          <p key={p.slice(0, 32)}>{p}</p>
        ))}
      </div>
      {long && (
        <button type="button" onClick={() => setOpen((v) => !v)} className="mt-3 text-[14.5px] font-semibold text-teal underline-offset-4 hover:underline" aria-expanded={open}>
          {open ? 'Thu gọn' : 'Đọc thêm'}
        </button>
      )}
    </div>
  );
}

export function InfoRows({ rows }: { rows: { label: string; value: ReactNode }[] }) {
  return (
    <dl className="divide-y divide-line rounded-card border border-line">
      {rows.map((r) => (
        <div key={r.label} className="grid gap-1 px-4 py-3.5 sm:grid-cols-[200px_1fr] sm:gap-6 sm:px-5">
          <dt className="text-[14px] font-semibold text-navy">{r.label}</dt>
          <dd className="text-[14.5px] leading-relaxed text-ink">{r.value}</dd>
        </div>
      ))}
    </dl>
  );
}

export function Note({ children, tone = 'info' }: { children: ReactNode; tone?: 'info' | 'warn' }) {
  return (
    <p className={cn('flex gap-2.5 rounded-[12px] px-3.5 py-3 text-[13.5px] leading-relaxed', tone === 'info' ? 'bg-mist text-navy' : 'bg-[#fbf1e6] text-[#7a4a12]')}>
      <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
      <span>{children}</span>
    </p>
  );
}

/* ---------------- Bảng giá ---------------- */
export function PriceLines({ breakdown, compact }: { breakdown: PriceBreakdown; compact?: boolean }) {
  return (
    <dl className={cn('space-y-2', compact ? 'text-[13.5px]' : 'text-[14.5px]')}>
      {breakdown.lines.map((l, i) => (
        <div key={l.label + i} className="flex justify-between gap-4">
          <dt className={cn('text-muted', l.kind === 'discount' && 'text-success')}>{l.label}</dt>
          <dd className={cn('shrink-0 tabular-nums', l.kind === 'discount' ? 'text-success' : 'text-ink')}>{l.kind === 'discount' ? `−${formatVND(Math.abs(l.amount))}` : formatVND(l.amount)}</dd>
        </div>
      ))}
      <div className="flex items-baseline justify-between gap-4 border-t border-line pt-3">
        <dt className="font-semibold text-navy">Tổng cộng</dt>
        <dd className="text-[20px] font-bold text-navy tabular-nums">{formatVND(breakdown.total)}</dd>
      </div>
      <p className="text-right text-[14px] text-muted">Đã gồm thuế VAT và phí dịch vụ</p>
    </dl>
  );
}

/** Thanh đặt chỗ dính đáy màn hình trên mobile. */
export function MobileBookingBar({ price, sub, cta, onClick, disabled }: { price: ReactNode; sub: ReactNode; cta: string; onClick: () => void; disabled?: boolean }) {
  return (
    <div className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-white px-4 pb-[calc(12px+env(safe-area-inset-bottom))] pt-3 shadow-[0_-6px_20px_rgb(17_45_56/0.06)] lg:hidden">
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0">
          <div className="text-[18px] font-bold text-navy tabular-nums">{price}</div>
          <div className="truncate text-[14px] text-muted">{sub}</div>
        </div>
        <button type="button" onClick={onClick} disabled={disabled} className="inline-flex h-12 shrink-0 items-center rounded-button bg-sail px-6 text-[15px] font-semibold text-white hover:bg-sail-hover disabled:opacity-50">
          {cta}
        </button>
      </div>
    </div>
  );
}

export function NotFoundDetail({ what, back }: { what: string; back: { to: string; label: string } }) {
  return (
    <div className="container-page py-24 text-center">
      <h1 className="text-h1">{what} không tồn tại hoặc đã ngừng mở bán</h1>
      <p className="mx-auto mt-3 max-w-lg text-muted">Liên kết có thể đã cũ. Bạn có thể xem các lựa chọn khác đang mở bán.</p>
      <Link to={back.to} className="mt-8 inline-flex h-12 items-center rounded-button bg-teal px-6 font-semibold text-white hover:bg-teal-hover">
        {back.label}
      </Link>
    </div>
  );
}
