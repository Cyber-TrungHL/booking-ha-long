import { db } from '@/database/db';
import type { Booking, BookingStatus, ISODate, PaymentMethod, PaymentStatus, Review, ServiceKind, TravelerType } from '@/types/models';
import { audit, BusinessError, getSettings, isBackoffice, notify, requirePermission, type Actor } from './core';
import { buildBreakdown, commissionFor, quoteRefund, quoteUnit } from './pricing';
import { comboAvailability, minUnitAvailable, packageAvailability, vehicleAvailability } from './inventoryService';
import { issueVoucherPatch } from './bookingService';
import { BOOKING_STATUS_LABEL } from '@/constants/labels';
import { addDays, diffDays, nowISO, todayISO } from '@/utils/date';
import { uid } from '@/utils/id';
import { formatVND } from '@/utils/format';

/**
 * MÁY TRẠNG THÁI ĐƠN (kế thừa Booking Biển Quỳnh)
 * Trạng thái đơn = trạng thái xác nhận từ nhà cung cấp; trạng thái thanh toán quản lý độc lập.
 */
export const TRANSITIONS: Record<BookingStatus, BookingStatus[]> = {
  Pending: ['Confirmed', 'Rejected', 'Cancelled'],
  Confirmed: ['CheckedIn', 'Completed', 'Cancelled', 'NoShow'],
  CheckedIn: ['CheckedOut'],
  CheckedOut: ['Completed'],
  Completed: [],
  Cancelled: [],
  Rejected: [],
  NoShow: [],
};

export function canTransition(b: Pick<Booking, 'status' | 'kind'>, to: BookingStatus): boolean {
  if (!TRANSITIONS[b.status].includes(to)) return false;
  if ((to === 'CheckedIn' || to === 'CheckedOut') && b.kind !== 'stay') return false;
  if (to === 'Completed' && b.kind === 'stay' && b.status === 'Confirmed') return false;
  return true;
}

export function allowedActions(b: Pick<Booking, 'status' | 'kind'>): BookingStatus[] {
  return TRANSITIONS[b.status].filter((s) => canTransition(b, s));
}

async function writeHistory(b: Booking, to: BookingStatus, actor: Actor, note?: string, paymentStatus?: PaymentStatus) {
  const now = nowISO();
  await db.bookingHistory.add({ id: uid('bh'), bookingId: b.id, fromStatus: b.status, toStatus: to, paymentStatus, actorId: actor.id, actorName: actor.name, note, createdAt: now, updatedAt: now });
}

async function accrueCommission(b: Booking) {
  if (await db.commissions.where('bookingId').equals(b.id).first()) return;
  const partner = await db.partners.get(b.partnerId);
  const settings = await getSettings();
  const rate = partner?.commissionRate ?? settings.defaultCommissionRate;
  const now = nowISO();
  await db.commissions.add({ id: uid('cm'), bookingId: b.id, partnerId: b.partnerId, bookingTotal: b.price.total, rate, amount: commissionFor(b.price.total, rate), status: 'accrued', settlementId: null, createdAt: now, updatedAt: now });
}

function assertCanManage(b: Booking, actor: Actor) {
  if (isBackoffice(actor)) return;
  if (actor.role === 'partner' && b.partnerId === actor.partnerId) return;
  throw new BusinessError('Bạn không có quyền với đơn này.', 'FORBIDDEN');
}

export interface TransitionOptions {
  note?: string;
  reason?: string;
  today?: ISODate;
}

export async function transitionBooking(bookingId: string, to: BookingStatus, actor: Actor, opts: TransitionOptions = {}): Promise<Booking> {
  if (to === 'Cancelled') return cancelBooking(bookingId, actor, opts.reason ?? opts.note ?? 'Huỷ đơn', { force: actor.role !== 'customer', today: opts.today });
  return db.transaction('rw', db.tables, async () => {
    const b = await db.bookings.get(bookingId);
    if (!b) throw new BusinessError('Không tìm thấy đơn.', 'NOT_FOUND');
    assertCanManage(b, actor);
    if (!canTransition(b, to)) throw new BusinessError(`Không thể chuyển từ "${BOOKING_STATUS_LABEL[b.status]}" sang "${BOOKING_STATUS_LABEL[to]}".`, 'INVALID_TRANSITION');
    const today = opts.today ?? todayISO();
    if (to === 'CheckedIn' && b.startDate > today) throw new BusinessError('Chưa đến ngày nhận phòng.', 'TOO_EARLY');
    if ((to === 'Completed' || to === 'NoShow') && b.startDate > today) throw new BusinessError('Chưa đến ngày sử dụng dịch vụ.', 'TOO_EARLY');
    if (to === 'Rejected' && !opts.reason?.trim()) throw new BusinessError('Vui lòng nhập lý do từ chối.', 'REASON_REQUIRED');

    const patch: Partial<Booking> = { status: to, updatedAt: nowISO() };
    let paymentStatus: PaymentStatus | undefined;
    if (to === 'Rejected') {
      patch.rejectReason = opts.reason;
      if (b.paidAmount > 0) {
        paymentStatus = 'RefundPending';
        patch.paymentStatus = paymentStatus;
        await db.refunds.add({ id: uid('rf'), bookingId: b.id, amount: b.paidAmount, reason: `Nhà cung cấp từ chối: ${opts.reason}`, status: 'pending', createdAt: nowISO(), updatedAt: nowISO() });
      }
    }
    if (to === 'Confirmed') Object.assign(patch, issueVoucherPatch({ ...b, ...patch }));
    await db.bookings.update(b.id, patch);
    await writeHistory(b, to, actor, opts.note ?? opts.reason, paymentStatus);
    const updated = { ...b, ...patch } as Booking;
    if (to === 'CheckedOut' || to === 'Completed') await accrueCommission(updated);
    if (b.userId)
      await notify({ userId: b.userId, audience: 'customer', title: `Đơn ${b.code}: ${BOOKING_STATUS_LABEL[to]}`, message: `${b.serviceSnapshot.name}${opts.reason ? ` – ${opts.reason}` : ''}`, link: `/tai-khoan/don-hang/${b.id}`, type: 'booking' });
    await audit(actor, `booking.${to.toLowerCase()}`, 'Booking', b.id, { status: b.status }, { status: to }, opts.reason);
    return updated;
  });
}

/* ---------------- HUỶ ĐƠN + HOÀN TIỀN ---------------- */
export async function previewCancellation(b: Booking, today = todayISO()) {
  const settings = await getSettings();
  return quoteRefund(b.serviceSnapshot.cancellationPolicy, b.paidAmount, b.startDate, today, settings);
}

export function canCustomerCancel(b: Pick<Booking, 'status' | 'startDate'>, today = todayISO()): boolean {
  return ['Pending', 'Confirmed'].includes(b.status) && b.startDate >= today;
}

export async function cancelBooking(bookingId: string, actor: Actor, reason: string, opts: { force?: boolean; today?: ISODate; guestAccess?: boolean } = {}): Promise<Booking> {
  const settings = await getSettings();
  return db.transaction('rw', db.tables, async () => {
    const b = await db.bookings.get(bookingId);
    if (!b) throw new BusinessError('Không tìm thấy đơn.', 'NOT_FOUND');
    const isOwner = (actor.id && b.userId === actor.id) || (!actor.id && opts.guestAccess && !b.userId);
    const asCustomer = actor.role === 'customer' || actor.role === 'guest';
    if (asCustomer && !isOwner) throw new BusinessError('Bạn không có quyền huỷ đơn này.', 'FORBIDDEN');
    if (!asCustomer) assertCanManage(b, actor);
    if (!['Pending', 'Confirmed'].includes(b.status)) throw new BusinessError('Chỉ huỷ được đơn đang chờ hoặc đã xác nhận.', 'INVALID_TRANSITION');
    const today = opts.today ?? todayISO();
    if (!opts.force && b.startDate < today) throw new BusinessError('Không thể huỷ đơn đã qua ngày sử dụng.', 'TOO_LATE');
    if (!reason.trim()) throw new BusinessError('Vui lòng cho biết lý do huỷ.', 'REASON_REQUIRED');
    const quote = quoteRefund(b.serviceSnapshot.cancellationPolicy, b.paidAmount, b.startDate, today, settings);
    const refundAmount = asCustomer ? quote.refundAmount : b.paidAmount;
    const now = nowISO();
    let paymentStatus: PaymentStatus = b.paymentStatus;
    if (refundAmount > 0) {
      paymentStatus = 'RefundPending';
      await db.refunds.add({ id: uid('rf'), bookingId: b.id, amount: refundAmount, reason, status: 'pending', createdAt: now, updatedAt: now });
    }
    const patch: Partial<Booking> = { status: 'Cancelled', cancelReason: reason, paymentStatus, updatedAt: now };
    await db.bookings.update(b.id, patch);
    await writeHistory(b, 'Cancelled', actor, `${reason}${refundAmount ? ` · Hoàn ${formatVND(refundAmount)}` : ''}`, paymentStatus);
    await notify({ userId: null, audience: 'partner', partnerId: b.partnerId, title: `Đơn ${b.code} đã bị huỷ`, message: `${b.serviceSnapshot.name} · ${reason}`, link: '/doi-tac/don-hang', type: 'booking' });
    if (refundAmount > 0) await notify({ userId: null, audience: 'admin', title: 'Yêu cầu hoàn tiền', message: `${b.code} · ${formatVND(refundAmount)}`, link: '/quan-tri/thanh-toan', type: 'payment' });
    if (b.userId && !asCustomer) await notify({ userId: b.userId, audience: 'customer', title: `Đơn ${b.code} đã bị huỷ`, message: reason, link: `/tai-khoan/don-hang/${b.id}`, type: 'booking' });
    await audit(actor, 'booking.cancel', 'Booking', b.id, { status: b.status }, { status: 'Cancelled', refundAmount }, reason);
    return { ...b, ...patch } as Booking;
  });
}

export async function processRefund(refundId: string, approve: boolean, actor: Actor, note?: string): Promise<void> {
  requirePermission(actor, 'payment:verify');
  await db.transaction('rw', db.tables, async () => {
    const rf = await db.refunds.get(refundId);
    if (!rf || rf.status !== 'pending') throw new BusinessError('Yêu cầu hoàn tiền không hợp lệ.', 'INVALID');
    const b = await db.bookings.get(rf.bookingId);
    if (!b) throw new BusinessError('Không tìm thấy đơn.', 'NOT_FOUND');
    const now = nowISO();
    await db.refunds.update(rf.id, { status: approve ? 'completed' : 'rejected', processedBy: actor.id, updatedAt: now });
    const paymentStatus: PaymentStatus = approve ? 'Refunded' : b.paidAmount >= b.price.total ? 'Paid' : b.paidAmount > 0 ? 'PartiallyPaid' : 'Unpaid';
    await db.bookings.update(b.id, { paymentStatus, updatedAt: now });
    await writeHistory(b, b.status, actor, approve ? `Đã hoàn ${formatVND(rf.amount)}` : `Từ chối hoàn tiền${note ? `: ${note}` : ''}`, paymentStatus);
    const cm = await db.commissions.where('bookingId').equals(b.id).first();
    if (cm && approve) await db.commissions.update(cm.id, { status: 'reversed', updatedAt: now });
    if (b.userId) await notify({ userId: b.userId, audience: 'customer', title: approve ? 'Đã hoàn tiền' : 'Yêu cầu hoàn tiền bị từ chối', message: `${b.code} · ${formatVND(rf.amount)}`, link: `/tai-khoan/don-hang/${b.id}`, type: 'payment' });
    await audit(actor, approve ? 'refund.complete' : 'refund.reject', 'Refund', rf.id, { status: 'pending' }, { status: approve ? 'completed' : 'rejected' }, note);
  });
}

/** Đối tác / kế toán ghi nhận thanh toán tại quầy. */
export async function recordPayment(bookingId: string, amount: number, method: PaymentMethod, actor: Actor): Promise<void> {
  if (amount <= 0) throw new BusinessError('Số tiền phải lớn hơn 0.', 'INVALID_AMOUNT');
  await db.transaction('rw', db.tables, async () => {
    const b = await db.bookings.get(bookingId);
    if (!b) throw new BusinessError('Không tìm thấy đơn.', 'NOT_FOUND');
    assertCanManage(b, actor);
    const due = b.price.total - b.paidAmount;
    if (amount > due) throw new BusinessError(`Số tiền vượt quá số còn phải thu (${formatVND(due)}).`, 'INVALID_AMOUNT');
    const paidAmount = b.paidAmount + amount;
    const paymentStatus: PaymentStatus = paidAmount >= b.price.total ? 'Paid' : 'PartiallyPaid';
    const now = nowISO();
    await db.payments.add({ id: uid('pay'), bookingId, method, amount, status: 'success', reference: `REC-${Date.now().toString(36).toUpperCase()}`, isSimulated: false, note: `Ghi nhận bởi ${actor.name}`, verifiedBy: actor.id, verifiedAt: now, createdAt: now, updatedAt: now });
    const patch: Partial<Booking> = { paidAmount, paymentStatus, holdExpiresAt: null, updatedAt: now };
    Object.assign(patch, issueVoucherPatch({ ...b, ...patch }));
    await db.bookings.update(bookingId, patch);
    await writeHistory(b, b.status, actor, `Ghi nhận thanh toán ${formatVND(amount)}`, paymentStatus);
    await audit(actor, 'payment.record', 'Booking', bookingId, { paidAmount: b.paidAmount }, { paidAmount, paymentStatus });
  });
}

/* ---------------- ĐỔI LỊCH ---------------- */
export async function requestChange(bookingId: string, actor: Actor, newStartDate: ISODate, reason: string, opts: { newEndDate?: ISODate; newTime?: string; guestAccess?: boolean } = {}): Promise<void> {
  const b = await db.bookings.get(bookingId);
  if (!b) throw new BusinessError('Không tìm thấy đơn.', 'NOT_FOUND');
  const isOwner = (actor.id && b.userId === actor.id) || (!actor.id && opts.guestAccess && !b.userId);
  if (!isOwner && !isBackoffice(actor)) throw new BusinessError('Bạn không có quyền với đơn này.', 'FORBIDDEN');
  if (!['Pending', 'Confirmed'].includes(b.status)) throw new BusinessError('Chỉ đổi lịch được với đơn đang chờ hoặc đã xác nhận.', 'INVALID');
  if (b.changeRequest?.status === 'pending') throw new BusinessError('Đơn đang có một yêu cầu đổi lịch chờ xử lý.', 'DUPLICATE');
  if (newStartDate < todayISO()) throw new BusinessError('Ngày mới không được ở quá khứ.', 'PAST_DATE');
  const span = diffDays(b.startDate, b.endDate);
  const newEndDate = opts.newEndDate ?? addDays(newStartDate, span);
  if (b.kind === 'stay' && newEndDate <= newStartDate) throw new BusinessError('Ngày trả phòng phải sau ngày nhận phòng.', 'INVALID_RANGE');
  if (!reason.trim()) throw new BusinessError('Vui lòng nhập lý do đổi lịch.', 'REASON_REQUIRED');
  const changeRequest = { newStartDate, newEndDate, newTime: opts.newTime, reason, status: 'pending' as const, requestedAt: nowISO() };
  await db.bookings.update(bookingId, { changeRequest, updatedAt: nowISO() });
  await notify({ userId: null, audience: 'partner', partnerId: b.partnerId, title: `Yêu cầu đổi lịch ${b.code}`, message: `${b.guest.fullName}: ${reason}`, link: '/doi-tac/don-hang', type: 'booking' });
  await audit(actor, 'booking.change_request', 'Booking', bookingId, undefined, changeRequest);
}

export async function resolveChange(bookingId: string, approve: boolean, actor: Actor, note?: string): Promise<void> {
  const settings = await getSettings();
  await db.transaction('rw', db.tables, async () => {
    const b = await db.bookings.get(bookingId);
    if (!b?.changeRequest || b.changeRequest.status !== 'pending') throw new BusinessError('Không có yêu cầu đổi lịch chờ xử lý.', 'INVALID');
    assertCanManage(b, actor);
    const cr = b.changeRequest;
    const now = nowISO();
    if (!approve) {
      await db.bookings.update(b.id, { changeRequest: { ...cr, status: 'rejected', resolvedAt: now, resolveNote: note ?? null }, updatedAt: now });
    } else {
      const patch: Partial<Booking> = { startDate: cr.newStartDate, endDate: cr.newEndDate, changeRequest: { ...cr, status: 'approved', resolvedAt: now, resolveNote: note ?? null }, updatedAt: now };
      const items = await db.bookingItems.where('bookingId').equals(b.id).toArray();
      const unitItem = items.find((i) => i.type === 'unit');
      if (unitItem) {
        const avail = await minUnitAvailable(unitItem.refId, cr.newStartDate, cr.newEndDate, b.id);
        if (avail < unitItem.quantity) throw new BusinessError('Không đủ chỗ trống cho ngày mới.', 'SOLD_OUT');
        const unit = await db.units.get(unitItem.refId);
        if (unit) {
          const [rates, overrides] = await Promise.all([db.seasonRates.where('parentId').equals(unit.parentId).toArray(), db.inventory.where('targetId').equals(unit.id).toArray()]);
          const q = quoteUnit({ unit, checkIn: cr.newStartDate, checkOut: cr.newEndDate, quantity: unitItem.quantity, guests: { adults: b.adults, childAges: b.childAges }, ctx: { rates, overrides, settings }, settings: b.price, unitWord: b.kind === 'cruise' ? 'cabin' : 'phòng' });
          const nights = diffDays(cr.newStartDate, cr.newEndDate);
          const otherLines = b.price.lines.filter((l) => l.kind === 'addon');
          patch.price = buildBreakdown({
            subtotal: q.subtotal,
            subtotalLabel: q.lines[0].label,
            surcharges: q.lines.filter((l) => l.kind === 'surcharge').map((l) => ({ label: l.label, amount: l.amount })),
            addons: otherLines.map((l) => ({ label: l.label, amount: l.amount })),
            discount: b.price.discount,
            discountLabel: b.price.lines.find((l) => l.kind === 'discount')?.label,
            nightly: q.nightly,
            settings: { serviceFeeRate: b.price.serviceFeeRate, taxRate: b.price.taxRate },
          });
          await db.bookingItems.update(unitItem.id, { nights, amount: q.subtotal, unitPrice: Math.round(q.subtotal / Math.max(1, nights * unitItem.quantity)), updatedAt: now });
          patch.paymentStatus = b.paidAmount >= patch.price.total ? 'Paid' : b.paidAmount > 0 ? 'PartiallyPaid' : 'Unpaid';
        }
      }
      for (const it of items.filter((i) => i.type === 'ticket')) {
        const pkg = await db.packages.get(it.refId);
        const time = cr.newTime ?? it.time ?? '';
        if (!pkg) continue;
        const slot = (await packageAvailability(pkg, cr.newStartDate, b.id)).find((s) => s.slot === time);
        if (!slot || slot.available < (it.seats ?? it.quantity)) throw new BusinessError('Khung giờ của ngày mới đã hết chỗ.', 'SOLD_OUT');
        await db.bookingItems.update(it.id, { date: cr.newStartDate, time, updatedAt: now });
        patch.time = time;
      }
      const comboItem = items.find((i) => i.type === 'combo');
      if (comboItem) {
        const combo = await db.combos.get(comboItem.refId);
        if (combo && (await comboAvailability(combo, cr.newStartDate, b.id)) < (comboItem.seats ?? 0)) throw new BusinessError('Combo đã hết suất cho ngày mới.', 'SOLD_OUT');
        await db.bookingItems.update(comboItem.id, { date: cr.newStartDate, updatedAt: now });
      }
      const legs = items.filter((i) => i.type === 'vehicle');
      if (legs.length) {
        const shift = diffDays(b.startDate, cr.newStartDate);
        for (const leg of legs) {
          const d = addDays(leg.date ?? b.startDate, shift);
          if ((await vehicleAvailability(leg.refId, d, b.id)) < 1) throw new BusinessError(`Xe đã kín lịch ngày ${d}.`, 'SOLD_OUT');
          await db.bookingItems.update(leg.id, { date: d, time: leg === legs[0] ? (cr.newTime ?? leg.time) : leg.time, updatedAt: now });
        }
        if (cr.newTime) patch.time = cr.newTime;
      }
      await db.bookings.update(b.id, patch);
      await writeHistory(b, b.status, actor, `Đổi lịch sang ${cr.newStartDate}${cr.newEndDate !== cr.newStartDate ? ` → ${cr.newEndDate}` : ''}`);
    }
    if (b.userId) await notify({ userId: b.userId, audience: 'customer', title: approve ? 'Yêu cầu đổi lịch được chấp nhận' : 'Yêu cầu đổi lịch bị từ chối', message: `${b.code}${note ? ` – ${note}` : ''}`, link: `/tai-khoan/don-hang/${b.id}`, type: 'booking' });
    await audit(actor, approve ? 'booking.change_approve' : 'booking.change_reject', 'Booking', b.id, { startDate: b.startDate, endDate: b.endDate }, { startDate: cr.newStartDate, endDate: cr.newEndDate });
  });
}

export async function updateInternalNote(bookingId: string, note: string, actor: Actor) {
  const b = await db.bookings.get(bookingId);
  if (!b) throw new BusinessError('Không tìm thấy đơn.', 'NOT_FOUND');
  assertCanManage(b, actor);
  await db.bookings.update(bookingId, { internalNote: note, updatedAt: nowISO() });
  await audit(actor, 'booking.note', 'Booking', bookingId, { internalNote: b.internalNote }, { internalNote: note });
}

/* ---------------- ĐÁNH GIÁ ---------------- */
export function serviceTable(kind: ServiceKind) {
  return kind === 'stay' ? db.properties : kind === 'cruise' ? db.cruises : kind === 'activity' ? db.activities : kind === 'combo' ? db.combos : null;
}

export async function recalcRating(kind: ServiceKind, serviceId: string) {
  const table = serviceTable(kind);
  if (!table) return;
  const rs = (await db.reviews.where('serviceId').equals(serviceId).toArray()).filter((r) => r.status !== 'hidden');
  const ratingCount = rs.length;
  const ratingAvg = ratingCount ? +(rs.reduce((a, r) => a + r.rating, 0) / ratingCount).toFixed(1) : 0;
  await table.update(serviceId, { ratingAvg, ratingCount });
}

export interface ReviewInput {
  rating: number;
  title: string;
  content: string;
  travelerType: TravelerType;
  scores?: Review['scores'];
}

export async function submitReview(bookingId: string, actor: Actor, input: ReviewInput): Promise<Review> {
  return db.transaction('rw', db.tables, async () => {
    const b = await db.bookings.get(bookingId);
    if (!b) throw new BusinessError('Không tìm thấy đơn.', 'NOT_FOUND');
    if (!actor.id || b.userId !== actor.id) throw new BusinessError('Bạn chỉ có thể đánh giá đơn của mình.', 'FORBIDDEN');
    if (!['CheckedOut', 'Completed'].includes(b.status)) throw new BusinessError('Chỉ đánh giá được sau khi hoàn thành dịch vụ.', 'NOT_COMPLETED');
    if (b.reviewed) throw new BusinessError('Bạn đã đánh giá đơn này.', 'DUPLICATE');
    if (input.rating < 1 || input.rating > 5) throw new BusinessError('Điểm đánh giá từ 1 đến 5.', 'INVALID');
    if (input.content.trim().length < 20) throw new BusinessError('Nội dung đánh giá tối thiểu 20 ký tự.', 'INVALID');
    const now = nowISO();
    const review: Review = {
      id: uid('rv'), bookingId, userId: actor.id, authorName: actor.name, serviceKind: b.kind, serviceId: b.serviceId, partnerId: b.partnerId,
      rating: input.rating, scores: input.scores ?? {}, travelerType: input.travelerType, title: input.title.trim() || 'Đánh giá', content: input.content.trim(),
      photos: [], stayDate: b.startDate, status: 'published', isDemo: false, createdAt: now, updatedAt: now,
    };
    await db.reviews.add(review);
    await db.bookings.update(bookingId, { reviewed: true, updatedAt: now });
    await recalcRating(b.kind, b.serviceId);
    await notify({ userId: null, audience: 'partner', partnerId: b.partnerId, title: `Đánh giá mới ${input.rating}/5`, message: `${b.serviceSnapshot.name}: ${review.title}`, link: '/doi-tac/danh-gia', type: 'review' });
    await audit(actor, 'review.create', 'Review', review.id, undefined, { rating: input.rating });
    return review;
  });
}

/* ---------------- KHIẾU NẠI ---------------- */
export async function fileComplaint(bookingId: string, actor: Actor, subject: string, content: string) {
  if (!subject.trim() || !content.trim()) throw new BusinessError('Vui lòng nhập tiêu đề và nội dung.', 'INVALID');
  const now = nowISO();
  const id = uid('cpl');
  await db.complaints.add({ id, bookingId, userId: actor.id, subject, content, status: 'open', createdAt: now, updatedAt: now });
  await notify({ userId: null, audience: 'admin', title: 'Yêu cầu hỗ trợ mới', message: subject, link: '/quan-tri/don-hang', type: 'complaint' });
  await audit(actor, 'complaint.create', 'Complaint', id, undefined, { subject });
}

export async function resolveComplaint(id: string, status: 'in_progress' | 'resolved' | 'rejected', resolution: string, actor: Actor) {
  requirePermission(actor, 'booking:manage:all');
  const c = await db.complaints.get(id);
  if (!c) throw new BusinessError('Không tìm thấy yêu cầu.', 'NOT_FOUND');
  await db.complaints.update(id, { status, resolution, updatedAt: nowISO() });
  if (c.userId) await notify({ userId: c.userId, audience: 'customer', title: 'Cập nhật yêu cầu hỗ trợ', message: `${c.subject}: ${resolution}`, link: `/tai-khoan/don-hang/${c.bookingId}`, type: 'complaint' });
  await audit(actor, 'complaint.update', 'Complaint', id, { status: c.status }, { status, resolution });
}
