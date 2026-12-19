import { db } from '@/database/db';
import type { Booking, BookingItem, BookingStatusHistory, Payment } from '@/types/models';
import { BusinessError } from './core';
import { isHoldValid, nextPaymentAmount } from './bookingService';

/**
 * TRẠNG THÁI ĐƠN CHO KHÁCH (kế thừa Booking Biển Quỳnh, mở rộng cho chuyển khoản chờ đối soát).
 * Tách bạch 3 lớp: thanh toán · xác nhận từ nhà cung cấp · voucher.
 */
export type PaymentState =
  | 'paid'
  | 'deposit'
  | 'verifying' // khách báo đã chuyển khoản, chờ kế toán
  | 'pending' // cổng đang xử lý
  | 'failed'
  | 'expired'
  | 'pay_later'
  | 'unpaid'
  | 'refund';

export type SupplierState = 'awaiting' | 'confirmed' | 'rejected' | 'cancelled' | 'completed' | 'no_show';

export interface BookingView {
  booking: Booking;
  items: BookingItem[];
  payments: Payment[];
  history: BookingStatusHistory[];
  payment: PaymentState;
  supplier: SupplierState;
  due: number;
  nextAmount: number;
  canPay: boolean;
  holdValid: boolean;
  voucherReady: boolean;
}

const byTime = (a: { createdAt: string }, b: { createdAt: string }) => a.createdAt.localeCompare(b.createdAt);

export function deriveBookingView(booking: Booking, payments: Payment[], items: BookingItem[] = [], history: BookingStatusHistory[] = []): BookingView {
  const sorted = [...payments].sort(byTime);
  const last = sorted[sorted.length - 1] ?? null;
  const due = Math.max(0, booking.price.total - booking.paidAmount);
  const holdValid = isHoldValid(booking);
  const expired = booking.status === 'Cancelled' && /hết (thời gian giữ chỗ|hạn)/i.test(booking.cancelReason ?? '');

  let payment: PaymentState;
  if (booking.paymentStatus === 'RefundPending' || booking.paymentStatus === 'Refunded') payment = 'refund';
  else if (expired) payment = 'expired';
  else if (booking.paymentStatus === 'Paid') payment = 'paid';
  else if (sorted.some((p) => p.status === 'awaiting_verification')) payment = 'verifying';
  else if (booking.paymentStatus === 'PartiallyPaid') payment = 'deposit';
  else if (last && (last.status === 'failed' || last.status === 'pending' || last.status === 'rejected')) payment = last.status === 'rejected' ? 'failed' : last.status;
  else if (booking.paymentMethod === 'pay_later') payment = 'pay_later';
  else payment = 'unpaid';

  const supplier: SupplierState =
    booking.status === 'Pending' ? 'awaiting'
    : booking.status === 'Rejected' ? 'rejected'
    : booking.status === 'Cancelled' ? 'cancelled'
    : booking.status === 'NoShow' ? 'no_show'
    : booking.status === 'Completed' || booking.status === 'CheckedOut' ? 'completed'
    : 'confirmed';

  const active = booking.status === 'Pending' || booking.status === 'Confirmed';
  return {
    booking,
    items,
    payments: sorted,
    history: [...history].sort(byTime),
    payment,
    supplier,
    due,
    nextAmount: nextPaymentAmount(booking),
    canPay: active && due > 0 && payment !== 'verifying' && payment !== 'refund' && holdValid,
    holdValid,
    voucherReady: !!booking.voucherIssuedAt && active,
  };
}

export async function loadBookingView(code: string): Promise<BookingView | null> {
  const booking = await db.bookings.where('code').equals(code).first();
  if (!booking) return null;
  const [payments, items, history] = await Promise.all([
    db.payments.where('bookingId').equals(booking.id).toArray(),
    db.bookingItems.where('bookingId').equals(booking.id).toArray(),
    db.bookingHistory.where('bookingId').equals(booking.id).toArray(),
  ]);
  return deriveBookingView(booking, payments, items, history);
}

/* ====================================================================
 * TRA CỨU ĐƠN (khách vãng lai)
 * ==================================================================== */

export function normalizePhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  return digits.startsWith('84') && digits.length === 11 ? `0${digits.slice(2)}` : digits;
}

export function contactMatches(guest: Booking['guest'], contact: string): boolean {
  const c = contact.trim();
  if (!c) return false;
  if (c.includes('@')) return guest.email.trim().toLowerCase() === c.toLowerCase();
  const phone = normalizePhone(c);
  return phone.length >= 9 && normalizePhone(guest.phone) === phone;
}

const NOT_FOUND = 'Không tìm thấy đơn khớp với mã và email / số điện thoại đã nhập. Vui lòng kiểm tra lại thông tin.';

/** Tra cứu bằng mã đơn HL-XXXXXX KÈM email hoặc số điện thoại đã dùng khi đặt. */
export async function lookupBooking(code: string, contact: string): Promise<string> {
  const normalized = code.trim().toUpperCase();
  if (!/^HL-[A-Z0-9]{4,}$/.test(normalized)) throw new BusinessError('Mã đơn có dạng HL-XXXXXX.', 'LOOKUP_INVALID');
  if (!contact.trim()) throw new BusinessError('Vui lòng nhập email hoặc số điện thoại đã dùng khi đặt.', 'LOOKUP_INVALID');
  const b = await db.bookings.where('code').equals(normalized).first();
  if (!b || !contactMatches(b.guest, contact)) throw new BusinessError(NOT_FOUND, 'LOOKUP_NOT_FOUND');
  return b.code;
}
