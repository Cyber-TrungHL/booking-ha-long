import { useEffect, useState } from 'react';
import { BadgeCheck, CircleDashed, XCircle } from 'lucide-react';
import { db } from '@/database/db';
import { useLive } from '@/hooks/useData';
import { PriceLines } from '@/features/detail/parts';
import { deriveBookingView, type BookingView, type PaymentState, type SupplierState } from '@/services/bookingResultService';
import { expireStaleHolds, guestSummary } from '@/services/bookingService';
import { useAuthStore } from '@/stores/authStore';
import { useBookingAccessStore } from '@/stores/bookingAccessStore';
import type { BadgeTone } from '@/constants/labels';
import { formatDate } from '@/utils/date';
import { cn } from '@/utils/format';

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

export const bookingDates = (b: BookingView['booking']) => `${formatDate(b.startDate)}${b.endDate !== b.startDate ? ` – ${formatDate(b.endDate)}` : ''}${b.time ? `, ${b.time}` : ''}`;

/** Chuỗi lưu trong dữ liệu dùng dấu chấm giữa, khi hiển thị đổi thành dấu phẩy. */
export const commas = (s: string) => s.replaceAll(' · ', ', ');

/** Mã đơn, ngày, khách, người đặt và bảng giá của một đơn. */
export function BookingFacts({ view }: { view: BookingView }) {
  const b = view.booking;
  const rows = [
    ['Mã đơn', b.code],
    [b.kind === 'stay' ? 'Nhận – trả phòng' : 'Ngày sử dụng', bookingDates(b)],
    ['Khách', b.kind === 'transfer' ? `${b.adults} hành khách` : commas(guestSummary({ adults: b.adults, childAges: b.childAges, seniors: b.seniors }))],
    ['Người đặt', `${b.guest.fullName}, ${b.guest.phone}`],
  ];
  const price = { ...b.price, lines: b.price.lines.map((l) => ({ ...l, label: commas(l.label) })) };
  return (
    <>
      <dl className="space-y-2.5 text-[15px]">
        {rows.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-5">
            <dt className="shrink-0 text-muted">{label}</dt>
            <dd className="text-right font-semibold tabular-nums text-navy">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-5 border-t border-line pt-5">
        <PriceLines breakdown={price} />
      </div>
    </>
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
