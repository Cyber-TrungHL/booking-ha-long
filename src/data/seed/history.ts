import type {
  Booking,
  BookingItem,
  BookingStatusHistory,
  Commission,
  Customer,
  Partner,
  Payment,
  PaymentMethod,
  Review,
  ServiceKind,
  ServiceSnapshot,
  TicketPackage,
  TravelerType,
  Unit,
  Vertical,
} from '@/types/models';
import { DEFAULT_SETTINGS } from '@/data/defaults';
import { buildBreakdown, commissionFor } from '@/services/pricing';
import { addDays } from '@/utils/date';
import { createRng, type Rng } from '@/utils/id';
import { DEMO_CUSTOMER_ID } from './accounts';

/** Một sản phẩm có thể đặt trong dữ liệu lịch sử mẫu. */
export interface Bookable {
  kind: ServiceKind;
  serviceId: string;
  partnerId: string;
  name: string;
  slug: string;
  vertical: Vertical;
  address: string;
  image: string;
  cancellationPolicy: Booking['serviceSnapshot']['cancellationPolicy'];
  unit?: Unit;
  pkg?: TicketPackage;
  /** Số đêm cố định (du thuyền) */
  nights?: number;
}

const GUEST_NAMES = [
  'Nguyễn Minh Anh', 'Trần Quốc Bảo', 'Lê Thu Hà', 'Phạm Gia Huy', 'Hoàng Thảo Vy', 'Vũ Đức Long', 'Đặng Ngọc Mai', 'Bùi Thanh Tùng', 'Đỗ Khánh Linh', 'Ngô Hải Nam',
  'Dương Phương Thảo', 'Lý Hoàng Phúc', 'Trịnh Mai Chi', 'Phan Tuấn Kiệt', 'Võ Thuỳ Dung', 'Đinh Quang Hiếu', 'Mai Bảo Ngọc', 'Tạ Minh Quân', 'Hà Thu Trang', 'Cao Việt Hoàng',
];
const CITIES = ['Hà Nội', 'Hải Phòng', 'TP. Hồ Chí Minh', 'Bắc Ninh', 'Đà Nẵng', 'Hải Dương', 'Nam Định', 'Thái Nguyên'];

/** Nội dung đánh giá mẫu theo loại dịch vụ (đánh dấu isDemo, hiển thị nhãn "Đánh giá mẫu"). */
const REVIEW_TEXT: Record<ServiceKind, { rating: number; title: string; content: string }[]> = {
  stay: [
    { rating: 5, title: 'Phòng sạch, view đẹp hơn mong đợi', content: 'Phòng rộng, sạch, ban công nhìn ra vịnh rất thoáng. Nhân viên lễ tân nhiệt tình, cho nhận phòng sớm hơn 1 tiếng. Bữa sáng nhiều món, có cả món địa phương.' },
    { rating: 5, title: 'Gia đình rất hài lòng', content: 'Đi cùng hai bé, khách sạn chuẩn bị sẵn giường phụ và đồ dùng trẻ em. Bể bơi sạch, ra biển chỉ vài phút đi bộ. Sẽ quay lại.' },
    { rating: 4, title: 'Vị trí thuận tiện', content: 'Gần biển, gần chỗ ăn uống. Phòng ổn, cách âm chưa thật tốt vào cuối tuần nhưng nhìn chung đáng tiền.' },
    { rating: 4, title: 'Đáng với mức giá', content: 'Phòng gọn gàng, giường êm. Wi-Fi ổn định. Chỗ đỗ xe hơi chật vào cuối tuần.' },
    { rating: 3, title: 'Ổn nhưng bữa sáng chưa đa dạng', content: 'Phòng sạch, nhân viên thân thiện. Bữa sáng hơi ít lựa chọn so với kỳ vọng, nên cân nhắc gói chỉ phòng.' },
  ],
  cruise: [
    { rating: 5, title: 'Một đêm đáng nhớ trên vịnh', content: 'Cabin đẹp, ban công rộng. Tiệc hoàng hôn và bữa tối rất chu đáo. Sáng hôm sau chèo kayak qua hang Luồn khi vịnh còn vắng, cảnh tuyệt vời.' },
    { rating: 5, title: 'Dịch vụ chuyên nghiệp', content: 'Từ lúc làm thủ tục đến khi rời tàu đều rất chỉn chu. Hướng dẫn viên giới thiệu kỹ về hang Sửng Sốt. Đồ ăn ngon, nhiều hải sản.' },
    { rating: 4, title: 'Lịch trình hợp lý', content: 'Lịch trình không quá dày, có thời gian nghỉ trên boong. Điểm trừ nhỏ là khu Ti Tốp khá đông vào buổi chiều.' },
    { rating: 4, title: 'Phù hợp gia đình', content: 'Các con rất thích câu mực đêm và đi kayak. Cabin gia đình rộng rãi. Đồ uống trên tàu hơi đắt.' },
  ],
  activity: [
    { rating: 5, title: 'Hướng dẫn viên rất nhiệt tình', content: 'Nhóm nhỏ nên được hướng dẫn kỹ, chụp ảnh giúp cả đoàn. Thời gian đúng như mô tả.' },
    { rating: 5, title: 'Vé điện tử tiện lợi', content: 'Quét mã là vào, không phải xếp hàng đổi vé. Cảnh từ trên cao rất đẹp, nên đi lúc chiều muộn.' },
    { rating: 4, title: 'Trải nghiệm hay', content: 'Hoạt động thú vị, tổ chức tốt. Nên mang thêm nước và kem chống nắng.' },
  ],
  combo: [
    { rating: 5, title: 'Không phải lo gì cả', content: 'Xe đón đúng giờ, khách sạn và du thuyền đều đã xác nhận sẵn. Tính ra rẻ hơn tự đặt lẻ từng thứ.' },
    { rating: 4, title: 'Tiện cho gia đình', content: 'Combo tiện, các dịch vụ khớp lịch với nhau. Mong có thêm lựa chọn giờ xe về.' },
  ],
  transfer: [
    { rating: 5, title: 'Tài xế đúng giờ, xe sạch', content: 'Đón tại sân bay đúng giờ dù chuyến bay trễ 20 phút. Xe sạch, có nước uống.' },
    { rating: 4, title: 'Ổn', content: 'Xe đi êm, tài xế lái cẩn thận. Có dừng nghỉ giữa đường.' },
  ],
};

const TRAVELERS: TravelerType[] = ['family', 'couple', 'friends', 'solo', 'business'];
const METHODS: PaymentMethod[] = ['bank_transfer', 'online', 'bank_transfer', 'pay_later'];

export interface HistoryResult {
  customers: Customer[];
  bookings: Booking[];
  bookingItems: BookingItem[];
  bookingHistory: BookingStatusHistory[];
  payments: Payment[];
  reviews: Review[];
  commissions: Commission[];
}

function phoneFor(i: number) {
  return `09${String(10000000 + i * 7919).slice(-8)}`;
}

function snapshot(b: Bookable, option: string): ServiceSnapshot {
  return { name: b.name, slug: b.slug, vertical: b.vertical, address: b.address, image: b.image, option, cancellationPolicy: b.cancellationPolicy };
}

function priceFor(b: Bookable, adults: number, children: number, rng: Rng) {
  if (b.unit) {
    const nights = b.nights ?? rng.int(1, 3);
    const qty = b.unit.totalUnits > 1 && adults > b.unit.maxAdults ? Math.ceil(adults / b.unit.stdAdults) : 1;
    const nightly = b.unit.basePrice;
    return { nights, qty, unitPrice: nightly, subtotal: nightly * nights * qty, label: `${b.unit.name} · ${qty} × ${nights} đêm`, option: b.unit.name, itemType: 'unit' as const, refId: b.unit.id };
  }
  const p = b.pkg!;
  const subtotal = p.priceAdult * adults + p.priceChild * children;
  return { nights: 0, qty: adults + children, unitPrice: p.priceAdult, subtotal, label: `${p.name} · ${adults} người lớn${children ? `, ${children} trẻ em` : ''}`, option: p.name, itemType: 'ticket' as const, refId: p.id };
}

/**
 * Sinh lịch sử đặt chỗ tất định: đơn đã hoàn thành (kèm đánh giá), đơn sắp tới và một số đơn huỷ.
 * Mọi bản ghi đều đánh dấu isDemo để giao diện hiển thị nhãn dữ liệu mẫu.
 */
export function generateHistory(today: string, items: Bookable[], partners: Partner[]): HistoryResult {
  const rng = createRng(20261219);
  const settings = DEFAULT_SETTINGS;
  const out: HistoryResult = { customers: [], bookings: [], bookingItems: [], bookingHistory: [], payments: [], reviews: [], commissions: [] };
  const partnerRate = new Map(partners.map((p) => [p.id, p.commissionRate]));

  GUEST_NAMES.forEach((fullName, i) => {
    out.customers.push({
      id: `c_${i + 1}`,
      userId: null,
      fullName,
      email: `khach${i + 1}@vidu.demo`,
      phone: phoneFor(i + 1),
      city: CITIES[i % CITIES.length],
      status: 'active',
      createdAt: `${addDays(today, -200 + i)}T03:00:00.000Z`,
      updatedAt: `${addDays(today, -200 + i)}T03:00:00.000Z`,
    });
  });

  let seq = 0;
  const make = (opts: { b: Bookable; customer: Customer; userId: string | null; start: string; status: Booking['status']; method: PaymentMethod; plan: 'full' | 'deposit'; createdDaysBefore: number; cancelled?: boolean }) => {
    seq += 1;
    const { b, customer, start } = opts;
    const adults = b.unit ? Math.min(b.unit.maxAdults, Math.max(2, b.unit.stdAdults - rng.int(0, 1))) : rng.int(1, 4);
    const childAges = rng.chance(0.35) ? [rng.int(3, 11)] : [];
    const children = childAges.length;
    const pr = priceFor(b, adults, children, rng);
    const price = buildBreakdown({ subtotal: pr.subtotal, subtotalLabel: pr.label, settings });
    const end = pr.nights ? addDays(start, pr.nights) : start;
    let createdDate = addDays(start, -opts.createdDaysBefore);
    if (createdDate >= today) createdDate = addDays(today, -1 - (seq % 12));
    const createdAt = `${createdDate}T0${rng.int(1, 9)}:${String(rng.int(10, 59))}:00.000Z`;
    const id = `bk_seed_${seq}`;
    const code = `HL-${String(260000 + seq * 37).slice(-6)}`;
    const depositRate = settings.defaultDepositRate;
    const dueNow = opts.plan === 'deposit' ? Math.ceil((price.total * depositRate) / 1000) * 1000 : price.total;
    const paid = opts.status === 'Completed' || opts.status === 'CheckedOut' ? price.total : opts.status === 'Confirmed' ? (opts.method === 'pay_later' ? 0 : dueNow) : 0;
    const paymentStatus: Booking['paymentStatus'] = opts.cancelled ? (paid > 0 ? 'Refunded' : 'Unpaid') : paid >= price.total ? 'Paid' : paid > 0 ? 'PartiallyPaid' : 'Unpaid';
    const booking: Booking = {
      id,
      code,
      idempotencyKey: `seed-${seq}`,
      kind: b.kind,
      customerId: customer.id,
      userId: opts.userId,
      partnerId: b.partnerId,
      serviceId: b.serviceId,
      serviceSnapshot: snapshot(b, pr.option),
      startDate: start,
      endDate: end,
      time: b.pkg ? b.pkg.timeslots[0] : null,
      adults,
      children,
      childAges,
      seniors: 0,
      guest: { fullName: customer.fullName, email: customer.email, phone: customer.phone, nationality: 'Việt Nam' },
      bookingForOther: false,
      traveler: null,
      status: opts.status,
      paymentStatus,
      paymentMethod: opts.method,
      paymentPlan: opts.plan,
      amountDueNow: dueNow,
      price,
      paidAmount: opts.cancelled ? 0 : paid,
      holdExpiresAt: null,
      couponCode: null,
      cancelReason: opts.cancelled ? 'Thay đổi kế hoạch cá nhân' : null,
      voucherIssuedAt: opts.status === 'Pending' || opts.cancelled ? null : createdAt,
      reviewed: false,
      isDemo: true,
      createdAt,
      updatedAt: createdAt,
    };
    out.bookings.push(booking);
    out.bookingItems.push({
      id: `bi_seed_${seq}`,
      bookingId: id,
      type: pr.itemType,
      refId: pr.refId,
      name: pr.option,
      quantity: pr.itemType === 'unit' ? pr.qty : adults + children,
      unitPrice: pr.unitPrice,
      nights: pr.nights,
      amount: pr.subtotal,
      date: start,
      time: booking.time,
      seats: pr.itemType === 'ticket' ? adults + children : undefined,
      createdAt,
      updatedAt: createdAt,
    });
    out.bookingHistory.push({ id: `bh_seed_${seq}_1`, bookingId: id, fromStatus: null, toStatus: 'Pending', actorId: opts.userId, actorName: customer.fullName, note: 'Tạo đơn', createdAt, updatedAt: createdAt });
    if (opts.status !== 'Pending') {
      const confirmed = opts.cancelled ? 'Cancelled' : opts.status;
      out.bookingHistory.push({ id: `bh_seed_${seq}_2`, bookingId: id, fromStatus: 'Pending', toStatus: confirmed, paymentStatus, actorId: 'u_staff', actorName: 'Nhân viên Vận hành', note: opts.cancelled ? 'Khách huỷ đơn' : 'Cập nhật trạng thái', createdAt, updatedAt: createdAt });
    }
    if (paid > 0) {
      out.payments.push({
        id: `pay_seed_${seq}`,
        bookingId: id,
        method: opts.method === 'pay_later' ? 'bank_transfer' : opts.method,
        amount: paid,
        status: 'success',
        reference: opts.method === 'online' ? `SIM${seq}${rng.int(1000, 9999)}` : `${code} CK`,
        isSimulated: opts.method === 'online',
        verifiedBy: opts.method === 'online' ? null : 'u_staff',
        verifiedAt: createdAt,
        note: opts.method === 'pay_later' ? 'Khách thanh toán tại cơ sở – ghi nhận thủ công' : undefined,
        createdAt,
        updatedAt: createdAt,
      });
    }
    if (opts.status === 'Completed') {
      const rate = partnerRate.get(b.partnerId) ?? settings.defaultCommissionRate;
      out.commissions.push({ id: `cm_seed_${seq}`, bookingId: id, partnerId: b.partnerId, bookingTotal: price.total, rate, amount: commissionFor(price.total, rate), status: 'accrued', settlementId: null, createdAt, updatedAt: createdAt });
    }
    return booking;
  };

  /* ---------- Đơn đã hoàn thành trong 6 tháng qua (có đánh giá) ---------- */
  for (let i = 0; i < 64; i++) {
    const b = items[i % items.length];
    const customer = out.customers[rng.int(0, out.customers.length - 1)];
    const start = addDays(today, -rng.int(8, 180));
    const method = rng.pick(METHODS);
    const booking = make({ b, customer, userId: null, start, status: 'Completed', method, plan: 'full', createdDaysBefore: rng.int(3, 40) });
    if (rng.chance(0.72)) {
      const pool = REVIEW_TEXT[b.kind];
      const t = pool[rng.int(0, pool.length - 1)];
      const rating = t.rating;
      const s = (d = 0) => Math.max(1, Math.min(5, rating + d));
      const scores: Review['scores'] =
        b.kind === 'stay'
          ? { service: s(), cleanliness: s(rng.chance(0.3) ? -1 : 0), location: s(rng.chance(0.4) ? 1 : 0), value: s(rng.chance(0.3) ? -1 : 0) }
          : b.kind === 'cruise'
            ? { service: s(), food: s(rng.chance(0.3) ? -1 : 0), facilities: s(), value: s(rng.chance(0.4) ? -1 : 0) }
            : { service: s(), value: s(rng.chance(0.3) ? -1 : 0) };
      const at = `${addDays(booking.endDate, rng.int(1, 6))}T10:00:00.000Z`;
      out.reviews.push({
        id: `rv_seed_${i}`,
        bookingId: booking.id,
        userId: null,
        authorName: customer.fullName.split(' ').slice(-2).join(' '),
        serviceKind: b.kind,
        serviceId: b.serviceId,
        partnerId: b.partnerId,
        rating,
        scores,
        travelerType: booking.children ? 'family' : rng.pick(TRAVELERS),
        title: t.title,
        content: t.content,
        photos: [],
        stayDate: booking.startDate,
        status: 'published',
        isDemo: true,
        createdAt: at,
        updatedAt: at,
      });
      booking.reviewed = true;
    }
  }

  /* ---------- Đơn của tài khoản khách mẫu ---------- */
  const demo: Customer = { id: DEMO_CUSTOMER_ID, userId: 'u_customer', fullName: 'Khách hàng Mẫu', email: 'khach@demo.local', phone: '0900000005', city: 'Hà Nội', status: 'active', createdAt: '', updatedAt: '' };
  const find = (id: string) => items.find((x) => x.serviceId === id) ?? items[0];
  make({ b: find('cr_lamky_signature'), customer: demo, userId: 'u_customer', start: addDays(today, 24), status: 'Confirmed', method: 'bank_transfer', plan: 'deposit', createdDaysBefore: 30 });
  make({ b: find('pr_tuanchau_garden'), customer: demo, userId: 'u_customer', start: addDays(today, 23), status: 'Confirmed', method: 'online', plan: 'full', createdDaysBefore: 28 });
  make({ b: find('ac_cablecar'), customer: demo, userId: 'u_customer', start: addDays(today, 25), status: 'Pending', method: 'pay_later', plan: 'full', createdDaysBefore: 2 });
  const doneDemo = make({ b: find('pr_lamky_bay'), customer: demo, userId: 'u_customer', start: addDays(today, -40), status: 'Completed', method: 'bank_transfer', plan: 'full', createdDaysBefore: 20 });
  doneDemo.reviewed = false; // để khách mẫu có thể tự viết đánh giá
  make({ b: find('cr_vinhxanh_day6'), customer: demo, userId: 'u_customer', start: addDays(today, -70), status: 'Cancelled', method: 'pay_later', plan: 'full', createdDaysBefore: 10, cancelled: true });

  /* ---------- Đơn sắp tới của khách khác (để lịch tồn kho có dữ liệu) ---------- */
  for (let i = 0; i < 18; i++) {
    const b = items[(i * 5) % items.length];
    const customer = out.customers[(i * 3) % out.customers.length];
    make({ b, customer, userId: null, start: addDays(today, rng.int(2, 45)), status: 'Confirmed', method: rng.pick(METHODS), plan: rng.chance(0.4) ? 'deposit' : 'full', createdDaysBefore: rng.int(3, 20) });
  }

  return out;
}
