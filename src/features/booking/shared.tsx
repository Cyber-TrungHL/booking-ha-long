import { useEffect, useState, type ReactNode } from 'react';
import { BadgeCheck, CircleDashed, CreditCard, FileCheck2, Hotel, XCircle } from 'lucide-react';
import { db } from '@/database/db';
import { useLive } from '@/hooks/useData';
import { Img } from '@/components/media/Img';
import { PriceLines } from '@/features/detail/parts';
import { deriveBookingView, type BookingView, type PaymentState, type SupplierState } from '@/services/bookingResultService';
import { expireStaleHolds, guestSummary } from '@/services/bookingService';
import { useAuthStore } from '@/stores/authStore';
import { useBookingAccessStore } from '@/stores/bookingAccessStore';
import { PAYMENT_METHOD_LABEL } from '@/constants/labels';
import type { BadgeTone } from '@/constants/labels';
import { formatDate, formatDateTime } from '@/utils/date';
import { cn, formatVND } from '@/utils/format';

/** Đơn theo mã, cập nhật trực tiếp khi trạng thái thay đổi. null = không có. */
export function useBookingView(code: string): BookingView | null | undefined {
  return useLive(async () => {
    const booking = await db.bookings.where('code').equals(code.toUpperCase()).first();
    if (!booking) return null;
    const [payments, items, history] = await Promise.all([
      db.payments.where('bookingId').equals(booking.id).toArray(),
      db.bookingItems.where('bookingId').equals(booking.id).toArray(),
      db.bookingHistory.where('bookingId').equals(booking.id).toArray(),
    ]);
    return deriveBookingView(booking, payments, items, history);
  }, [code]);
}

/** Quyền xem đơn: chủ tài khoản, nhân sự vận hành, hoặc trình duyệt đã đặt / tra cứu đúng mã + liên hệ. */
export function useCanView(view: BookingView | null | undefined): boolean {
  const user = useAuthStore((s) => s.user);
  const codes = useBookingAccessStore((s) => s.codes);
  if (!view) return false;
  const b = view.booking;
  if (user && (user.role === 'admin' || user.role === 'staff')) return true;
  if (user && b.userId === user.id) return true;
  return !!codes[b.code];
}

/** Đếm ngược tới hạn giữ chỗ; khi hết hạn gọi huỷ tự động. */
export function useCountdown(iso: string | null | undefined) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!iso) return;
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, [iso]);
  const left = iso ? Math.max(0, Date.parse(iso) - now) : null;
  useEffect(() => {
    if (left === 0) void expireStaleHolds();
  }, [left]);
  if (left === null) return null;
  const s = Math.floor(left / 1000);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  return { left, label: h ? `${h} giờ ${String(m).padStart(2, '0')} phút` : `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}` };
}

export const PAYMENT_STATE: Record<PaymentState, { label: string; tone: BadgeTone }> = {
  paid: { label: 'Đã thanh toán đủ', tone: 'success' },
  deposit: { label: 'Đã đặt cọc', tone: 'teal' },
  verifying: { label: 'Đang đối soát chuyển khoản', tone: 'info' },
  pending: { label: 'Giao dịch đang xử lý', tone: 'warning' },
  failed: { label: 'Thanh toán chưa thành công', tone: 'danger' },
  expired: { label: 'Hết hạn thanh toán', tone: 'danger' },
  pay_later: { label: 'Thanh toán sau', tone: 'neutral' },
  unpaid: { label: 'Chưa thanh toán', tone: 'warning' },
  refund: { label: 'Hoàn tiền', tone: 'info' },
};

export const SUPPLIER_STATE: Record<SupplierState, { label: string; tone: BadgeTone }> = {
  awaiting: { label: 'Chờ nhà cung cấp xác nhận', tone: 'warning' },
  confirmed: { label: 'Đã xác nhận', tone: 'success' },
  rejected: { label: 'Nhà cung cấp từ chối', tone: 'danger' },
  cancelled: { label: 'Đã huỷ', tone: 'danger' },
  completed: { label: 'Đã hoàn thành', tone: 'navy' },
  no_show: { label: 'Không đến', tone: 'neutral' },
};

const TONE: Record<BadgeTone, string> = {
  neutral: 'bg-[#eef1f2] text-navy',
  teal: 'bg-mist text-teal',
  navy: 'bg-navy text-white',
  success: 'bg-success-50 text-success',
  warning: 'bg-warning-50 text-warning',
  danger: 'bg-danger-50 text-danger',
  gold: 'bg-[#f6efe2] text-gold-700',
  info: 'bg-info-50 text-info',
};

/** Ba lớp trạng thái tách bạch: thanh toán · xác nhận nhà cung cấp · voucher. */
export function StatusTrio({ view, className }: { view: BookingView; className?: string }) {
  const p = PAYMENT_STATE[view.payment];
  const s = SUPPLIER_STATE[view.supplier];
  const rows = [
    { icon: CreditCard, title: 'Thanh toán', value: p.label, tone: p.tone, sub: view.booking.paidAmount ? `Đã trả ${formatVND(view.booking.paidAmount)} / ${formatVND(view.booking.price.total)}` : PAYMENT_METHOD_LABEL[view.booking.paymentMethod] },
    { icon: Hotel, title: 'Nhà cung cấp', value: s.label, tone: s.tone, sub: view.booking.serviceSnapshot.name },
    {
      icon: view.voucherReady ? FileCheck2 : view.supplier === 'cancelled' || view.supplier === 'rejected' ? XCircle : CircleDashed,
      title: 'Voucher',
      value: view.voucherReady ? 'Đã phát hành' : view.supplier === 'cancelled' || view.supplier === 'rejected' ? 'Không phát hành' : 'Chưa phát hành',
      tone: (view.voucherReady ? 'success' : 'neutral') as BadgeTone,
      sub: view.voucherReady ? `Phát hành ${formatDateTime(view.booking.voucherIssuedAt)}` : 'Phát hành khi đơn được xác nhận và thanh toán',
    },
  ];
  return (
    <ul className={cn('grid gap-3 sm:grid-cols-3', className)}>
      {rows.map((r) => (
        <li key={r.title} className="rounded-card border border-line bg-white p-4">
          <p className="flex items-center gap-2 text-[13px] font-medium text-muted">
            <r.icon className="size-4" aria-hidden />
            {r.title}
          </p>
          <p className={cn('mt-2 inline-flex rounded-full px-2.5 py-1 text-[13px] font-semibold', TONE[r.tone])}>{r.value}</p>
          <p className="mt-1.5 line-clamp-2 text-[12.5px] text-subtle">{r.sub}</p>
        </li>
      ))}
    </ul>
  );
}

export function BookingSummaryCard({ view, children }: { view: BookingView; children?: ReactNode }) {
  const b = view.booking;
  return (
    <div className="rounded-card border border-line bg-white p-5 sm:p-6">
      <div className="flex gap-4">
        <Img src={b.serviceSnapshot.image} alt={b.serviceSnapshot.name} sizes="96px" className="size-20 shrink-0 rounded-[12px] sm:size-24" />
        <div className="min-w-0">
          <p className="text-[12px] font-medium uppercase tracking-[0.08em] text-teal">{b.serviceSnapshot.option}</p>
          <h2 className="mt-1 text-[16px] font-semibold leading-snug text-navy">{b.serviceSnapshot.name}</h2>
          <p className="mt-0.5 text-[13px] text-muted">{b.serviceSnapshot.address}</p>
        </div>
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-3 border-t border-line pt-4 text-[14px]">
        <div>
          <dt className="text-[12.5px] text-muted">Mã đơn</dt>
          <dd className="font-semibold tabular-nums text-navy">{b.code}</dd>
        </div>
        <div>
          <dt className="text-[12.5px] text-muted">{b.kind === 'stay' ? 'Nhận – trả phòng' : 'Ngày sử dụng'}</dt>
          <dd className="font-medium text-navy">
            {formatDate(b.startDate)}
            {b.endDate !== b.startDate ? ` – ${formatDate(b.endDate)}` : ''}
            {b.time ? ` · ${b.time}` : ''}
          </dd>
        </div>
        <div className="col-span-2">
          <dt className="text-[12.5px] text-muted">Khách</dt>
          <dd className="text-navy">{b.kind === 'transfer' ? `${b.adults} hành khách` : guestSummary({ adults: b.adults, childAges: b.childAges, seniors: b.seniors })}</dd>
        </div>
        <div className="col-span-2">
          <dt className="text-[12.5px] text-muted">Người đặt</dt>
          <dd className="text-navy">
            {b.guest.fullName} · {b.guest.phone}
          </dd>
        </div>
      </dl>
      <div className="mt-4 border-t border-line pt-4">
        <PriceLines breakdown={b.price} compact />
      </div>
      {children}
    </div>
  );
}

export function SuccessMark({ tone = 'success' }: { tone?: 'success' | 'warning' | 'danger' | 'info' }) {
  const Icon = tone === 'success' ? BadgeCheck : tone === 'danger' ? XCircle : CircleDashed;
  return (
    <span className={cn('grid size-14 place-items-center rounded-full', tone === 'success' ? 'bg-success-50 text-success' : tone === 'danger' ? 'bg-danger-50 text-danger' : tone === 'info' ? 'bg-info-50 text-info' : 'bg-warning-50 text-warning')}>
      <Icon className="size-7" aria-hidden />
    </span>
  );
}
