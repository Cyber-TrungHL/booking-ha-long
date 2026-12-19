import type {
  AddonService,
  CancellationPolicy,
  Combo,
  Coupon,
  InventoryOverride,
  ISODate,
  PriceBreakdown,
  PriceLine,
  RatePlan,
  SeasonRate,
  ServiceKind,
  SystemSetting,
  TicketPackage,
  Unit,
} from '@/types/models';
import { diffDays, eachNight, inMonthDayRange, isWeekendNight } from '@/utils/date';
import { formatVND } from '@/utils/format';

/**
 * PRICING ENGINE – hàm thuần, không phụ thuộc DB/UI.
 * Kế thừa từ Booking Biển Quỳnh (ưu tiên giá theo đêm, phí dịch vụ, VAT, voucher, hoàn huỷ),
 * mở rộng cho gói giá, phụ thu theo tiêu chuẩn, gói vé, combo và xe.
 */

/** Trẻ dưới tuổi này miễn phí; từ CHILD_MAX_AGE + 1 tính như người lớn. */
export const FREE_CHILD_AGE = 5;
export const CHILD_MAX_AGE = 11;

export interface GuestMix {
  adults: number;
  /** Tuổi từng trẻ em */
  childAges: number[];
  seniors?: number;
}

/** Phân loại khách: em bé miễn phí, trẻ em tính giá trẻ em, thiếu niên tính như người lớn. */
export function classifyGuests(g: GuestMix) {
  const infants = g.childAges.filter((a) => a < FREE_CHILD_AGE).length;
  const kids = g.childAges.filter((a) => a >= FREE_CHILD_AGE && a <= CHILD_MAX_AGE).length;
  const teens = g.childAges.filter((a) => a > CHILD_MAX_AGE).length;
  return { adults: g.adults + teens, kids, infants, seniors: g.seniors ?? 0 };
}

export interface NightPrice {
  date: ISODate;
  price: number;
  label: string;
}

export interface RateContext {
  rates: SeasonRate[];
  overrides: InventoryOverride[];
  settings: Pick<SystemSetting, 'holidays' | 'peakSeasons'>;
}

export function isHolidayOrPeak(date: ISODate, settings: Pick<SystemSetting, 'holidays' | 'peakSeasons'>): boolean {
  return settings.holidays.includes(date) || settings.peakSeasons.some((p) => inMonthDayRange(date, p.start, p.end));
}

/** Ưu tiên: giá ghi đè theo ngày > ngày lễ > cao điểm > cuối tuần > giá thường. */
export function nightlyPrice(unit: Unit, date: ISODate, ctx: RateContext): NightPrice {
  const ov = ctx.overrides.find((o) => o.targetId === unit.id && o.date === date && !o.slot);
  if (ov?.priceOverride && ov.priceOverride > 0) return { date, price: ov.priceOverride, label: 'Giá điều chỉnh' };
  const applicable = ctx.rates.filter(
    (r) => r.active && (r.unitId === null || r.unitId === unit.id) && r.parentId === unit.parentId && date >= r.startDate && date <= r.endDate,
  );
  if (ctx.settings.holidays.includes(date) || applicable.some((r) => r.kind === 'holiday')) return { date, price: unit.holidayPrice, label: 'Ngày lễ' };
  if (applicable.some((r) => r.kind === 'peak') || ctx.settings.peakSeasons.some((p) => inMonthDayRange(date, p.start, p.end)))
    return { date, price: unit.peakPrice, label: 'Cao điểm' };
  if (isWeekendNight(date)) return { date, price: unit.weekendPrice, label: 'Cuối tuần' };
  return { date, price: unit.basePrice, label: 'Ngày thường' };
}

export function unitNightly(unit: Unit, checkIn: ISODate, checkOut: ISODate, ctx: RateContext, plan?: RatePlan | null): NightPrice[] {
  return eachNight(checkIn, checkOut).map((d) => {
    const n = nightlyPrice(unit, d, ctx);
    return { ...n, price: Math.max(0, n.price + (plan?.priceDelta ?? 0)) };
  });
}

export interface AddonSelection {
  addon: AddonService;
  quantity: number;
}

export function addonAmount(sel: AddonSelection, nights: number, guests: number): number {
  const { addon, quantity } = sel;
  if (addon.unit === 'per_night') return addon.price * quantity * Math.max(1, nights);
  if (addon.unit === 'per_person') return addon.price * quantity * Math.max(1, guests);
  return addon.price * quantity;
}

export type FeeSettings = Pick<SystemSetting, 'serviceFeeRate' | 'taxRate'>;

export interface BreakdownInput {
  subtotal: number;
  subtotalLabel: string;
  addons?: { label: string; amount: number }[];
  surcharges?: { label: string; amount: number }[];
  discount?: number;
  discountLabel?: string;
  nightly?: NightPrice[];
  settings: FeeSettings;
}

/** Ghép thành PriceBreakdown. Giảm giá không vượt giá trị trước phí. */
export function buildBreakdown(input: BreakdownInput): PriceBreakdown {
  const subtotal = Math.round(input.subtotal);
  const addonSubtotal = Math.round((input.addons ?? []).reduce((s, a) => s + a.amount, 0));
  const surcharge = Math.round((input.surcharges ?? []).reduce((s, a) => s + a.amount, 0));
  const base = subtotal + addonSubtotal + surcharge;
  const discount = Math.min(Math.round(input.discount ?? 0), base);
  const serviceFee = Math.round((base - discount) * input.settings.serviceFeeRate);
  const tax = Math.round((base - discount + serviceFee) * input.settings.taxRate);
  const lines: PriceLine[] = [
    { label: input.subtotalLabel, amount: subtotal, kind: 'base' },
    ...(input.surcharges ?? []).filter((s) => s.amount > 0).map((s) => ({ label: s.label, amount: Math.round(s.amount), kind: 'surcharge' as const })),
    ...(input.addons ?? []).filter((a) => a.amount > 0).map((a) => ({ label: a.label, amount: Math.round(a.amount), kind: 'addon' as const })),
  ];
  if (discount > 0) lines.push({ label: input.discountLabel ?? 'Giảm giá', amount: -discount, kind: 'discount' });
  if (serviceFee > 0) lines.push({ label: `Phí dịch vụ (${Math.round(input.settings.serviceFeeRate * 100)}%)`, amount: serviceFee, kind: 'fee' });
  if (tax > 0) lines.push({ label: `Thuế VAT (${Math.round(input.settings.taxRate * 100)}%)`, amount: tax, kind: 'tax' });
  return {
    subtotal,
    addonSubtotal,
    surcharge,
    serviceFee,
    tax,
    discount,
    total: base - discount + serviceFee + tax,
    serviceFeeRate: input.settings.serviceFeeRate,
    taxRate: input.settings.taxRate,
    nightly: input.nightly,
    lines,
  };
}

/** Cộng lại giảm giá vào breakdown có sẵn (giữ nguyên các dòng khác). */
export function withDiscount(b: PriceBreakdown, discount: number, label: string): PriceBreakdown {
  const lines = b.lines.filter((l) => l.kind === 'base' || l.kind === 'surcharge' || l.kind === 'addon');
  const base = lines.find((l) => l.kind === 'base');
  return buildBreakdown({
    subtotal: b.subtotal,
    subtotalLabel: base?.label ?? 'Giá dịch vụ',
    surcharges: lines.filter((l) => l.kind === 'surcharge').map((l) => ({ label: l.label, amount: l.amount })),
    addons: lines.filter((l) => l.kind === 'addon').map((l) => ({ label: l.label, amount: l.amount })),
    discount,
    discountLabel: label,
    nightly: b.nightly,
    settings: { serviceFeeRate: b.serviceFeeRate, taxRate: b.taxRate },
  });
}

/* =========================== STAY / CABIN =========================== */

export interface UnitQuoteInput {
  unit: Unit;
  plan?: RatePlan | null;
  checkIn: ISODate;
  checkOut: ISODate;
  quantity: number;
  guests: GuestMix;
  addons?: AddonSelection[];
  discount?: number;
  ctx: RateContext;
  settings: FeeSettings;
  /** Nhãn đơn vị: "phòng", "căn", "cabin" */
  unitWord: string;
}

export function surchargeFor(unit: Unit, quantity: number, guests: GuestMix, nights: number) {
  const g = classifyGuests(guests);
  const extraAdults = Math.max(0, g.adults - unit.stdAdults * quantity);
  const out: { label: string; amount: number }[] = [];
  if (extraAdults > 0 && unit.extraAdultFee > 0)
    out.push({ label: `Phụ thu ${extraAdults} người lớn vượt tiêu chuẩn × ${nights} đêm`, amount: extraAdults * unit.extraAdultFee * nights });
  if (g.kids > 0 && unit.extraChildFee > 0) out.push({ label: `Phụ thu ${g.kids} trẻ em (${FREE_CHILD_AGE}–${CHILD_MAX_AGE} tuổi) × ${nights} đêm`, amount: g.kids * unit.extraChildFee * nights });
  return out;
}

export function quoteUnit(input: UnitQuoteInput): PriceBreakdown {
  const nights = diffDays(input.checkIn, input.checkOut);
  const nightly = unitNightly(input.unit, input.checkIn, input.checkOut, input.ctx, input.plan);
  const subtotal = nightly.reduce((s, n) => s + n.price, 0) * input.quantity;
  const totalGuests = input.guests.adults + input.guests.childAges.length;
  return buildBreakdown({
    subtotal,
    subtotalLabel: `${input.unit.name} × ${input.quantity} ${input.unitWord} × ${nights} đêm`,
    surcharges: surchargeFor(input.unit, input.quantity, input.guests, nights),
    addons: (input.addons ?? []).map((a) => ({ label: a.quantity > 1 ? `${a.addon.name} × ${a.quantity}` : a.addon.name, amount: addonAmount(a, nights, totalGuests) })),
    discount: input.discount,
    nightly,
    settings: input.settings,
  });
}

/** Giá "từ" một đêm của Unit (để hiển thị trên card): giá thường + gói rẻ nhất. */
export function unitFromPrice(unit: Unit): number {
  const minDelta = unit.ratePlans.length ? Math.min(...unit.ratePlans.map((p) => p.priceDelta)) : 0;
  return Math.max(0, Math.min(unit.basePrice, unit.weekendPrice) + minDelta);
}

/* =========================== GÓI VÉ =========================== */

export interface PackageQuoteInput {
  pkg: TicketPackage;
  guests: GuestMix;
  addons?: AddonSelection[];
  discount?: number;
  settings: FeeSettings;
}

export function packageSubtotal(pkg: TicketPackage, guests: GuestMix) {
  const g = classifyGuests(guests);
  const seniors = pkg.priceSenior !== null ? g.seniors : 0;
  // khi gói không có giá người cao tuổi thì họ tính như người lớn
  const adults = g.adults + (pkg.priceSenior === null ? g.seniors : 0);
  return {
    amount: adults * pkg.priceAdult + g.kids * pkg.priceChild + seniors * (pkg.priceSenior ?? 0),
    parts: [
      adults ? `${adults} người lớn × ${formatVND(pkg.priceAdult)}` : '',
      g.kids ? `${g.kids} trẻ em × ${formatVND(pkg.priceChild)}` : '',
      seniors ? `${seniors} người cao tuổi × ${formatVND(pkg.priceSenior ?? 0)}` : '',
      g.infants ? `${g.infants} em bé miễn phí` : '',
    ].filter(Boolean),
  };
}

export function quotePackage(input: PackageQuoteInput): PriceBreakdown {
  const { amount } = packageSubtotal(input.pkg, input.guests);
  const totalGuests = input.guests.adults + input.guests.childAges.length + (input.guests.seniors ?? 0);
  return buildBreakdown({
    subtotal: amount,
    subtotalLabel: `Vé ${input.pkg.name}`,
    addons: (input.addons ?? []).map((a) => ({ label: a.addon.name, amount: addonAmount(a, 0, totalGuests) })),
    discount: input.discount,
    settings: input.settings,
  });
}

/* =========================== COMBO =========================== */

export interface ComboQuoteInput {
  combo: Combo;
  date: ISODate;
  guests: GuestMix;
  upgradeIds: string[];
  discount?: number;
  settings: FeeSettings & Pick<SystemSetting, 'holidays' | 'peakSeasons'>;
}

export function comboSurchargeApplies(date: ISODate, settings: Pick<SystemSetting, 'holidays' | 'peakSeasons'>): boolean {
  return isWeekendNight(date) || settings.holidays.includes(date);
}

export function quoteCombo(input: ComboQuoteInput): PriceBreakdown {
  const g = classifyGuests(input.guests);
  const people = g.adults + g.kids;
  const subtotal = g.adults * input.combo.pricePerAdult + g.kids * input.combo.pricePerChild;
  const surcharges = comboSurchargeApplies(input.date, input.settings) && input.combo.weekendSurcharge > 0
    ? [{ label: `Phụ thu cuối tuần / ngày lễ × ${g.adults} người lớn`, amount: input.combo.weekendSurcharge * g.adults }]
    : [];
  const upgrades = input.combo.upgrades.filter((u) => input.upgradeIds.includes(u.id));
  return buildBreakdown({
    subtotal,
    subtotalLabel: `Combo ${g.adults} người lớn${g.kids ? ` · ${g.kids} trẻ em` : ''}`,
    surcharges,
    addons: upgrades.map((u) => ({ label: `Nâng cấp: ${u.label}`, amount: u.pricePerPerson * people })),
    discount: input.discount,
    settings: input.settings,
  });
}

/* =========================== XE ĐƯA ĐÓN =========================== */

export function quoteTransfer(input: { vehicleName: string; pricePerLeg: number; legs: number; discount?: number; settings: FeeSettings }): PriceBreakdown {
  return buildBreakdown({
    subtotal: input.pricePerLeg * input.legs,
    subtotalLabel: `${input.vehicleName} × ${input.legs} chiều`,
    discount: input.discount,
    settings: input.settings,
  });
}

/* =========================== ĐẶT CỌC =========================== */

export function depositAmount(total: number, rate: number): number {
  if (rate <= 0 || rate >= 1) return total;
  // làm tròn lên bội số 1.000đ cho dễ chuyển khoản
  return Math.min(total, Math.ceil((total * rate) / 1000) * 1000);
}

/* =========================== COUPON =========================== */

export interface CouponCheckInput {
  coupon: Coupon | undefined | null;
  kind: ServiceKind;
  partnerId: string;
  subtotal: number;
  today: ISODate;
}

export type CouponCheckResult = { ok: true; discount: number } | { ok: false; reason: string };

export function evaluateCoupon({ coupon, kind, partnerId, subtotal, today }: CouponCheckInput): CouponCheckResult {
  if (!coupon) return { ok: false, reason: 'Mã ưu đãi không tồn tại.' };
  if (!coupon.active) return { ok: false, reason: 'Mã ưu đãi đã ngừng áp dụng.' };
  if (today < coupon.startDate) return { ok: false, reason: 'Mã ưu đãi chưa đến thời gian áp dụng.' };
  if (today > coupon.endDate) return { ok: false, reason: 'Mã ưu đãi đã hết hạn.' };
  if (coupon.usedCount >= coupon.usageLimit) return { ok: false, reason: 'Mã ưu đãi đã hết lượt sử dụng.' };
  if (!coupon.appliesTo.includes(kind)) return { ok: false, reason: 'Mã không áp dụng cho loại dịch vụ này.' };
  if (coupon.partnerId && coupon.partnerId !== partnerId) return { ok: false, reason: 'Mã chỉ áp dụng cho dịch vụ của nhà cung cấp phát hành.' };
  if (subtotal < coupon.minOrder) return { ok: false, reason: `Đơn tối thiểu ${formatVND(coupon.minOrder)} để dùng mã.` };
  let discount = coupon.discountType === 'percent' ? Math.round((subtotal * coupon.value) / 100) : coupon.value;
  if (coupon.maxDiscount) discount = Math.min(discount, coupon.maxDiscount);
  discount = Math.min(discount, subtotal);
  return { ok: true, discount };
}

/* =========================== HUỶ =========================== */

export interface RefundQuote {
  refundPercent: number;
  refundAmount: number;
  freeCancellation: boolean;
  message: string;
}

export function quoteRefund(
  policy: CancellationPolicy,
  paidAmount: number,
  startDate: ISODate,
  today: ISODate,
  settings: Pick<SystemSetting, 'cancellation'>,
): RefundQuote {
  const rule = settings.cancellation[policy];
  const daysBefore = diffDays(today, startDate);
  const free = policy !== 'non_refundable' && daysBefore >= rule.freeBeforeDays;
  const refundPercent = free ? 1 : rule.refundPercentAfter;
  const refundAmount = Math.round(paidAmount * refundPercent);
  const message = free
    ? `Huỷ miễn phí (trước ${rule.freeBeforeDays} ngày). Hoàn 100% số tiền đã thanh toán.`
    : refundPercent > 0
      ? `Huỷ muộn: hoàn ${Math.round(refundPercent * 100)}% số tiền đã thanh toán.`
      : 'Chính sách không hoàn tiền cho thời điểm huỷ này.';
  return { refundPercent, refundAmount, freeCancellation: free, message };
}

/** Mô tả ngắn chính sách huỷ cho card / trang chi tiết. */
export function cancellationSummary(policy: CancellationPolicy, settings: Pick<SystemSetting, 'cancellation'>): string {
  const r = settings.cancellation[policy];
  if (policy === 'non_refundable') return 'Không hoàn huỷ';
  return `Huỷ miễn phí trước ${r.freeBeforeDays} ngày`;
}

export function commissionFor(total: number, rate: number): number {
  return Math.round(total * rate);
}
