import { db } from '@/database/db';
import { useLive, useSettings } from '@/hooks/useData';
import { minUnitAvailable } from '@/services/inventoryService';
import { quoteUnit, type GuestMix, type RateContext } from '@/services/pricing';
import type { Unit } from '@/types/models';
import { diffDays } from '@/utils/date';

export interface StayQuote {
  /** Số đơn vị (phòng / căn / cabin) còn trống phù hợp số khách */
  availableUnits: number;
  /** Tổng tiền rẻ nhất cho cả kỳ lưu trú (đã gồm phụ thu, phí, thuế) */
  total: number | null;
  nights: number;
  unitName: string | null;
}

/** Tải bối cảnh giá (mùa, ghi đè theo ngày) cho các đơn vị trong khoảng ngày. */
export async function loadRateContext(units: Unit[], from: string, to: string, settings: RateContext['settings']): Promise<RateContext> {
  const parentIds = [...new Set(units.map((u) => u.parentId))];
  const [rates, overrides] = await Promise.all([
    db.seasonRates.where('parentId').anyOf(parentIds).toArray(),
    db.inventory
      .where('targetId')
      .anyOf(units.map((u) => u.id))
      .filter((o) => o.date >= from && o.date <= to)
      .toArray(),
  ]);
  return { rates, overrides, settings };
}

/** Chọn số đơn vị cần để chứa đủ khách. */
export function unitsNeeded(unit: Unit, guests: GuestMix, requested = 1) {
  const kids = guests.childAges.length;
  const byAdults = Math.ceil(guests.adults / Math.max(1, unit.maxAdults));
  const byKids = unit.maxChildren > 0 ? Math.ceil(kids / unit.maxChildren) : kids > 0 ? Infinity : 0;
  return Math.max(requested, byAdults, byKids, 1);
}

/**
 * Tính tình trạng phòng trống và tổng giá theo ngày khách chọn cho nhiều cơ sở / du thuyền cùng lúc.
 * Trả về Map parentId → StayQuote; undefined khi chưa chọn ngày.
 */
export function useStayQuotes(parentIds: string[], units: Unit[], checkIn: string, checkOut: string, guests: GuestMix, rooms = 1, unitWord = 'phòng') {
  const settings = useSettings();
  const key = parentIds.join(',');
  return useLive(async () => {
    if (!checkIn || !checkOut || checkOut <= checkIn) return undefined;
    const mine = units.filter((u) => parentIds.includes(u.parentId));
    const ctx = await loadRateContext(mine, checkIn, checkOut, settings);
    const out = new Map<string, StayQuote>();
    for (const id of parentIds) {
      let best: { total: number; name: string } | null = null;
      let availableUnits = 0;
      for (const u of mine.filter((x) => x.parentId === id)) {
        const qty = unitsNeeded(u, guests, rooms);
        if (!Number.isFinite(qty)) continue;
        const free = await minUnitAvailable(u.id, checkIn, checkOut);
        if (free < qty) continue;
        availableUnits += free;
        const plan = [...u.ratePlans].sort((a, b) => a.priceDelta - b.priceDelta)[0] ?? null;
        const total = quoteUnit({ unit: u, plan, checkIn, checkOut, quantity: qty, guests, ctx, settings, unitWord }).total;
        if (!best || total < best.total) best = { total, name: u.name };
      }
      out.set(id, { availableUnits, total: best?.total ?? null, nights: diffDays(checkIn, checkOut), unitName: best?.name ?? null });
    }
    return out;
  }, [key, units.length, checkIn, checkOut, guests.adults, guests.childAges.join(','), rooms, settings.serviceFeeRate, settings.taxRate]);
}
