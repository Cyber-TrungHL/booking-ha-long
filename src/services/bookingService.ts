import { db } from '@/database/db';
import type { Booking, BookingItem, Coupon, Customer, Payment, PaymentStatus, ServiceSnapshot, SystemSetting, TicketPackage } from '@/types/models';
import type { AddonPick, BookingRequest, CheckoutInput, DraftItem, OnlineScenario, Quote } from '@/types/booking';
import {
  addonAmount,
  classifyGuests,
  depositAmount,
  evaluateCoupon,
  packageSubtotal,
  quoteCombo,
  quotePackage,
  quoteTransfer,
  quoteUnit,
  withDiscount,
  type AddonSelection,
} from './pricing';
import { comboAvailability, minUnitAvailable, operatesOn, packageAvailability, vehicleAvailability } from './inventoryService';
import { audit, BusinessError, getSettings, notify, requirePermission, SYSTEM_ACTOR, type Actor } from './core';
import { addDays, diffDays, nowHHmm, nowISO, todayISO } from '@/utils/date';
import { bookingCode, uid } from '@/utils/id';
import { formatVND } from '@/utils/format';
import { formatDate } from '@/utils/date';
import { TRANSFER_PLACES } from '@/data/defaults';

/* ====================================================================
 * HỖ TRỢ
 * ==================================================================== */

export function guestCount(r: { adults: number; childAges: number[]; seniors?: number }): number {
  return r.adults + r.childAges.length + (r.seniors ?? 0);
}

export function guestSummary(r: { adults: number; childAges: number[]; seniors?: number }): string {
  const parts = [`${r.adults} người lớn`];
  if (r.childAges.length) parts.push(`${r.childAges.length} trẻ em (${r.childAges.map((a) => `${a} tuổi`).join(', ')})`);
  if (r.seniors) parts.push(`${r.seniors} người cao tuổi`);
  return parts.join(' · ');
}

export function placeName(id: string): string {
  return TRANSFER_PLACES.find((p) => p.id === id)?.name ?? id;
}

function assertGuests(r: { adults: number; childAges: number[] }) {
  if (r.adults < 1) throw new BusinessError('Cần ít nhất 1 người lớn.', 'INVALID_GUESTS');
  if (r.childAges.some((a) => a < 0 || a > 17 || !Number.isFinite(a))) throw new BusinessError('Vui lòng chọn tuổi cho từng trẻ em (0–17).', 'INVALID_GUESTS');
}

async function assertSlot(pkg: TicketPackage | undefined, parentId: string, date: string, slot: string, seats: number, today: string, nowTime: string) {
  if (!pkg || pkg.parentId !== parentId || pkg.status !== 'active') throw new BusinessError('Gói vé không còn mở bán.', 'INACTIVE');
  if (!pkg.timeslots.includes(slot)) throw new BusinessError('Khung giờ không hợp lệ.', 'INVALID_TIME');
  if (date === today && slot <= nowTime) throw new BusinessError(`Khung giờ ${slot} hôm nay đã qua.`, 'PAST_TIME');
  const slots = await packageAvailability(pkg, date);
  const s = slots.find((x) => x.slot === slot);
  if (!s || s.available < seats)
    throw new BusinessError(!s || s.available === 0 ? `Khung giờ ${slot} ngày ${formatDate(date)} đã hết chỗ.` : `Khung giờ ${slot} chỉ còn ${s.available} chỗ.`, 'SOLD_OUT');
}

/* ====================================================================
 * KIỂM TRA YÊU CẦU ĐẶT
 * ==================================================================== */

export async function validateRequest(req: BookingRequest, today = todayISO(), nowTime = nowHHmm()): Promise<void> {
  if (req.kind === 'transfer') {
    if (req.passengers < 1) throw new BusinessError('Cần ít nhất 1 hành khách.', 'INVALID_GUESTS');
  } else assertGuests(req);

  if (req.kind === 'stay') {
    if (!req.checkIn || !req.checkOut) throw new BusinessError('Vui lòng chọn ngày nhận và trả phòng.', 'DATE_REQUIRED');
    if (req.checkIn < today) throw new BusinessError('Ngày nhận phòng không được ở quá khứ.', 'PAST_DATE');
    if (req.checkOut <= req.checkIn) throw new BusinessError('Ngày trả phòng phải sau ngày nhận phòng.', 'INVALID_RANGE');
    if (diffDays(req.checkIn, req.checkOut) > 30) throw new BusinessError('Thời gian lưu trú tối đa 30 đêm.', 'TOO_LONG');
    if (req.quantity < 1) throw new BusinessError('Số phòng phải từ 1 trở lên.', 'INVALID_ROOMS');
    const [prop, unit] = await Promise.all([db.properties.get(req.propertyId), db.units.get(req.unitId)]);
    if (!prop || !unit || unit.parentId !== prop.id) throw new BusinessError('Nơi lưu trú hoặc loại phòng không tồn tại.', 'NOT_FOUND');
    if (prop.status !== 'active' || prop.moderation !== 'approved' || unit.status !== 'active') throw new BusinessError(`${prop.name} hiện tạm ngừng nhận đặt.`, 'INACTIVE');
    if (!unit.ratePlans.some((p) => p.id === req.ratePlanId)) throw new BusinessError('Gói giá không còn áp dụng.', 'RATE_PLAN');
    const g = classifyGuests(req);
    if (g.adults > unit.maxAdults * req.quantity || g.kids + g.infants > unit.maxChildren * req.quantity)
      throw new BusinessError(`Vượt sức chứa: ${unit.name} tối đa ${unit.maxAdults} người lớn và ${unit.maxChildren} trẻ em mỗi ${prop.vertical === 'villa' ? 'căn' : 'phòng'}.`, 'OVER_CAPACITY');
    const avail = await minUnitAvailable(unit.id, req.checkIn, req.checkOut);
    if (avail < req.quantity)
      throw new BusinessError(avail === 0 ? `${unit.name} đã hết trong khoảng ngày đã chọn.` : `${unit.name} chỉ còn ${avail} trong khoảng ngày đã chọn.`, 'SOLD_OUT');
    return;
  }

  if (req.kind === 'cruise') {
    const cruise = await db.cruises.get(req.cruiseId);
    if (!cruise || cruise.status !== 'active' || cruise.moderation !== 'approved') throw new BusinessError('Du thuyền hiện không nhận đặt.', 'INACTIVE');
    const it = cruise.itineraries.find((i) => i.code === req.itineraryCode);
    if (!it) throw new BusinessError('Hành trình không tồn tại.', 'NOT_FOUND');
    if (!req.date || req.date < today) throw new BusinessError('Ngày khởi hành không được ở quá khứ.', 'PAST_DATE');
    if (it.nights > 0) {
      const unit = req.unitId ? await db.units.get(req.unitId) : undefined;
      const qty = req.quantity ?? 0;
      if (!unit || unit.parentId !== cruise.id || unit.status !== 'active') throw new BusinessError('Vui lòng chọn hạng cabin.', 'CABIN_REQUIRED');
      if (qty < 1) throw new BusinessError('Số cabin phải từ 1 trở lên.', 'INVALID_ROOMS');
      if (req.date === today) throw new BusinessError('Du thuyền ngủ đêm cần đặt trước ít nhất 1 ngày.', 'TOO_LATE');
      const g = classifyGuests(req);
      if (g.adults > unit.maxAdults * qty || g.kids + g.infants > unit.maxChildren * qty)
        throw new BusinessError(`Vượt sức chứa: ${unit.name} tối đa ${unit.maxAdults} người lớn và ${unit.maxChildren} trẻ em mỗi cabin.`, 'OVER_CAPACITY');
      const avail = await minUnitAvailable(unit.id, req.date, addDays(req.date, it.nights));
      if (avail < qty) throw new BusinessError(avail === 0 ? `Cabin ${unit.name} đã hết cho ngày khởi hành này.` : `Cabin ${unit.name} chỉ còn ${avail} cabin.`, 'SOLD_OUT');
    } else {
      const pkg = req.packageId ? await db.packages.get(req.packageId) : undefined;
      await assertSlot(pkg, cruise.id, req.date, req.slot ?? '', guestCount(req), today, nowTime);
    }
    return;
  }

  if (req.kind === 'activity') {
    const act = await db.activities.get(req.activityId);
    if (!act || act.status !== 'active' || act.moderation !== 'approved') throw new BusinessError('Dịch vụ hiện không nhận đặt.', 'INACTIVE');
    if (!req.date || req.date < today) throw new BusinessError('Ngày sử dụng không được ở quá khứ.', 'PAST_DATE');
    if (!operatesOn(act, req.date)) throw new BusinessError('Dịch vụ không hoạt động vào ngày đã chọn.', 'CLOSED_DAY');
    await assertSlot(await db.packages.get(req.packageId), act.id, req.date, req.slot, guestCount(req), today, nowTime);
    return;
  }

  if (req.kind === 'combo') {
    const combo = await db.combos.get(req.comboId);
    if (!combo || combo.status !== 'active' || combo.moderation !== 'approved') throw new BusinessError('Combo hiện không mở bán.', 'INACTIVE');
    if (!req.date || req.date <= today) throw new BusinessError('Combo cần đặt trước ít nhất 1 ngày.', 'PAST_DATE');
    if (req.date < combo.validFrom || req.date > combo.validTo) throw new BusinessError(`Combo áp dụng cho ngày khởi hành từ ${formatDate(combo.validFrom)} đến ${formatDate(combo.validTo)}.`, 'OUT_OF_RANGE');
    if (req.upgradeIds.some((id) => !combo.upgrades.some((u) => u.id === id))) throw new BusinessError('Lựa chọn nâng cấp không hợp lệ.', 'INVALID');
    const left = await comboAvailability(combo, req.date);
    const seats = guestCount(req);
    if (left < seats) throw new BusinessError(left === 0 ? 'Combo đã hết suất cho ngày khởi hành này.' : `Combo chỉ còn ${left} suất cho ngày này.`, 'SOLD_OUT');
    return;
  }

  // transfer
  const [vehicle, route] = await Promise.all([db.vehicles.get(req.vehicleId), db.transferRoutes.get(req.routeId)]);
  if (!vehicle || vehicle.status !== 'active' || vehicle.moderation !== 'approved') throw new BusinessError('Loại xe này hiện không nhận đặt.', 'INACTIVE');
  if (!route || !route.active || !route.prices[vehicle.id]) throw new BusinessError('Tuyến đường chưa có giá cho loại xe này.', 'NOT_FOUND');
  if (req.passengers > vehicle.seats) throw new BusinessError(`${vehicle.name} chở tối đa ${vehicle.seats} khách.`, 'OVER_CAPACITY');
  if (req.luggage > vehicle.luggage) throw new BusinessError(`${vehicle.name} chở tối đa ${vehicle.luggage} kiện hành lý.`, 'OVER_CAPACITY');
  if (!req.date || req.date < today || (req.date === today && req.time <= nowTime)) throw new BusinessError('Thời gian đón không được ở quá khứ.', 'PAST_DATE');
  if (!/^\d{2}:\d{2}$/.test(req.time)) throw new BusinessError('Vui lòng chọn giờ đón.', 'INVALID_TIME');
  if (req.tripType === 'round_trip') {
    if (!req.returnDate || !req.returnTime) throw new BusinessError('Vui lòng chọn ngày giờ chiều về.', 'DATE_REQUIRED');
    if (`${req.returnDate} ${req.returnTime}` <= `${req.date} ${req.time}`) throw new BusinessError('Chiều về phải sau chiều đi.', 'INVALID_RANGE');
  }
  const dates = req.tripType === 'round_trip' && req.returnDate ? (req.returnDate === req.date ? [req.date] : [req.date, req.returnDate]) : [req.date];
  for (const d of dates) {
    const need = req.tripType === 'round_trip' && req.returnDate === req.date ? 2 : 1;
    if ((await vehicleAvailability(vehicle.id, d)) < need) throw new BusinessError(`${vehicle.name} đã kín lịch ngày ${formatDate(d)}.`, 'SOLD_OUT');
  }
}

/* ====================================================================
 * BÁO GIÁ
 * ==================================================================== */

async function addonSelections(picks: AddonPick[], kind: Quote['kind'], parentId: string): Promise<AddonSelection[]> {
  if (!picks.length) return [];
  const all = await db.addons.toArray();
  return picks
    .map((p) => ({ addon: all.find((a) => a.id === p.addonId)!, quantity: Math.max(0, Math.min(20, Math.round(p.quantity))) }))
    .filter((s) => s.addon && s.addon.active && s.quantity > 0 && s.addon.kinds.includes(kind) && (s.addon.parentId === null || s.addon.parentId === parentId));
}

function freeCancelUntil(policy: ServiceSnapshot['cancellationPolicy'], startDate: string, settings: SystemSetting): string | null {
  if (policy === 'non_refundable') return null;
  const d = addDays(startDate, -settings.cancellation[policy].freeBeforeDays);
  return d >= todayISO() ? d : null;
}

export async function quoteRequest(req: BookingRequest, picks: AddonPick[] = [], settings?: SystemSetting): Promise<Quote> {
  const s = settings ?? (await getSettings());

  if (req.kind === 'stay') {
    const [prop, unit, rates, overrides] = await Promise.all([
      db.properties.get(req.propertyId),
      db.units.get(req.unitId),
      db.seasonRates.where('parentId').equals(req.propertyId).toArray(),
      db.inventory.where('targetId').equals(req.unitId).toArray(),
    ]);
    if (!prop || !unit) throw new BusinessError('Không tìm thấy nơi lưu trú.', 'NOT_FOUND');
    const plan = unit.ratePlans.find((p) => p.id === req.ratePlanId) ?? unit.ratePlans[0];
    const unitWord = prop.vertical === 'villa' ? 'căn' : 'phòng';
    const addons = await addonSelections(picks, 'stay', prop.id);
    const breakdown = quoteUnit({ unit, plan, checkIn: req.checkIn, checkOut: req.checkOut, quantity: req.quantity, guests: req, addons, ctx: { rates, overrides, settings: s }, settings: s, unitWord });
    const nights = diffDays(req.checkIn, req.checkOut);
    const policy = plan?.cancellationPolicy ?? prop.cancellationPolicy;
    const items: DraftItem[] = [
      { type: 'unit', refId: unit.id, name: `${unit.name} – ${plan?.name ?? ''}`.trim(), quantity: req.quantity, unitPrice: Math.round(breakdown.subtotal / Math.max(1, nights * req.quantity)), nights, amount: breakdown.subtotal },
      ...addons.map((a) => ({ type: 'addon' as const, refId: a.addon.id, name: a.addon.name, quantity: a.quantity, unitPrice: a.addon.price, nights, amount: addonAmount(a, nights, guestCount(req)) })),
    ];
    return {
      kind: 'stay',
      partnerId: prop.partnerId,
      serviceId: prop.id,
      snapshot: { name: prop.name, slug: prop.slug, vertical: prop.vertical, address: prop.address, image: prop.images[0]?.src ?? '', option: `${unit.name} · ${plan?.name ?? ''}`, cancellationPolicy: policy },
      title: prop.name,
      details: [
        `${formatDate(req.checkIn)} → ${formatDate(req.checkOut)} · ${nights} đêm`,
        `${unit.name} × ${req.quantity} ${unitWord} · ${plan?.name ?? ''}`,
        guestSummary(req),
      ],
      startDate: req.checkIn,
      endDate: req.checkOut,
      time: null,
      adults: req.adults,
      children: req.childAges.length,
      childAges: req.childAges,
      seniors: 0,
      breakdown,
      items,
      depositRate: prop.depositRate ?? s.defaultDepositRate,
      depositAllowed: prop.vertical === 'villa',
      payLaterAllowed: plan?.payment === 'pay_later',
      instantConfirm: false,
      freeCancelUntil: freeCancelUntil(policy, req.checkIn, s),
    };
  }

  if (req.kind === 'cruise') {
    const cruise = await db.cruises.get(req.cruiseId);
    if (!cruise) throw new BusinessError('Không tìm thấy du thuyền.', 'NOT_FOUND');
    const it = cruise.itineraries.find((i) => i.code === req.itineraryCode);
    if (!it) throw new BusinessError('Hành trình không tồn tại.', 'NOT_FOUND');
    const addons = await addonSelections(picks, 'cruise', cruise.id);
    const base = {
      kind: 'cruise' as const,
      partnerId: cruise.partnerId,
      serviceId: cruise.id,
      title: cruise.name,
      adults: req.adults,
      children: req.childAges.length,
      childAges: req.childAges,
      seniors: req.seniors ?? 0,
      depositRate: cruise.depositRate ?? s.defaultDepositRate,
      payLaterAllowed: false,
      instantConfirm: false,
      freeCancelUntil: freeCancelUntil(cruise.cancellationPolicy, req.date, s),
    };
    if (it.nights > 0) {
      const unit = await db.units.get(req.unitId ?? '');
      if (!unit) throw new BusinessError('Vui lòng chọn hạng cabin.', 'CABIN_REQUIRED');
      const [rates, overrides] = await Promise.all([db.seasonRates.where('parentId').equals(cruise.id).toArray(), db.inventory.where('targetId').equals(unit.id).toArray()]);
      const plan = unit.ratePlans.find((p) => p.id === req.ratePlanId) ?? unit.ratePlans[0];
      const qty = req.quantity ?? 1;
      const end = addDays(req.date, it.nights);
      const breakdown = quoteUnit({ unit, plan, checkIn: req.date, checkOut: end, quantity: qty, guests: req, addons, ctx: { rates, overrides, settings: s }, settings: s, unitWord: 'cabin' });
      breakdown.lines[0] = { ...breakdown.lines[0], label: `${unit.name} × ${qty} cabin · ${it.label}` };
      return {
        ...base,
        snapshot: { name: cruise.name, slug: cruise.slug, vertical: 'cruise', address: cruise.port, image: cruise.images[0]?.src ?? '', option: `${it.label} · ${unit.name}`, cancellationPolicy: cruise.cancellationPolicy },
        details: [`Khởi hành ${formatDate(req.date)} · ${it.label}`, `${unit.name} × ${qty} cabin`, guestSummary(req)],
        startDate: req.date,
        endDate: end,
        time: null,
        breakdown,
        items: [
          { type: 'unit', refId: unit.id, name: `Cabin ${unit.name} · ${it.label}`, quantity: qty, unitPrice: Math.round(breakdown.subtotal / qty), nights: it.nights, amount: breakdown.subtotal },
          ...addons.map((a) => ({ type: 'addon' as const, refId: a.addon.id, name: a.addon.name, quantity: a.quantity, unitPrice: a.addon.price, nights: it.nights, amount: addonAmount(a, it.nights, guestCount(req)) })),
        ],
        depositAllowed: true,
      };
    }
    const pkg = await db.packages.get(req.packageId ?? '');
    if (!pkg) throw new BusinessError('Vui lòng chọn gói vé.', 'PACKAGE_REQUIRED');
    const breakdown = quotePackage({ pkg, guests: req, addons, settings: s });
    return {
      ...base,
      snapshot: { name: cruise.name, slug: cruise.slug, vertical: 'cruise', address: cruise.port, image: cruise.images[0]?.src ?? '', option: `${it.label} · ${pkg.name}`, cancellationPolicy: cruise.cancellationPolicy },
      details: [`${formatDate(req.date)} · khởi hành ${req.slot}`, `${pkg.name}${pkg.seatClass ? ` · ${pkg.seatClass}` : ''}`, guestSummary(req)],
      startDate: req.date,
      endDate: req.date,
      time: req.slot ?? null,
      breakdown,
      items: [
        { type: 'ticket', refId: pkg.id, name: `Vé ${pkg.name}`, quantity: guestCount(req), unitPrice: pkg.priceAdult, nights: 0, amount: breakdown.subtotal, date: req.date, time: req.slot ?? null, seats: guestCount(req) },
        ...addons.map((a) => ({ type: 'addon' as const, refId: a.addon.id, name: a.addon.name, quantity: a.quantity, unitPrice: a.addon.price, nights: 0, amount: addonAmount(a, 0, guestCount(req)) })),
      ],
      depositAllowed: false,
    };
  }

  if (req.kind === 'activity') {
    const [act, pkg] = await Promise.all([db.activities.get(req.activityId), db.packages.get(req.packageId)]);
    if (!act || !pkg) throw new BusinessError('Không tìm thấy dịch vụ.', 'NOT_FOUND');
    const addons = await addonSelections(picks, 'activity', act.id);
    const breakdown = quotePackage({ pkg, guests: req, addons, settings: s });
    const sub = packageSubtotal(pkg, req);
    return {
      kind: 'activity',
      partnerId: act.partnerId,
      serviceId: act.id,
      snapshot: { name: act.name, slug: act.slug, vertical: 'tour', address: act.meetingPoint || act.address, image: act.images[0]?.src ?? '', option: pkg.name, cancellationPolicy: act.cancellationPolicy },
      title: act.name,
      details: [`${formatDate(req.date)} · ${req.slot}`, pkg.name, sub.parts.join(' · ')],
      startDate: req.date,
      endDate: req.date,
      time: req.slot,
      adults: req.adults,
      children: req.childAges.length,
      childAges: req.childAges,
      seniors: req.seniors ?? 0,
      breakdown,
      items: [
        { type: 'ticket', refId: pkg.id, name: `Vé ${pkg.name}`, quantity: guestCount(req), unitPrice: pkg.priceAdult, nights: 0, amount: breakdown.subtotal, date: req.date, time: req.slot, seats: guestCount(req) },
        ...addons.map((a) => ({ type: 'addon' as const, refId: a.addon.id, name: a.addon.name, quantity: a.quantity, unitPrice: a.addon.price, nights: 0, amount: addonAmount(a, 0, guestCount(req)) })),
      ],
      depositRate: 1,
      depositAllowed: false,
      payLaterAllowed: false,
      instantConfirm: act.instantConfirm,
      freeCancelUntil: freeCancelUntil(act.cancellationPolicy, req.date, s),
    };
  }

  if (req.kind === 'combo') {
    const combo = await db.combos.get(req.comboId);
    if (!combo) throw new BusinessError('Không tìm thấy combo.', 'NOT_FOUND');
    const breakdown = quoteCombo({ combo, date: req.date, guests: req, upgradeIds: req.upgradeIds, settings: s });
    const end = addDays(req.date, Math.max(0, combo.days - 1));
    const upgrades = combo.upgrades.filter((u) => req.upgradeIds.includes(u.id));
    const g = classifyGuests(req);
    return {
      kind: 'combo',
      partnerId: combo.partnerId,
      serviceId: combo.id,
      snapshot: { name: combo.name, slug: combo.slug, vertical: 'combo', address: combo.address, image: combo.images[0]?.src ?? '', option: `${combo.days} ngày ${combo.nights} đêm`, cancellationPolicy: combo.cancellationPolicy },
      title: combo.name,
      details: [`${formatDate(req.date)} → ${formatDate(end)} · ${combo.days}N${combo.nights}Đ`, guestSummary(req), ...(upgrades.length ? [`Nâng cấp: ${upgrades.map((u) => u.label).join(', ')}`] : [])],
      startDate: req.date,
      endDate: end,
      time: null,
      adults: req.adults,
      children: req.childAges.length,
      childAges: req.childAges,
      seniors: 0,
      breakdown,
      items: [
        { type: 'combo', refId: combo.id, name: combo.name, quantity: g.adults + g.kids, unitPrice: combo.pricePerAdult, nights: combo.nights, amount: breakdown.subtotal, date: req.date, seats: guestCount(req) },
        ...upgrades.map((u) => ({ type: 'upgrade' as const, refId: u.id, name: u.label, quantity: g.adults + g.kids, unitPrice: u.pricePerPerson, nights: 0, amount: u.pricePerPerson * (g.adults + g.kids) })),
      ],
      depositRate: combo.depositRate ?? s.defaultDepositRate,
      depositAllowed: true,
      payLaterAllowed: false,
      instantConfirm: false,
      freeCancelUntil: freeCancelUntil(combo.cancellationPolicy, req.date, s),
    };
  }

  const [vehicle, route] = await Promise.all([db.vehicles.get(req.vehicleId), db.transferRoutes.get(req.routeId)]);
  if (!vehicle || !route) throw new BusinessError('Không tìm thấy xe hoặc tuyến đường.', 'NOT_FOUND');
  const legs = req.tripType === 'round_trip' ? 2 : 1;
  const breakdown = quoteTransfer({ vehicleName: vehicle.name, pricePerLeg: route.prices[vehicle.id] ?? 0, legs, settings: s });
  const from = placeName(req.reverse ? route.to : route.from);
  const to = placeName(req.reverse ? route.from : route.to);
  const items: DraftItem[] = [{ type: 'vehicle', refId: vehicle.id, name: `${vehicle.name}: ${from} → ${to}`, quantity: 1, unitPrice: route.prices[vehicle.id], nights: 0, amount: route.prices[vehicle.id], date: req.date, time: req.time }];
  if (legs === 2) items.push({ type: 'vehicle', refId: vehicle.id, name: `${vehicle.name}: ${to} → ${from}`, quantity: 1, unitPrice: route.prices[vehicle.id], nights: 0, amount: route.prices[vehicle.id], date: req.returnDate ?? req.date, time: req.returnTime ?? null });
  return {
    kind: 'transfer',
    partnerId: vehicle.partnerId,
    serviceId: vehicle.id,
    snapshot: { name: vehicle.name, slug: vehicle.slug, vertical: 'transfer', address: `${from} → ${to}`, image: vehicle.images[0]?.src ?? '', option: req.tripType === 'round_trip' ? 'Khứ hồi' : 'Một chiều', cancellationPolicy: vehicle.cancellationPolicy },
    title: `${vehicle.name} · ${from} → ${to}`,
    details: [
      `Đón ${formatDate(req.date)} lúc ${req.time}`,
      ...(legs === 2 ? [`Chiều về ${formatDate(req.returnDate ?? '')} lúc ${req.returnTime}`] : []),
      `${req.passengers} khách · ${req.luggage} hành lý`,
    ],
    startDate: req.date,
    endDate: legs === 2 ? (req.returnDate ?? req.date) : req.date,
    time: req.time,
    adults: req.passengers,
    children: 0,
    childAges: [],
    seniors: 0,
    breakdown,
    items,
    depositRate: 1,
    depositAllowed: false,
    payLaterAllowed: true,
    instantConfirm: false,
    freeCancelUntil: freeCancelUntil(vehicle.cancellationPolicy, req.date, s),
  };
}

/* ====================================================================
 * MÃ ƯU ĐÃI
 * ==================================================================== */

export async function checkCoupon(code: string, quote: Quote, today = todayISO()): Promise<{ coupon: Coupon; discount: number }> {
  const coupon = await db.coupons.where('code').equals(code.trim().toUpperCase()).first();
  const base = quote.breakdown.subtotal + quote.breakdown.addonSubtotal + quote.breakdown.surcharge;
  const r = evaluateCoupon({ coupon, kind: quote.kind, partnerId: quote.partnerId, subtotal: base, today });
  if (!r.ok) throw new BusinessError(r.reason, 'COUPON_INVALID');
  return { coupon: coupon!, discount: r.discount };
}

/* ====================================================================
 * TẠO ĐƠN (transaction + idempotency + kiểm tra lại giá & tồn)
 * ==================================================================== */

export interface CreateResult {
  booking: Booking;
  duplicated: boolean;
}

export function issueVoucherPatch(b: Pick<Booking, 'status' | 'paymentStatus' | 'paymentMethod' | 'voucherIssuedAt'>): Partial<Booking> {
  if (b.voucherIssuedAt) return {};
  const paidEnough = b.paymentStatus === 'Paid' || b.paymentStatus === 'PartiallyPaid' || b.paymentMethod === 'pay_later';
  return b.status === 'Confirmed' && paidEnough ? { voucherIssuedAt: nowISO() } : {};
}

async function upsertCustomer(guest: CheckoutInput['guest'], userId: string | null): Promise<Customer> {
  const email = guest.email.trim().toLowerCase();
  const existing = userId ? await db.customers.where('userId').equals(userId).first() : await db.customers.where('email').equals(email).first();
  const now = nowISO();
  if (existing) {
    await db.customers.update(existing.id, { fullName: existing.fullName || guest.fullName, phone: existing.phone || guest.phone, updatedAt: now });
    return existing;
  }
  const c: Customer = { id: uid('c'), userId, fullName: guest.fullName.trim(), email, phone: guest.phone.trim(), city: '', status: 'active', createdAt: now, updatedAt: now };
  await db.customers.add(c);
  return c;
}

export async function createBooking(input: CheckoutInput, actor: Actor): Promise<CreateResult> {
  const g = input.guest;
  if (!g.fullName.trim() || !g.phone.trim() || !g.email.trim()) throw new BusinessError('Vui lòng nhập đầy đủ thông tin liên hệ.', 'GUEST_REQUIRED');
  if (input.bookingForOther && !input.traveler?.fullName.trim()) throw new BusinessError('Vui lòng nhập họ tên người sử dụng dịch vụ.', 'TRAVELER_REQUIRED');

  const existing = await db.bookings.where('idempotencyKey').equals(input.idempotencyKey).first();
  if (existing) return { booking: existing, duplicated: true };

  const settings = await getSettings();
  const today = todayISO();

  return db.transaction('rw', db.tables, async () => {
    const again = await db.bookings.where('idempotencyKey').equals(input.idempotencyKey).first();
    if (again) return { booking: again, duplicated: true };

    await validateRequest(input.request, today);
    const quote = await quoteRequest(input.request, input.addons, settings);

    let breakdown = quote.breakdown;
    let coupon: Coupon | null = null;
    if (input.couponCode?.trim()) {
      const c = await checkCoupon(input.couponCode, quote, today);
      coupon = c.coupon;
      breakdown = withDiscount(breakdown, c.discount, `Mã ưu đãi ${c.coupon.code}`);
    }

    if (input.expectedTotal > 0 && Math.abs(breakdown.total - input.expectedTotal) >= 1)
      throw new BusinessError(`Giá đã thay đổi: tổng mới là ${formatVND(breakdown.total)} (trước đó ${formatVND(input.expectedTotal)}). Vui lòng kiểm tra lại trước khi xác nhận.`, 'PRICE_CHANGED');

    if (!settings.paymentMethods[input.paymentMethod]) throw new BusinessError('Phương thức thanh toán hiện không khả dụng.', 'PAYMENT_METHOD');
    if (input.paymentMethod === 'pay_later' && !quote.payLaterAllowed) throw new BusinessError('Dịch vụ này cần thanh toán trước.', 'PAYMENT_METHOD');
    const plan = input.paymentPlan === 'deposit' && quote.depositAllowed && input.paymentMethod !== 'pay_later' ? 'deposit' : 'full';
    const amountDueNow = input.paymentMethod === 'pay_later' ? 0 : plan === 'deposit' ? depositAmount(breakdown.total, quote.depositRate) : breakdown.total;

    const customer = await upsertCustomer(g, actor.id);
    let code = bookingCode();
    while (await db.bookings.where('code').equals(code).count()) code = bookingCode();
    const id = uid('bk');
    const now = nowISO();
    const req = input.request;
    const transfer =
      req.kind === 'transfer'
        ? await (async () => {
            const route = (await db.transferRoutes.get(req.routeId))!;
            return {
              tripType: req.tripType,
              routeId: req.routeId,
              from: placeName(req.reverse ? route.to : route.from),
              to: placeName(req.reverse ? route.from : route.to),
              pickupAddress: input.transfer?.pickupAddress?.trim() ?? '',
              dropoffAddress: input.transfer?.dropoffAddress?.trim() ?? '',
              returnDate: req.returnDate ?? null,
              returnTime: req.returnTime ?? null,
              flightNumber: input.transfer?.flightNumber?.trim() ?? '',
              luggage: req.luggage,
              driverNote: input.transfer?.driverNote?.trim() ?? '',
            };
          })()
        : null;
    if (transfer && (!transfer.pickupAddress || !transfer.dropoffAddress)) throw new BusinessError('Vui lòng nhập địa chỉ đón và trả khách.', 'ADDRESS_REQUIRED');

    const booking: Booking = {
      id,
      code,
      idempotencyKey: input.idempotencyKey,
      kind: quote.kind,
      customerId: customer.id,
      userId: actor.id,
      partnerId: quote.partnerId,
      serviceId: quote.serviceId,
      serviceSnapshot: quote.snapshot,
      startDate: quote.startDate,
      endDate: quote.endDate,
      time: quote.time,
      adults: quote.adults,
      children: quote.children,
      childAges: quote.childAges,
      seniors: quote.seniors,
      guest: { fullName: g.fullName.trim(), email: g.email.trim().toLowerCase(), phone: g.phone.trim(), nationality: g.nationality },
      bookingForOther: input.bookingForOther,
      traveler: input.bookingForOther ? input.traveler ?? null : null,
      arrivalTime: input.arrivalTime ?? null,
      specialRequest: input.specialRequest?.trim() ?? '',
      transfer,
      status: 'Pending',
      paymentStatus: 'Unpaid',
      paymentMethod: input.paymentMethod,
      paymentPlan: plan,
      amountDueNow,
      price: breakdown,
      paidAmount: 0,
      holdExpiresAt: input.paymentMethod === 'pay_later' ? null : new Date(Date.now() + settings.holdMinutes * 60_000).toISOString(),
      couponCode: coupon?.code ?? null,
      reviewed: false,
      voucherIssuedAt: null,
      isDemo: false,
      createdAt: now,
      updatedAt: now,
      createdBy: actor.id,
    };
    const items: BookingItem[] = quote.items.map((it) => ({ ...it, id: uid('bi'), bookingId: id, createdAt: now, updatedAt: now }));
    await db.bookings.add(booking);
    await db.bookingItems.bulkAdd(items);
    await db.bookingHistory.add({ id: uid('bh'), bookingId: id, fromStatus: null, toStatus: 'Pending', paymentStatus: 'Unpaid', actorId: actor.id, actorName: actor.id ? actor.name : g.fullName, note: 'Khách tạo đơn', createdAt: now, updatedAt: now });
    if (coupon) await db.coupons.update(coupon.id, { usedCount: coupon.usedCount + 1, updatedAt: now });
    await notify({ userId: null, audience: 'partner', partnerId: quote.partnerId, title: 'Đơn mới chờ xác nhận', message: `${code} · ${quote.title} · ${g.fullName} · ${formatVND(breakdown.total)}`, link: '/doi-tac/don-hang', type: 'booking' });
    await notify({ userId: null, audience: 'admin', title: 'Đơn mới', message: `${code} · ${quote.title} · ${formatVND(breakdown.total)}`, link: `/quan-tri/don-hang?ma=${code}`, type: 'booking' });
    if (actor.id) await notify({ userId: actor.id, audience: 'customer', title: 'Đã nhận đơn đặt dịch vụ', message: `${code} · ${quote.title}`, link: `/tai-khoan/don-hang/${id}`, type: 'booking' });
    await audit(actor, 'booking.create', 'Booking', id, undefined, { code, total: breakdown.total, plan, method: input.paymentMethod });

    // Thanh toán sau + dịch vụ xác nhận ngay: xác nhận luôn
    if (input.paymentMethod === 'pay_later' && quote.instantConfirm) await autoConfirm(booking);
    return { booking: (await db.bookings.get(id))!, duplicated: false };
  });
}

async function autoConfirm(b: Booking) {
  if (b.status !== 'Pending') return;
  const now = nowISO();
  const patch: Partial<Booking> = { status: 'Confirmed', updatedAt: now };
  Object.assign(patch, issueVoucherPatch({ ...b, ...patch }));
  await db.bookings.update(b.id, patch);
  await db.bookingHistory.add({ id: uid('bh'), bookingId: b.id, fromStatus: 'Pending', toStatus: 'Confirmed', actorId: SYSTEM_ACTOR.id, actorName: SYSTEM_ACTOR.name, note: 'Xác nhận tự động', createdAt: now, updatedAt: now });
}

/* ====================================================================
 * THANH TOÁN
 * ==================================================================== */

/** Số tiền cần thanh toán ở lần tiếp theo. */
export function nextPaymentAmount(b: Pick<Booking, 'price' | 'paidAmount' | 'amountDueNow' | 'paymentPlan'>): number {
  const remaining = Math.max(0, b.price.total - b.paidAmount);
  if (b.paidAmount === 0 && b.paymentPlan === 'deposit') return Math.min(remaining, b.amountDueNow);
  return remaining;
}

async function applySuccessfulPayment(b: Booking, amount: number, actor: Actor, note: string) {
  const paidAmount = b.paidAmount + amount;
  const paymentStatus: PaymentStatus = paidAmount >= b.price.total ? 'Paid' : 'PartiallyPaid';
  const now = nowISO();
  const patch: Partial<Booking> = { paidAmount, paymentStatus, holdExpiresAt: null, updatedAt: now };
  Object.assign(patch, issueVoucherPatch({ ...b, ...patch }));
  await db.bookings.update(b.id, patch);
  await db.bookingHistory.add({ id: uid('bh'), bookingId: b.id, fromStatus: b.status, toStatus: b.status, paymentStatus, actorId: actor.id, actorName: actor.name, note, createdAt: now, updatedAt: now });
  const updated = { ...b, ...patch };
  if (b.kind === 'activity') {
    const act = await db.activities.get(b.serviceId);
    if (act?.instantConfirm) await autoConfirm(updated);
  }
  if (b.userId) await notify({ userId: b.userId, audience: 'customer', title: 'Đã nhận thanh toán', message: `${b.code} · ${formatVND(amount)}`, link: `/tai-khoan/don-hang/${b.id}`, type: 'payment' });
  await notify({ userId: null, audience: 'partner', partnerId: b.partnerId, title: `Đơn ${b.code} đã thanh toán`, message: `${formatVND(amount)} · ${paymentStatus === 'Paid' ? 'đủ' : 'đặt cọc'}`, link: '/doi-tac/don-hang', type: 'payment' });
}

/** Khách báo đã chuyển khoản: tạo giao dịch chờ kế toán đối soát, gia hạn giữ chỗ 24 giờ. */
export async function claimBankTransfer(bookingId: string, actor: Actor): Promise<Payment> {
  return db.transaction('rw', db.tables, async () => {
    const b = await db.bookings.get(bookingId);
    if (!b) throw new BusinessError('Không tìm thấy đơn.', 'NOT_FOUND');
    if (!['Pending', 'Confirmed'].includes(b.status)) throw new BusinessError('Đơn không còn hiệu lực để thanh toán.', 'INVALID');
    const waiting = (await db.payments.where('bookingId').equals(b.id).toArray()).find((p) => p.status === 'awaiting_verification');
    if (waiting) return waiting;
    if (!isHoldValid(b)) throw new BusinessError('Đơn đã hết thời gian giữ chỗ.', 'EXPIRED');
    const amount = nextPaymentAmount(b);
    if (amount <= 0) throw new BusinessError('Đơn đã được thanh toán đủ.', 'PAID');
    const now = nowISO();
    const p: Payment = { id: uid('pay'), bookingId: b.id, method: 'bank_transfer', amount, status: 'awaiting_verification', reference: b.code, isSimulated: false, note: 'Khách báo đã chuyển khoản', createdAt: now, updatedAt: now };
    await db.payments.add(p);
    await db.bookings.update(b.id, { paymentMethod: 'bank_transfer', holdExpiresAt: b.holdExpiresAt ? new Date(Date.now() + 24 * 3600_000).toISOString() : null, updatedAt: now });
    await notify({ userId: null, audience: 'admin', title: 'Chuyển khoản chờ đối soát', message: `${b.code} · ${formatVND(amount)} · ${b.guest.fullName}`, link: '/quan-tri/thanh-toan', type: 'payment' });
    await audit(actor, 'payment.claim_transfer', 'Booking', b.id, undefined, { amount });
    return p;
  });
}

/** Kế toán xác nhận đã nhận tiền / từ chối giao dịch chuyển khoản. */
export async function verifyPayment(paymentId: string, approve: boolean, actor: Actor, note?: string): Promise<void> {
  requirePermission(actor, 'payment:verify');
  await db.transaction('rw', db.tables, async () => {
    const p = await db.payments.get(paymentId);
    if (!p || (p.status !== 'awaiting_verification' && p.status !== 'pending')) throw new BusinessError('Giao dịch không ở trạng thái chờ xác nhận.', 'INVALID');
    const b = await db.bookings.get(p.bookingId);
    if (!b) throw new BusinessError('Không tìm thấy đơn.', 'NOT_FOUND');
    const now = nowISO();
    if (approve) {
      const due = b.price.total - b.paidAmount;
      const amount = Math.min(p.amount, due);
      if (amount <= 0) throw new BusinessError('Đơn đã được thanh toán đủ.', 'PAID');
      await db.payments.update(p.id, { status: 'success', amount, verifiedBy: actor.id, verifiedAt: now, note: note || p.note, updatedAt: now });
      await applySuccessfulPayment(b, amount, actor, `Xác nhận nhận tiền ${formatVND(amount)}`);
    } else {
      await db.payments.update(p.id, { status: 'rejected', verifiedBy: actor.id, verifiedAt: now, note: note || 'Không tìm thấy giao dịch', updatedAt: now });
      if (b.status === 'Pending' && b.paidAmount === 0) await db.bookings.update(b.id, { holdExpiresAt: new Date(Date.now() + 2 * 3600_000).toISOString(), updatedAt: now });
      if (b.userId) await notify({ userId: b.userId, audience: 'customer', title: 'Chưa xác nhận được chuyển khoản', message: `${b.code}: ${note || 'Vui lòng liên hệ hỗ trợ kèm ảnh giao dịch.'}`, link: `/tai-khoan/don-hang/${b.id}`, type: 'payment' });
    }
    await audit(actor, approve ? 'payment.verify' : 'payment.reject', 'Payment', p.id, { status: p.status }, { approve }, note);
  });
}

export interface OnlineOutcome {
  status: 'success' | 'failed' | 'pending' | 'expired';
  amount: number;
  message: string;
}

/**
 * Cổng thanh toán trực tuyến MÔ PHỎNG (không phát sinh giao dịch thật).
 * Giai đoạn backend: thay bằng redirect sang cổng thật + webhook xác nhận.
 */
export async function payOnline(bookingId: string, scenario: OnlineScenario, actor: Actor): Promise<OnlineOutcome> {
  return db.transaction('rw', db.tables, async () => {
    const b = await db.bookings.get(bookingId);
    if (!b) throw new BusinessError('Không tìm thấy đơn.', 'NOT_FOUND');
    if (!['Pending', 'Confirmed'].includes(b.status)) throw new BusinessError('Đơn không còn hiệu lực để thanh toán.', 'INVALID');
    if (!isHoldValid(b)) throw new BusinessError('Đơn đã hết thời gian giữ chỗ.', 'EXPIRED');
    const amount = nextPaymentAmount(b);
    if (amount <= 0) return { status: 'success', amount: 0, message: 'Đơn đã được thanh toán đủ.' };
    const now = nowISO();
    const ref = `SIM-${Date.now().toString(36).toUpperCase()}`;
    await db.payments.add({ id: uid('pay'), bookingId: b.id, method: 'online', amount, status: scenario, reference: ref, isSimulated: true, note: 'Cổng thanh toán mô phỏng', createdAt: now, updatedAt: now });
    if (scenario === 'success') {
      await db.bookings.update(b.id, { paymentMethod: 'online' });
      await applySuccessfulPayment({ ...b, paymentMethod: 'online' }, amount, actor, `Thanh toán trực tuyến ${formatVND(amount)} (mô phỏng)`);
      return { status: 'success', amount, message: 'Thanh toán thành công.' };
    }
    if (scenario === 'expired') {
      if (b.status === 'Pending' && b.paidAmount === 0) await expireBooking(b, 'Hết hạn phiên thanh toán');
      return { status: 'expired', amount: 0, message: 'Phiên thanh toán đã hết hạn.' };
    }
    await audit(actor, `payment.${scenario}`, 'Booking', b.id, undefined, { amount });
    return { status: scenario, amount: 0, message: scenario === 'failed' ? 'Giao dịch không thành công.' : 'Giao dịch đang chờ ngân hàng xử lý.' };
  });
}

/* ====================================================================
 * HẠN GIỮ CHỖ
 * ==================================================================== */

export function isHoldValid(b: Pick<Booking, 'status' | 'paidAmount' | 'holdExpiresAt'>, now = Date.now()): boolean {
  if (b.status !== 'Pending' || b.paidAmount > 0 || !b.holdExpiresAt) return true;
  return Date.parse(b.holdExpiresAt) > now;
}

async function expireBooking(b: Booking, reason: string) {
  const now = nowISO();
  await db.bookings.update(b.id, { status: 'Cancelled', cancelReason: reason, updatedAt: now });
  await db.bookingHistory.add({ id: uid('bh'), bookingId: b.id, fromStatus: b.status, toStatus: 'Cancelled', actorId: SYSTEM_ACTOR.id, actorName: SYSTEM_ACTOR.name, note: reason, createdAt: now, updatedAt: now });
  if (b.userId) await notify({ userId: b.userId, audience: 'customer', title: `Đơn ${b.code} đã tự huỷ`, message: reason, link: `/tai-khoan/don-hang/${b.id}`, type: 'booking' });
}

/** Huỷ các đơn chưa thanh toán đã quá hạn giữ chỗ (trừ đơn đang chờ đối soát chuyển khoản). Trả về số đơn đã huỷ. */
export async function expireStaleHolds(now = Date.now()): Promise<number> {
  const pending = await db.bookings.where('status').equals('Pending').toArray();
  const stale = pending.filter((b) => b.paidAmount === 0 && b.holdExpiresAt && Date.parse(b.holdExpiresAt) < now);
  let n = 0;
  for (const b of stale) {
    const waiting = (await db.payments.where('bookingId').equals(b.id).toArray()).some((p) => p.status === 'awaiting_verification');
    if (waiting) continue;
    await db.transaction('rw', db.tables, () => expireBooking(b, 'Hết thời gian giữ chỗ'));
    n++;
  }
  return n;
}
