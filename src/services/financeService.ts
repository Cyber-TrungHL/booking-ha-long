import { db } from '@/database/db';
import type { Booking, ISODate, Settlement } from '@/types/models';
import { audit, BusinessError, notify, requirePermission, type Actor } from './core';
import { commissionFor } from './pricing';
import { addMonths, monthKey, nowISO, todayISO } from '@/utils/date';
import { uid } from '@/utils/id';

/** Booking được tính doanh thu (đã sử dụng dịch vụ). */
export const REVENUE_STATUSES: Booking['status'][] = ['CheckedOut', 'Completed'];
export const isRevenue = (b: Booking) => REVENUE_STATUSES.includes(b.status);

/** Doanh thu ghi nhận (GBV) = tổng tiền booking đang hiệu lực hoặc đã hoàn thành (không tính huỷ/từ chối). */
export const isGross = (b: Booking) => !['Cancelled', 'Rejected'].includes(b.status);

export interface RevenuePoint {
  key: string;
  gross: number;
  revenue: number;
  commission: number;
  bookings: number;
}

export function revenueByMonth(bookings: Booking[], commissionRate: (b: Booking) => number, months = 12, today = todayISO()): RevenuePoint[] {
  const keys: string[] = [];
  for (let i = months - 1; i >= 0; i--) keys.push(monthKey(addMonths(`${monthKey(today)}-01`, -i)));
  const map = new Map(keys.map((k) => [k, { key: k, gross: 0, revenue: 0, commission: 0, bookings: 0 }]));
  for (const b of bookings) {
    const p = map.get(monthKey(b.startDate));
    if (!p) continue;
    if (isGross(b)) {
      p.gross += b.price.total;
      p.bookings += 1;
    }
    if (isRevenue(b)) {
      p.revenue += b.price.total;
      p.commission += commissionFor(b.price.total, commissionRate(b));
    }
  }
  return [...map.values()];
}

export function revenueByDay(bookings: Booking[], from: ISODate, to: ISODate) {
  const map = new Map<string, number>();
  for (const b of bookings) if (isGross(b) && b.startDate >= from && b.startDate <= to) map.set(b.startDate, (map.get(b.startDate) ?? 0) + b.price.total);
  return [...map.entries()].sort().map(([date, total]) => ({ date, total }));
}

/** Tạo kỳ đối soát cho đối tác: gom các booking đã hoàn thành trong kỳ, chưa đối soát. */
export async function createSettlement(partnerId: string, periodStart: ISODate, periodEnd: ISODate, actor: Actor): Promise<Settlement> {
  requirePermission(actor, 'finance:manage');
  if (periodEnd < periodStart) throw new BusinessError('Kỳ đối soát không hợp lệ.', 'INVALID');
  return db.transaction('rw', db.tables, async () => {
    const partner = await db.partners.get(partnerId);
    if (!partner) throw new BusinessError('Không tìm thấy đối tác.', 'NOT_FOUND');
    const bookings = (await db.bookings.where('partnerId').equals(partnerId).toArray()).filter(
      (b) => isRevenue(b) && !b.settlementId && b.endDate >= periodStart && b.endDate <= periodEnd,
    );
    if (!bookings.length) throw new BusinessError('Không có booking hoàn thành nào chưa đối soát trong kỳ này.', 'EMPTY');
    const commissions = await db.commissions.where('partnerId').equals(partnerId).toArray();
    const refunds = await db.refunds.toArray();
    const id = uid('st');
    const now = nowISO();
    let gross = 0;
    let commission = 0;
    for (const b of bookings) {
      gross += b.price.total;
      let cm = commissions.find((c) => c.bookingId === b.id);
      if (!cm) {
        cm = { id: uid('cm'), bookingId: b.id, partnerId, bookingTotal: b.price.total, rate: partner.commissionRate, amount: commissionFor(b.price.total, partner.commissionRate), status: 'accrued', settlementId: null, createdAt: now, updatedAt: now };
        await db.commissions.add(cm);
      }
      commission += cm.amount;
      await db.commissions.update(cm.id, { settlementId: id, status: 'settled', updatedAt: now });
      await db.bookings.update(b.id, { settlementId: id, updatedAt: now });
    }
    const refundAmount = refunds.filter((r) => r.status === 'completed' && bookings.some((b) => b.id === r.bookingId)).reduce((s, r) => s + r.amount, 0);
    const st: Settlement = { id, partnerId, periodStart, periodEnd, bookingIds: bookings.map((b) => b.id), grossAmount: gross, commissionAmount: commission, refundAmount, netPayable: gross - commission - refundAmount, status: 'draft', createdAt: now, updatedAt: now, createdBy: actor.id };
    await db.settlements.add(st);
    await notify({ userId: null, audience: 'partner', partnerId, title: 'Kỳ đối soát mới', message: `${periodStart} → ${periodEnd}: ${bookings.length} booking`, link: '/doi-tac/doi-soat', type: 'system' });
    await audit(actor, 'settlement.create', 'Settlement', id, undefined, { gross, commission });
    return st;
  });
}

export async function advanceSettlement(id: string, actor: Actor): Promise<void> {
  requirePermission(actor, 'finance:manage');
  const st = await db.settlements.get(id);
  if (!st) throw new BusinessError('Không tìm thấy kỳ đối soát.', 'NOT_FOUND');
  const now = nowISO();
  if (st.status === 'draft') await db.settlements.update(id, { status: 'confirmed', confirmedAt: now, updatedAt: now });
  else if (st.status === 'confirmed') await db.settlements.update(id, { status: 'paid', paidAt: now, updatedAt: now });
  else throw new BusinessError('Kỳ đối soát đã hoàn tất.', 'INVALID');
  const next = st.status === 'draft' ? 'confirmed' : 'paid';
  await notify({ userId: null, audience: 'partner', partnerId: st.partnerId, title: next === 'paid' ? 'Đã thanh toán đối soát' : 'Kỳ đối soát đã được xác nhận', message: `${st.periodStart} → ${st.periodEnd}`, link: '/doi-tac/doi-soat', type: 'system' });
  await audit(actor, `settlement.${next}`, 'Settlement', id, { status: st.status }, { status: next });
}
