import { db } from '@/database/db';
import type { Activity, Booking, BookingItem, BookingStatus, Combo, ISODate, TicketPackage, Unit } from '@/types/models';
import { dayOfWeek, eachNight } from '@/utils/date';

/**
 * TỒN KHO ĐỘNG (kế thừa Booking Biển Quỳnh): không trừ cứng vào bảng, tính từ booking đang giữ chỗ.
 * - Unit (phòng / căn villa / cabin): theo từng đêm.
 * - Gói vé (du thuyền ngày, tour, vé): theo ngày + khung giờ.
 * - Combo: theo ngày khởi hành (số khách).
 * - Xe: theo ngày (số xe).
 * Đơn chưa thanh toán quá hạn giữ chỗ không còn giữ tồn (sẽ được tự huỷ).
 */
export const HOLDING_STATUSES: BookingStatus[] = ['Pending', 'Confirmed', 'CheckedIn'];

export function isHolding(b: Pick<Booking, 'status' | 'holdExpiresAt' | 'paidAmount'>, now = Date.now()): boolean {
  if (!HOLDING_STATUSES.includes(b.status)) return false;
  if (b.status === 'Pending' && b.paidAmount === 0 && b.holdExpiresAt && Date.parse(b.holdExpiresAt) < now) return false;
  return true;
}

async function holdingItems(refId: string, excludeBookingId?: string): Promise<{ item: BookingItem; booking: Booking }[]> {
  const items = await db.bookingItems.where('refId').equals(refId).toArray();
  if (!items.length) return [];
  const ids = [...new Set(items.map((i) => i.bookingId))].filter((id) => id !== excludeBookingId);
  const bookings = await db.bookings.bulkGet(ids);
  const map = new Map(bookings.filter((b): b is Booking => !!b && isHolding(b)).map((b) => [b.id, b]));
  return items.filter((i) => map.has(i.bookingId)).map((item) => ({ item, booking: map.get(item.bookingId)! }));
}

export interface DayAvailability {
  date: ISODate;
  capacity: number;
  booked: number;
  available: number;
  stopSell: boolean;
  blocked: number;
  overbooked: boolean;
  priceOverride?: number | null;
}

/** Tồn theo đêm của một Unit trong [from, toExclusive). */
export async function unitAvailability(unitId: string, from: ISODate, toExclusive: ISODate, options: { excludeBookingId?: string } = {}): Promise<DayAvailability[]> {
  const unit = await db.units.get(unitId);
  if (!unit) return [];
  const [overrides, held] = await Promise.all([
    db.inventory.where('targetId').equals(unitId).toArray(),
    holdingItems(unitId, options.excludeBookingId),
  ]);
  const ovMap = new Map(overrides.filter((o) => !o.slot).map((o) => [o.date, o]));
  const relevant = held.filter(({ item, booking }) => item.type === 'unit' && booking.startDate < toExclusive && booking.endDate > from);
  return eachNight(from, toExclusive).map((date) => {
    const ov = ovMap.get(date);
    const capacity = unit.status === 'active' ? Math.max(0, unit.totalUnits + (ov?.adjustment ?? 0) - (ov?.blocked ?? 0)) : 0;
    const booked = relevant.filter(({ booking }) => booking.startDate <= date && booking.endDate > date).reduce((s, { item }) => s + item.quantity, 0);
    const stopSell = ov?.stopSell ?? false;
    return {
      date,
      capacity,
      booked,
      available: stopSell ? 0 : Math.max(0, capacity - booked),
      stopSell,
      blocked: ov?.blocked ?? 0,
      overbooked: booked > capacity,
      priceOverride: ov?.priceOverride,
    };
  });
}

/** Số đơn vị tối đa đặt được liên tục cho cả khoảng ngày. */
export async function minUnitAvailable(unitId: string, checkIn: ISODate, checkOut: ISODate, excludeBookingId?: string): Promise<number> {
  const days = await unitAvailability(unitId, checkIn, checkOut, { excludeBookingId });
  if (!days.length) return 0;
  return Math.min(...days.map((d) => d.available));
}

export async function parentUnitsAvailability(parentId: string, checkIn: ISODate, checkOut: ISODate) {
  const units = (await db.units.where('parentId').equals(parentId).toArray()).filter((u) => u.status === 'active').sort((a, b) => a.sortOrder - b.sortOrder);
  const out: { unit: Unit; available: number }[] = [];
  for (const unit of units) out.push({ unit, available: await minUnitAvailable(unit.id, checkIn, checkOut) });
  return out;
}

/* ---------------- GÓI VÉ ---------------- */

export interface SlotAvailability {
  slot: string;
  capacity: number;
  booked: number;
  available: number;
  stopSell: boolean;
}

export function operatesOn(activity: Pick<Activity, 'operatingDays'> | null | undefined, date: ISODate): boolean {
  if (!activity || !activity.operatingDays.length) return true;
  return activity.operatingDays.includes(dayOfWeek(date));
}

export async function packageAvailability(pkg: TicketPackage, date: ISODate, excludeBookingId?: string): Promise<SlotAvailability[]> {
  const [overrides, held] = await Promise.all([
    db.inventory.where('[targetId+date]').equals([pkg.id, date]).toArray(),
    holdingItems(pkg.id, excludeBookingId),
  ]);
  const dayOv = overrides.find((o) => !o.slot);
  return pkg.timeslots.map((slot) => {
    const ov = overrides.find((o) => o.slot === slot);
    const capacity = pkg.status === 'active' ? Math.max(0, pkg.capacityPerSlot + (dayOv?.adjustment ?? 0) + (ov?.adjustment ?? 0) - (dayOv?.blocked ?? 0) - (ov?.blocked ?? 0)) : 0;
    const booked = held.filter(({ item }) => item.type === 'ticket' && item.date === date && item.time === slot).reduce((s, { item }) => s + (item.seats ?? item.quantity), 0);
    const stopSell = !!(dayOv?.stopSell || ov?.stopSell);
    return { slot, capacity, booked, available: stopSell ? 0 : Math.max(0, capacity - booked), stopSell };
  });
}

/* ---------------- COMBO ---------------- */

export async function comboAvailability(combo: Combo, date: ISODate, excludeBookingId?: string): Promise<number> {
  const [overrides, held] = await Promise.all([db.inventory.where('[targetId+date]').equals([combo.id, date]).toArray(), holdingItems(combo.id, excludeBookingId)]);
  const ov = overrides.find((o) => !o.slot);
  if (ov?.stopSell || combo.status !== 'active') return 0;
  const capacity = Math.max(0, combo.dailyCapacity + (ov?.adjustment ?? 0) - (ov?.blocked ?? 0));
  const booked = held.filter(({ item, booking }) => item.type === 'combo' && booking.startDate === date).reduce((s, { item }) => s + (item.seats ?? 0), 0);
  return Math.max(0, capacity - booked);
}

/* ---------------- XE ---------------- */

export async function vehicleAvailability(vehicleId: string, date: ISODate, excludeBookingId?: string): Promise<number> {
  const v = await db.vehicles.get(vehicleId);
  if (!v || v.status !== 'active') return 0;
  const [overrides, held] = await Promise.all([db.inventory.where('[targetId+date]').equals([vehicleId, date]).toArray(), holdingItems(vehicleId, excludeBookingId)]);
  const ov = overrides.find((o) => !o.slot);
  if (ov?.stopSell) return 0;
  const booked = held.filter(({ item }) => item.type === 'vehicle' && item.date === date).reduce((s, { item }) => s + item.quantity, 0);
  return Math.max(0, v.fleetSize + (ov?.adjustment ?? 0) - (ov?.blocked ?? 0) - booked);
}
