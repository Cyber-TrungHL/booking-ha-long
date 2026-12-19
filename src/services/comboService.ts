import type { Combo, TicketPackage, TransferRoute, Unit, Vehicle } from '@/types/models';

export interface ComboLookups {
  units: Pick<Unit, 'id' | 'name' | 'basePrice' | 'stdAdults' | 'ratePlans'>[];
  packages: Pick<TicketPackage, 'id' | 'name' | 'priceAdult'>[];
  vehicles: Pick<Vehicle, 'id' | 'name' | 'seats'>[];
  routes: Pick<TransferRoute, 'id' | 'prices'>[];
}

export interface RetailLine {
  label: string;
  detail: string;
  amount: number;
}

export interface ComboRetail {
  /** Số người lớn dùng để so sánh (2, hoặc tiêu chuẩn của căn villa) */
  party: number;
  lines: RetailLine[];
  retail: number;
  comboTotal: number;
  saving: number;
  percent: number;
  /** false khi thiếu giá của một thành phần – không hiển thị mức tiết kiệm */
  complete: boolean;
}

/**
 * So sánh giá combo với tổng giá đặt lẻ từng dịch vụ (giá ngày thường, cùng nhóm khách).
 * Phòng / cabin dùng gói giá có bữa sáng nếu thành phần ghi kèm bữa sáng, ngược lại gói rẻ nhất.
 */
export function comboRetail(combo: Pick<Combo, 'components' | 'pricePerAdult'>, look: ComboLookups): ComboRetail {
  const stayUnits = combo.components.filter((c) => c.kind === 'stay' || (c.kind === 'cruise' && c.nights)).map((c) => look.units.find((u) => u.id === c.refId));
  const party = Math.max(2, ...stayUnits.map((u) => u?.stdAdults ?? 2));
  let complete = true;
  const lines: RetailLine[] = combo.components.map((c) => {
    const unit = look.units.find((u) => u.id === c.refId);
    if (unit && (c.kind === 'stay' || c.kind === 'cruise')) {
      const nights = c.nights ?? 1;
      const wantsBreakfast = /bữa sáng/i.test(c.detail);
      const plans = [...unit.ratePlans].sort((a, b) => a.priceDelta - b.priceDelta);
      const plan = (wantsBreakfast ? plans.find((p) => p.breakfast) : null) ?? plans[0];
      const qty = Math.ceil(party / Math.max(1, unit.stdAdults));
      return { label: c.label, detail: `${qty} × ${unit.name}${plan ? ` (${plan.name.toLowerCase()})` : ''} × ${nights} đêm`, amount: Math.max(0, unit.basePrice + (plan?.priceDelta ?? 0)) * nights * qty };
    }
    const pkg = look.packages.find((p) => p.id === c.refId);
    if (pkg) return { label: c.label, detail: `${party} vé người lớn · ${pkg.name}`, amount: pkg.priceAdult * party };
    const vehicle = look.vehicles.find((v) => v.id === c.refId);
    const route = look.routes.find((r) => r.id === c.routeId);
    const price = vehicle && route ? route.prices[vehicle.id] : undefined;
    if (vehicle && price) {
      const legs = c.legs ?? 1;
      const cars = Math.ceil(party / Math.max(1, vehicle.seats));
      return { label: c.label, detail: `${cars} xe ${vehicle.name} × ${legs} chặng`, amount: price * legs * cars };
    }
    complete = false;
    return { label: c.label, detail: c.detail, amount: 0 };
  });
  const retail = lines.reduce((s, l) => s + l.amount, 0);
  const comboTotal = combo.pricePerAdult * party;
  const saving = complete ? Math.max(0, retail - comboTotal) : 0;
  return { party, lines, retail, comboTotal, saving, percent: retail > 0 ? Math.round((saving / retail) * 100) : 0, complete };
}
