import type { Cruise, CruiseInfo, Itinerary, ItineraryDay, RatePlan, TicketPackage, Unit } from '@/types/models';
import { PARTNER_IDS } from './accounts';
import { AREA_IDS } from './areas';
import { img, PLACES, stamp } from './helpers';

const listing = { ...stamp, status: 'active' as const, moderation: 'approved' as const, ratingAvg: 0, ratingCount: 0, isDemo: true };
const PORT = 'Cảng tàu khách quốc tế Tuần Châu';
const PORT_ADDRESS = 'Cảng tàu khách quốc tế Tuần Châu, Hạ Long, Quảng Ninh';

const overnightInfo: CruiseInfo = {
  pickup: 'Có xe limousine đón tại phố cổ Hà Nội (đặt kèm khi thanh toán). Khách tự túc vui lòng có mặt tại cảng trước 11:45.',
  checkIn: 'Làm thủ tục tại phòng chờ của du thuyền ở cảng, xuất trình CCCD/hộ chiếu bản gốc của tất cả khách.',
  children: 'Trẻ dưới 5 tuổi miễn phí khi ngủ chung giường. Trẻ từ 5–11 tuổi phụ thu theo hạng cabin. Từ 12 tuổi tính như người lớn.',
  surcharge: 'Phụ thu cuối tuần và ngày lễ theo lịch giá. Đồ uống, spa và dịch vụ ngoài chương trình tính riêng.',
  weather: 'Khi có thông báo cấm tàu do thời tiết, du thuyền hỗ trợ đổi ngày miễn phí hoặc hoàn tiền 100% phần dịch vụ chưa sử dụng.',
  notes: ['Mang theo đồ bơi, kem chống nắng và giày đế bằng cho hoạt động lên đảo', 'Hành lý lớn có thể gửi tại cảng', 'Không mang đồ uống từ bên ngoài lên tàu'],
};

const dayInfo: CruiseInfo = {
  pickup: 'Khách có mặt tại cảng trước giờ khởi hành 30 phút. Có thể đặt thêm xe đón tại khách sạn Bãi Cháy.',
  checkIn: 'Đổi voucher lấy thẻ lên tàu tại quầy của du thuyền ở cảng.',
  children: 'Trẻ dưới 5 tuổi miễn phí (không chiếm ghế riêng). Trẻ từ 5–11 tuổi mua vé trẻ em.',
  surcharge: 'Giá đã gồm vé tham quan vịnh theo tuyến. Đồ uống ngoài thực đơn tính riêng.',
  weather: 'Chuyến bị huỷ do thời tiết được hoàn 100% hoặc đổi sang ngày khác.',
  notes: ['Mang theo CCCD/hộ chiếu', 'Đi giày đế bằng khi tham quan hang'],
};

/* ---------- Lịch trình mẫu theo tuyến (tên điểm tham quan có thật) ---------- */
const haLong2d1n: ItineraryDay[] = [
  {
    title: 'Ngày 1 · Cảng – hang Sửng Sốt – đảo Ti Tốp',
    meals: ['Bữa trưa', 'Bữa tối'],
    image: img('sung-sot'),
    stops: [
      { time: '11:45', title: 'Làm thủ tục tại cảng', place: 'Cảng Tuần Châu' },
      { time: '12:15', title: 'Lên tàu, đồ uống chào mừng, hướng dẫn an toàn' },
      { time: '12:45', title: 'Bữa trưa trong lúc tàu đi vào vịnh', meal: 'lunch' },
      { time: '15:00', title: 'Tham quan hang Sửng Sốt', description: 'Một trong những hang rộng nhất vịnh Hạ Long, lối đi lát đá, khoảng 45 phút.', place: 'Hang Sửng Sốt' },
      { time: '16:15', title: 'Tắm biển hoặc leo lên đỉnh đảo Ti Tốp', description: 'Khoảng 400 bậc đá lên đài ngắm toàn cảnh vịnh.', place: 'Đảo Ti Tốp' },
      { time: '18:00', title: 'Tiệc hoàng hôn trên boong' },
      { time: '19:30', title: 'Bữa tối', meal: 'dinner' },
      { time: '21:00', title: 'Câu mực đêm hoặc nghỉ ngơi tự do' },
    ],
  },
  {
    title: 'Ngày 2 · Hang Luồn – trả phòng',
    meals: ['Bữa sáng nhẹ', 'Bữa brunch'],
    image: img('kayak-bay'),
    stops: [
      { time: '06:15', title: 'Tập Thái Cực Quyền trên boong' },
      { time: '07:00', title: 'Cà phê, bữa sáng nhẹ', meal: 'breakfast' },
      { time: '07:45', title: 'Chèo kayak hoặc đi đò nan qua hang Luồn', place: 'Hang Luồn' },
      { time: '09:30', title: 'Trả cabin, bữa brunch trong lúc tàu về cảng', meal: 'brunch' },
      { time: '11:00', title: 'Cập cảng, kết thúc chương trình' },
    ],
  },
];

const lanHa2d1n: ItineraryDay[] = [
  {
    title: 'Ngày 1 · Vịnh Lan Hạ – Ba Trái Đào',
    meals: ['Bữa trưa', 'Bữa tối'],
    image: img('lan-ha-boats'),
    stops: [
      { time: '11:45', title: 'Làm thủ tục tại cảng', place: 'Cảng Tuần Châu' },
      { time: '12:30', title: 'Bữa trưa trên tàu', meal: 'lunch' },
      { time: '15:00', title: 'Chèo kayak khu hang Sáng – Tối', description: 'Lagoon kín gió, mặt nước phẳng – phù hợp người mới chèo.', place: 'Vịnh Lan Hạ' },
      { time: '16:30', title: 'Tắm biển tại bãi Ba Trái Đào', place: 'Bãi Ba Trái Đào' },
      { time: '18:00', title: 'Lớp học làm nem trên boong' },
      { time: '19:30', title: 'Bữa tối', meal: 'dinner' },
    ],
  },
  {
    title: 'Ngày 2 · Làng Việt Hải (tuỳ chọn) – trả phòng',
    meals: ['Bữa sáng', 'Bữa brunch'],
    image: img('lan-ha-3'),
    stops: [
      { time: '06:30', title: 'Ngắm bình minh, Thái Cực Quyền' },
      { time: '07:00', title: 'Bữa sáng nhẹ', meal: 'breakfast' },
      { time: '07:45', title: 'Đạp xe vào làng Việt Hải hoặc nghỉ trên tàu', place: 'Làng Việt Hải, Cát Bà' },
      { time: '09:45', title: 'Trả cabin, brunch', meal: 'brunch' },
      { time: '11:30', title: 'Cập cảng' },
    ],
  },
];

const baiTuLong2d1n: ItineraryDay[] = [
  {
    title: 'Ngày 1 · Vịnh Bái Tử Long – hang Thiên Cảnh Sơn',
    meals: ['Bữa trưa', 'Bữa tối'],
    image: img('bai-tu-long'),
    stops: [
      { time: '12:00', title: 'Làm thủ tục tại cảng', place: 'Cảng Tuần Châu' },
      { time: '12:45', title: 'Bữa trưa trong lúc tàu đi về phía Bái Tử Long', meal: 'lunch' },
      { time: '15:30', title: 'Tham quan hang Thiên Cảnh Sơn', place: 'Hang Thiên Cảnh Sơn' },
      { time: '16:30', title: 'Tắm biển, chèo kayak khu vực Cống Đỏ' },
      { time: '19:00', title: 'Bữa tối', meal: 'dinner' },
    ],
  },
  {
    title: 'Ngày 2 · Làng chài Vung Viêng – trả phòng',
    meals: ['Bữa sáng', 'Bữa brunch'],
    image: img('floating-village'),
    stops: [
      { time: '06:30', title: 'Ngắm bình minh trên boong' },
      { time: '07:30', title: 'Đi đò nan thăm làng chài Vung Viêng', description: 'Người dân chèo đò đưa khách qua các nhà bè và lồng bè nuôi cá.', place: 'Làng chài Vung Viêng' },
      { time: '09:30', title: 'Trả cabin, brunch', meal: 'brunch' },
      { time: '11:30', title: 'Cập cảng' },
    ],
  },
];

const haLong3d2nMid: ItineraryDay = {
  title: 'Ngày 2 · Ngày trọn vẹn trên vịnh Lan Hạ',
  meals: ['Bữa sáng', 'Bữa trưa', 'Bữa tối'],
  image: img('lan-ha-4'),
  stops: [
    { time: '07:00', title: 'Bữa sáng', meal: 'breakfast' },
    { time: '08:30', title: 'Chuyển sang tàu nhỏ đi vịnh Lan Hạ' },
    { time: '09:30', title: 'Chèo kayak khu hang Sáng – Tối', place: 'Vịnh Lan Hạ' },
    { time: '12:00', title: 'Bữa trưa trên tàu nhỏ', meal: 'lunch' },
    { time: '14:00', title: 'Tắm biển bãi Ba Trái Đào', place: 'Bãi Ba Trái Đào' },
    { time: '16:30', title: 'Trở về tàu chính, nghỉ ngơi' },
    { time: '19:30', title: 'Bữa tối', meal: 'dinner' },
  ],
};

const itin = (code: Itinerary['code'], label: string, nights: 0 | 1 | 2, summary: string, days: ItineraryDay[], durationHours?: number): Itinerary => ({ code, label, nights, summary, days, durationHours });

const cabinPlans = (payLater: boolean): RatePlan[] => [
  { id: 'std', name: 'Trọn gói theo chương trình', breakfast: true, cancellationPolicy: null, payment: payLater ? 'pay_later' : 'prepay', priceDelta: 0 },
  { id: 'saver', name: 'Giá tiết kiệm – không hoàn huỷ', breakfast: true, cancellationPolicy: 'non_refundable', payment: 'prepay', priceDelta: -400_000 },
];

export function seedCruises(): Cruise[] {
  return [
    {
      ...listing,
      id: 'cr_lamky_signature',
      partnerId: PARTNER_IDS.lamKy,
      slug: 'lam-ky-signature-cruise',
      name: 'Lam Kỳ Signature Cruise',
      type: 'overnight',
      stars: 5,
      route: 'ha-long',
      port: PORT,
      launchedYear: 2022,
      capacity: 40,
      privateCharter: false,
      shortDescription: 'Du thuyền 5 sao 20 cabin ban công, tuyến hang Sửng Sốt – Ti Tốp – hang Luồn.',
      description:
        'Lam Kỳ Signature là du thuyền mẫu ba tầng với 20 cabin đều có ban công riêng, nhà hàng kính toàn cảnh và sundeck có bể sục. Hành trình đi theo tuyến cổ điển của vịnh Hạ Long, kết hợp hang Sửng Sốt, đảo Ti Tốp và chèo kayak qua hang Luồn vào sáng hôm sau.',
      highlights: ['Tất cả cabin có ban công riêng', 'Nhà hàng kính nhìn toàn cảnh', 'Tiệc hoàng hôn trên sundeck', 'Chèo kayak hang Luồn'],
      images: [img('cruise-sunset', 'exterior'), img('cruise-lineup', 'exterior'), img('cabin-balcony', 'cabin'), img('cabin-room', 'cabin'), img('cruise-cave-view', 'view'), img('cruise-dining', 'restaurant'), img('sung-sot', 'activity'), img('kayak-bay', 'activity')],
      areaId: AREA_IDS.vinhHaLong,
      address: PORT_ADDRESS,
      location: PLACES.tuanChauPort,
      cancellationPolicy: 'moderate',
      featured: true,
      amenityCodes: ['wifi', 'ac', 'restaurant', 'bar', 'sundeck', 'jacuzzi', 'spa', 'kayak'],
      activities: ['cave', 'kayak', 'swimming', 'sundeck', 'sunset_party', 'squid_fishing', 'taichi', 'cooking'],
      includes: ['Cabin theo hạng đã chọn', 'Các bữa ăn theo chương trình', 'Vé tham quan vịnh, hang Sửng Sốt, đảo Ti Tốp', 'Kayak hoặc đò nan hang Luồn', 'Hướng dẫn viên tiếng Việt/Anh trên tàu'],
      excludes: ['Đồ uống gọi thêm', 'Dịch vụ spa', 'Xe đưa đón Hà Nội (đặt thêm)', 'Tiền tip'],
      info: overnightInfo,
      itineraries: [
        itin('2d1n', '2 ngày 1 đêm', 1, 'Sửng Sốt · Ti Tốp · hang Luồn', haLong2d1n),
        itin('3d2n', '3 ngày 2 đêm', 2, 'Sửng Sốt · Ti Tốp · ngày trọn vẹn Lan Hạ · hang Luồn', [haLong2d1n[0], haLong3d2nMid, { ...haLong2d1n[1], title: 'Ngày 3 · Hang Luồn – trả phòng' }]),
      ],
      faq: [
        { q: 'Du thuyền có phù hợp với trẻ nhỏ không?', a: 'Có. Cabin Family có thể kê thêm giường phụ, trẻ dưới 5 tuổi miễn phí khi ngủ chung giường với bố mẹ.' },
        { q: 'Nếu thời tiết xấu thì sao?', a: 'Khi cảng vụ cấm tàu, bạn được đổi ngày miễn phí hoặc hoàn 100% phần dịch vụ chưa sử dụng.' },
      ],
      depositRate: 0.3,
    },
    {
      ...listing,
      id: 'cr_ngoctrai_lanha',
      partnerId: PARTNER_IDS.lamKy,
      slug: 'ngoc-trai-lan-ha-cruise',
      name: 'Ngọc Trai Lan Hạ Cruise',
      type: 'overnight',
      stars: 5,
      route: 'lan-ha',
      port: PORT,
      launchedYear: 2023,
      capacity: 36,
      privateCharter: false,
      shortDescription: 'Đi vịnh Lan Hạ yên tĩnh, ít tàu, chèo kayak lagoon và tắm biển Ba Trái Đào.',
      description:
        'Du thuyền mẫu 18 cabin hướng tới vịnh Lan Hạ – nơi ít tàu, nước xanh và nhiều bãi cát nhỏ. Chương trình nhẹ nhàng, dành nhiều thời gian cho kayak, bơi lội và nghỉ ngơi trên boong.',
      highlights: ['Tuyến Lan Hạ ít tàu', 'Kayak lagoon kín gió', 'Tắm biển Ba Trái Đào', 'Lớp học làm nem'],
      images: [img('lan-ha-boats', 'exterior'), img('lan-ha-3', 'view'), img('cabin-room', 'cabin'), img('cabin-wood', 'cabin'), img('lan-ha-2', 'view'), img('kayak-bay-2', 'activity'), img('cruise-night', 'exterior')],
      areaId: AREA_IDS.lanHa,
      address: PORT_ADDRESS,
      location: PLACES.tuanChauPort,
      cancellationPolicy: 'moderate',
      featured: true,
      amenityCodes: ['wifi', 'ac', 'restaurant', 'bar', 'sundeck', 'kayak'],
      activities: ['kayak', 'swimming', 'sundeck', 'cooking', 'taichi', 'island_hike'],
      includes: ['Cabin theo hạng đã chọn', 'Các bữa ăn theo chương trình', 'Phí tham quan vịnh Lan Hạ', 'Kayak, áo phao', 'Hướng dẫn viên'],
      excludes: ['Đồ uống gọi thêm', 'Thuê xe đạp tại làng Việt Hải', 'Xe đưa đón Hà Nội (đặt thêm)'],
      info: overnightInfo,
      itineraries: [itin('2d1n', '2 ngày 1 đêm', 1, 'Hang Sáng – Tối · Ba Trái Đào · làng Việt Hải', lanHa2d1n)],
      faq: [{ q: 'Lan Hạ khác gì vịnh Hạ Long?', a: 'Lan Hạ có cảnh quan đảo đá tương tự nhưng ít tàu hơn, nhiều bãi cát nhỏ và lagoon kín gió, phù hợp bơi và chèo kayak.' }],
      depositRate: 0.3,
    },
    {
      ...listing,
      id: 'cr_haiyen_btl',
      partnerId: PARTNER_IDS.vinhXanh,
      slug: 'hai-yen-bai-tu-long-cruise',
      name: 'Hải Yến Bái Tử Long Cruise',
      type: 'overnight',
      stars: 4,
      route: 'bai-tu-long',
      port: PORT,
      launchedYear: 2019,
      capacity: 28,
      privateCharter: false,
      shortDescription: 'Du thuyền gỗ 4 sao, tuyến Bái Tử Long hoang sơ và làng chài Vung Viêng.',
      description:
        'Du thuyền mẫu phong cách gỗ truyền thống với 14 cabin, đi về phía vịnh Bái Tử Long – vùng vịnh hoang sơ, ít tàu. Điểm nhấn là chuyến đò nan thăm làng chài Vung Viêng vào buổi sáng.',
      highlights: ['Tuyến Bái Tử Long ít tàu', 'Đò nan làng chài Vung Viêng', 'Thiết kế gỗ truyền thống'],
      images: [img('cruise-red-sail', 'exterior'), img('bai-tu-long', 'view'), img('cabin-wood', 'cabin'), img('floating-village', 'activity'), img('bai-tu-long-sunset', 'view')],
      areaId: AREA_IDS.baiTuLong,
      address: PORT_ADDRESS,
      location: PLACES.tuanChauPort,
      cancellationPolicy: 'flexible',
      featured: false,
      amenityCodes: ['wifi', 'ac', 'restaurant', 'bar', 'sundeck', 'kayak'],
      activities: ['cave', 'kayak', 'swimming', 'fishing_village', 'bamboo_boat', 'sundeck'],
      includes: ['Cabin theo hạng đã chọn', 'Các bữa ăn theo chương trình', 'Vé tham quan', 'Đò nan làng chài', 'Hướng dẫn viên'],
      excludes: ['Đồ uống gọi thêm', 'Xe đưa đón Hà Nội (đặt thêm)'],
      info: overnightInfo,
      itineraries: [itin('2d1n', '2 ngày 1 đêm', 1, 'Thiên Cảnh Sơn · Cống Đỏ · làng chài Vung Viêng', baiTuLong2d1n)],
      faq: [],
      depositRate: null,
    },
    {
      ...listing,
      id: 'cr_lamky_private',
      partnerId: PARTNER_IDS.lamKy,
      slug: 'lam-ky-private-yacht',
      name: 'Lam Kỳ Private Yacht',
      type: 'overnight',
      stars: 5,
      route: 'ha-long',
      port: PORT,
      launchedYear: 2024,
      capacity: 10,
      privateCharter: true,
      shortDescription: 'Thuê nguyên du thuyền 5 cabin cho gia đình, nhóm bạn – lịch trình linh hoạt.',
      description:
        'Du thuyền riêng mẫu với 5 cabin, đầu bếp và hướng dẫn viên riêng. Nhóm khách có thể điều chỉnh thời gian dừng ở từng điểm. Giá tính theo nguyên tàu mỗi đêm, tối đa 10 người lớn.',
      highlights: ['Thuê nguyên tàu', 'Đầu bếp riêng, thực đơn theo yêu cầu', 'Lịch trình linh hoạt'],
      images: [img('cruise-morning', 'exterior'), img('cabin-balcony', 'cabin'), img('cruise-mist', 'view'), img('bay-sunset-2', 'view')],
      areaId: AREA_IDS.vinhHaLong,
      address: PORT_ADDRESS,
      location: PLACES.tuanChauPort,
      cancellationPolicy: 'strict',
      featured: false,
      amenityCodes: ['wifi', 'ac', 'restaurant', 'bar', 'sundeck', 'jacuzzi', 'kayak'],
      activities: ['cave', 'kayak', 'swimming', 'sundeck', 'sunset_party', 'cooking'],
      includes: ['Thuê nguyên du thuyền', 'Các bữa ăn theo thực đơn thống nhất trước', 'Vé tham quan', 'Kayak', 'Hướng dẫn viên riêng'],
      excludes: ['Đồ uống', 'Xe đưa đón'],
      info: { ...overnightInfo, children: 'Tối đa 10 người lớn và 4 trẻ em trên tàu.' },
      itineraries: [itin('2d1n', '2 ngày 1 đêm', 1, 'Lịch trình linh hoạt theo nhóm', haLong2d1n)],
      faq: [{ q: 'Có thể tổ chức sinh nhật, cầu hôn trên tàu không?', a: 'Có. Vui lòng ghi chú yêu cầu khi đặt để đội ngũ chuẩn bị trang trí, bánh và hoa (tính phí riêng).' }],
      depositRate: 0.5,
    },
    /* ----------------------------- DU THUYỀN TRONG NGÀY ----------------------------- */
    {
      ...listing,
      id: 'cr_vinhxanh_day6',
      partnerId: PARTNER_IDS.vinhXanh,
      slug: 'vinh-xanh-day-cruise-6-tieng',
      name: 'Vịnh Xanh Day Cruise',
      type: 'day',
      stars: 4,
      route: 'ha-long',
      port: PORT,
      launchedYear: 2021,
      capacity: 120,
      privateCharter: false,
      shortDescription: 'Du thuyền trong ngày 6 tiếng: hang Sửng Sốt, Ti Tốp, kayak hang Luồn, buffet trưa.',
      description:
        'Chương trình mẫu trong ngày dành cho khách có ít thời gian: tàu rời cảng buổi sáng, ăn trưa buffet trên tàu, tham quan hang Sửng Sốt, leo đảo Ti Tốp và chèo kayak qua hang Luồn trước khi về cảng chiều cùng ngày.',
      highlights: ['Buffet trưa trên tàu', 'Hang Sửng Sốt + Ti Tốp + hang Luồn', 'Ghế VIP tầng trên có sundeck riêng'],
      images: [img('cruise-fleet', 'exterior'), img('ti-top-view', 'view'), img('sung-sot-2', 'activity'), img('kayak-bay-2', 'activity'), img('cruise-dining', 'restaurant')],
      areaId: AREA_IDS.vinhHaLong,
      address: PORT_ADDRESS,
      location: PLACES.tuanChauPort,
      cancellationPolicy: 'flexible',
      featured: true,
      amenityCodes: ['wifi', 'ac', 'restaurant', 'bar', 'sundeck', 'kayak'],
      activities: ['cave', 'kayak', 'swimming', 'sundeck'],
      includes: ['Vé tàu theo hạng ghế', 'Buffet trưa', 'Vé tham quan theo tuyến', 'Kayak hoặc đò nan', 'Hướng dẫn viên'],
      excludes: ['Đồ uống gọi thêm', 'Xe đưa đón'],
      info: dayInfo,
      itineraries: [
        itin(
          'day',
          'Trong ngày · 6 tiếng',
          0,
          'Sửng Sốt · Ti Tốp · hang Luồn',
          [
            {
              title: 'Lịch trình trong ngày',
              meals: ['Buffet trưa'],
              stops: [
                { time: '08:30', title: 'Làm thủ tục tại cảng', place: 'Cảng Tuần Châu' },
                { time: '09:00', title: 'Tàu rời cảng, đồ uống chào mừng' },
                { time: '10:15', title: 'Tham quan hang Sửng Sốt', place: 'Hang Sửng Sốt' },
                { time: '11:30', title: 'Buffet trưa trên tàu', meal: 'lunch' },
                { time: '12:45', title: 'Chèo kayak hoặc đò nan qua hang Luồn', place: 'Hang Luồn' },
                { time: '13:45', title: 'Tắm biển, leo đỉnh đảo Ti Tốp', place: 'Đảo Ti Tốp' },
                { time: '15:00', title: 'Về cảng, kết thúc chương trình' },
              ],
            },
          ],
          6,
        ),
      ],
      faq: [{ q: 'Có cần mang đồ bơi không?', a: 'Nên mang nếu bạn muốn tắm biển ở Ti Tốp. Tàu có phòng thay đồ.' }],
      depositRate: null,
    },
    {
      ...listing,
      id: 'cr_vinhxanh_day4',
      partnerId: PARTNER_IDS.vinhXanh,
      slug: 'tau-ngam-vinh-4-tieng',
      name: 'Tàu Ngắm Vịnh 4 Tiếng – Tuyến 1',
      type: 'day',
      stars: 3,
      route: 'ha-long',
      port: PORT,
      launchedYear: 2018,
      capacity: 80,
      privateCharter: false,
      shortDescription: 'Tuyến 1 kinh điển: hang Thiên Cung, hòn Gà Chọi, hòn Lư Hương – trong 4 tiếng.',
      description:
        'Chuyến tàu mẫu 4 tiếng theo tuyến 1 của vịnh Hạ Long, phù hợp gia đình có trẻ nhỏ và người lớn tuổi. Có hai khung giờ khởi hành 08:00 và 13:00, lịch trình giống nhau.',
      highlights: ['Hang Thiên Cung', 'Hòn Gà Chọi, hòn Lư Hương', 'Hai khung giờ khởi hành'],
      images: [img('cruise-fleet-2', 'exterior'), img('bay-islands', 'view'), img('cruise-cave-view', 'activity'), img('fruit-boat', 'activity')],
      areaId: AREA_IDS.vinhHaLong,
      address: PORT_ADDRESS,
      location: PLACES.tuanChauPort,
      cancellationPolicy: 'flexible',
      featured: false,
      amenityCodes: ['ac', 'sundeck'],
      activities: ['cave', 'sundeck'],
      includes: ['Vé tàu', 'Vé tham quan tuyến 1', 'Nước uống, trái cây', 'Hướng dẫn viên'],
      excludes: ['Bữa ăn', 'Đồ uống gọi thêm'],
      info: dayInfo,
      itineraries: [
        itin(
          'day',
          'Trong ngày · 4 tiếng',
          0,
          'Thiên Cung · Gà Chọi · Lư Hương',
          [
            {
              title: 'Lịch trình chuyến 08:00',
              meals: ['Trái cây, nước uống'],
              note: 'Chuyến 13:00 có lịch trình tương tự, lùi 5 tiếng.',
              stops: [
                { time: '07:30', title: 'Làm thủ tục, lên tàu', place: 'Cảng Tuần Châu' },
                { time: '08:45', title: 'Tham quan hang Thiên Cung', place: 'Hang Thiên Cung' },
                { time: '10:00', title: 'Ngắm hòn Gà Chọi, hòn Lư Hương, hòn Đỉnh Hương' },
                { time: '12:00', title: 'Về cảng' },
              ],
            },
          ],
          4,
        ),
      ],
      faq: [],
      depositRate: null,
    },
    {
      ...listing,
      id: 'cr_lamky_day8',
      partnerId: PARTNER_IDS.lamKy,
      slug: 'lam-ky-lan-ha-day-cruise',
      name: 'Lam Kỳ Lan Hạ Day Cruise',
      type: 'day',
      stars: 5,
      route: 'lan-ha',
      port: PORT,
      launchedYear: 2023,
      capacity: 60,
      privateCharter: false,
      shortDescription: 'Trọn ngày 8 tiếng sang vịnh Lan Hạ: kayak, tắm biển, set menu hải sản.',
      description:
        'Chương trình mẫu trọn ngày dành cho khách muốn trải nghiệm Lan Hạ mà không ngủ đêm trên tàu. Tàu cao cấp sức chứa 60 khách, ghế ngồi rộng, set menu hải sản phục vụ tại bàn.',
      highlights: ['Vịnh Lan Hạ trong ngày', 'Set menu hải sản tại bàn', 'Chèo kayak lagoon, tắm biển'],
      images: [img('lan-ha-4', 'view'), img('lan-ha-2', 'view'), img('kayak-view', 'activity'), img('lan-ha-boats', 'view')],
      areaId: AREA_IDS.lanHa,
      address: PORT_ADDRESS,
      location: PLACES.tuanChauPort,
      cancellationPolicy: 'moderate',
      featured: true,
      amenityCodes: ['wifi', 'ac', 'restaurant', 'bar', 'sundeck', 'kayak'],
      activities: ['kayak', 'swimming', 'sundeck'],
      includes: ['Vé tàu', 'Set menu trưa hải sản', 'Phí tham quan Lan Hạ', 'Kayak, áo phao', 'Hướng dẫn viên'],
      excludes: ['Đồ uống gọi thêm', 'Xe đưa đón'],
      info: dayInfo,
      itineraries: [
        itin(
          'day',
          'Trong ngày · 8 tiếng',
          0,
          'Hang Sáng – Tối · Ba Trái Đào',
          [
            {
              title: 'Lịch trình trọn ngày',
              meals: ['Set menu trưa'],
              stops: [
                { time: '08:00', title: 'Làm thủ tục tại cảng', place: 'Cảng Tuần Châu' },
                { time: '08:30', title: 'Tàu rời cảng, đi qua vịnh Hạ Long sang Lan Hạ' },
                { time: '10:30', title: 'Chèo kayak khu hang Sáng – Tối', place: 'Vịnh Lan Hạ' },
                { time: '12:00', title: 'Set menu hải sản', meal: 'lunch' },
                { time: '13:30', title: 'Tắm biển bãi Ba Trái Đào', place: 'Bãi Ba Trái Đào' },
                { time: '16:30', title: 'Về cảng' },
              ],
            },
          ],
          8,
        ),
      ],
      faq: [],
      depositRate: null,
    },
  ];
}

/* ---------------------------- CABIN (Unit) ---------------------------- */
type C = Omit<Unit, 'createdAt' | 'updatedAt' | 'parentKind' | 'status' | 'partnerId' | 'ratePlans' | 'weekendPrice' | 'holidayPrice' | 'peakPrice'> & { payLater?: boolean };
const round = (n: number) => Math.round(n / 10_000) * 10_000;
const cabin = (partnerId: string, { payLater = false, ...u }: C): Unit => ({
  ...stamp,
  parentKind: 'cruise',
  status: 'active',
  partnerId,
  weekendPrice: round(u.basePrice * 1.12),
  holidayPrice: round(u.basePrice * 1.35),
  peakPrice: round(u.basePrice * 1.2),
  ratePlans: cabinPlans(payLater),
  ...u,
});

export function seedCabins(): Unit[] {
  const lk = PARTNER_IDS.lamKy;
  const vx = PARTNER_IDS.vinhXanh;
  return [
    cabin(lk, { id: 'cb_ls_deluxe', parentId: 'cr_lamky_signature', name: 'Deluxe Balcony', description: 'Cabin 28 m², ban công riêng, giường đôi hoặc 2 giường đơn.', areaM2: 28, bedType: '1 giường đôi hoặc 2 giường đơn', view: 'Hướng vịnh', balcony: true, stdAdults: 2, maxAdults: 3, maxChildren: 1, extraAdultFee: 2_400_000, extraChildFee: 1_200_000, amenityCodes: ['ac', 'balcony', 'seaview', 'minibar'], images: [img('cabin-balcony', 'cabin'), img('cabin-room', 'cabin')], totalUnits: 12, basePrice: 6_800_000, sortOrder: 1 }),
    cabin(lk, { id: 'cb_ls_executive', parentId: 'cr_lamky_signature', name: 'Executive Suite', description: 'Cabin 36 m² tầng trên, bồn tắm nhìn ra vịnh.', areaM2: 36, bedType: '1 giường King', view: 'Hướng vịnh', balcony: true, stdAdults: 2, maxAdults: 3, maxChildren: 1, extraAdultFee: 2_800_000, extraChildFee: 1_400_000, amenityCodes: ['ac', 'balcony', 'seaview', 'bathtub', 'minibar'], images: [img('cabin-room', 'cabin'), img('cabin-balcony', 'cabin')], totalUnits: 6, basePrice: 8_900_000, sortOrder: 2 }),
    cabin(lk, { id: 'cb_ls_family', parentId: 'cr_lamky_signature', name: 'Family Suite', description: 'Hai cabin thông nhau, phù hợp gia đình 4 người.', areaM2: 50, bedType: '1 giường King + 2 giường đơn', view: 'Hướng vịnh', balcony: true, stdAdults: 4, maxAdults: 4, maxChildren: 2, extraAdultFee: 0, extraChildFee: 1_200_000, amenityCodes: ['ac', 'balcony', 'seaview'], images: [img('cabin-wood', 'cabin')], totalUnits: 2, basePrice: 13_200_000, sortOrder: 3 }),

    cabin(lk, { id: 'cb_nt_deluxe', parentId: 'cr_ngoctrai_lanha', name: 'Deluxe Ocean View', description: 'Cabin 25 m², cửa kính lớn nhìn ra vịnh.', areaM2: 25, bedType: '1 giường đôi hoặc 2 giường đơn', view: 'Hướng vịnh', balcony: false, stdAdults: 2, maxAdults: 3, maxChildren: 1, extraAdultFee: 2_200_000, extraChildFee: 1_100_000, amenityCodes: ['ac', 'seaview'], images: [img('cabin-room', 'cabin')], totalUnits: 10, basePrice: 6_200_000, sortOrder: 1 }),
    cabin(lk, { id: 'cb_nt_balcony', parentId: 'cr_ngoctrai_lanha', name: 'Premium Balcony', description: 'Cabin 30 m², ban công riêng.', areaM2: 30, bedType: '1 giường King', view: 'Hướng vịnh', balcony: true, stdAdults: 2, maxAdults: 3, maxChildren: 1, extraAdultFee: 2_500_000, extraChildFee: 1_250_000, amenityCodes: ['ac', 'balcony', 'seaview', 'bathtub'], images: [img('cabin-balcony', 'cabin')], totalUnits: 8, basePrice: 7_600_000, sortOrder: 2 }),

    cabin(vx, { id: 'cb_hy_superior', parentId: 'cr_haiyen_btl', name: 'Superior', description: 'Cabin gỗ 20 m², cửa sổ nhìn ra vịnh.', areaM2: 20, bedType: '1 giường đôi hoặc 2 giường đơn', view: 'Hướng vịnh', balcony: false, stdAdults: 2, maxAdults: 2, maxChildren: 1, extraAdultFee: 0, extraChildFee: 900_000, amenityCodes: ['ac'], images: [img('cabin-wood', 'cabin')], totalUnits: 8, basePrice: 4_200_000, sortOrder: 1, payLater: true }),
    cabin(vx, { id: 'cb_hy_deluxe', parentId: 'cr_haiyen_btl', name: 'Deluxe Balcony', description: 'Cabin 24 m², ban công riêng.', areaM2: 24, bedType: '1 giường đôi', view: 'Hướng vịnh', balcony: true, stdAdults: 2, maxAdults: 3, maxChildren: 1, extraAdultFee: 1_800_000, extraChildFee: 900_000, amenityCodes: ['ac', 'balcony'], images: [img('cabin-balcony', 'cabin')], totalUnits: 6, basePrice: 5_100_000, sortOrder: 2, payLater: true }),

    cabin(lk, { id: 'cb_pv_whole', parentId: 'cr_lamky_private', name: 'Nguyên du thuyền (5 cabin)', description: 'Thuê trọn tàu 5 cabin, tối đa 10 người lớn và 4 trẻ em.', areaM2: 0, bedType: '5 cabin giường đôi', view: 'Hướng vịnh', balcony: true, stdAdults: 10, maxAdults: 10, maxChildren: 4, extraAdultFee: 0, extraChildFee: 900_000, amenityCodes: ['ac', 'balcony', 'seaview'], images: [img('cabin-balcony', 'cabin')], totalUnits: 1, basePrice: 52_000_000, sortOrder: 1 }),
  ];
}

/* ---------------------- GÓI VÉ DU THUYỀN TRONG NGÀY ---------------------- */
type P = Omit<TicketPackage, 'createdAt' | 'updatedAt' | 'parentKind' | 'status'>;
const pkg = (p: P): TicketPackage => ({ ...stamp, parentKind: 'cruise', status: 'active', ...p });

export function seedDayCruisePackages(): TicketPackage[] {
  return [
    pkg({ id: 'pk_vx6_std', parentId: 'cr_vinhxanh_day6', partnerId: PARTNER_IDS.vinhXanh, name: 'Ghế tiêu chuẩn', seatClass: 'Tầng 1', description: 'Ghế tầng 1 trong khoang điều hoà.', benefits: ['Buffet trưa', 'Kayak hoặc đò nan hang Luồn', 'Vé tham quan'], conditions: ['Có mặt tại cảng trước 08:30'], priceAdult: 990_000, priceChild: 690_000, priceSenior: 890_000, timeslots: ['09:00'], capacityPerSlot: 80, sortOrder: 1 }),
    pkg({ id: 'pk_vx6_vip', parentId: 'cr_vinhxanh_day6', partnerId: PARTNER_IDS.vinhXanh, name: 'Ghế VIP tầng trên', seatClass: 'Tầng 2 – VIP', description: 'Khu ghế riêng tầng 2 có sundeck, đồ uống chào mừng và trái cây.', benefits: ['Buffet trưa', 'Khu sundeck riêng', '1 đồ uống miễn phí', 'Kayak hoặc đò nan hang Luồn'], conditions: ['Có mặt tại cảng trước 08:30'], priceAdult: 1_390_000, priceChild: 990_000, priceSenior: 1_250_000, timeslots: ['09:00'], capacityPerSlot: 30, sortOrder: 2 }),
    pkg({ id: 'pk_vx4_std', parentId: 'cr_vinhxanh_day4', partnerId: PARTNER_IDS.vinhXanh, name: 'Vé tàu 4 tiếng', seatClass: 'Ghế ngồi chung', description: 'Vé tàu và vé tham quan tuyến 1.', benefits: ['Nước uống, trái cây', 'Vé tham quan tuyến 1'], conditions: ['Có mặt tại cảng trước giờ khởi hành 30 phút'], priceAdult: 450_000, priceChild: 320_000, priceSenior: 400_000, timeslots: ['08:00', '13:00'], capacityPerSlot: 80, sortOrder: 1 }),
    pkg({ id: 'pk_lk8_std', parentId: 'cr_lamky_day8', partnerId: PARTNER_IDS.lamKy, name: 'Ghế cao cấp', seatClass: 'Khoang chính', description: 'Ghế sofa khoang chính, set menu hải sản.', benefits: ['Set menu hải sản', 'Kayak, tắm biển', 'Phí tham quan Lan Hạ'], conditions: ['Có mặt tại cảng trước 08:00'], priceAdult: 1_890_000, priceChild: 1_290_000, priceSenior: null, timeslots: ['08:30'], capacityPerSlot: 60, sortOrder: 1 }),
  ];
}
