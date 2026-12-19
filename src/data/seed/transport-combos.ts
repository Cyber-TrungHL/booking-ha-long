import type { Combo, TransferRoute, Vehicle } from '@/types/models';
import { PARTNER_IDS } from './accounts';
import { AREA_IDS } from './areas';
import { img, PLACES, stamp } from './helpers';

/* ============================ XE ĐƯA ĐÓN ============================ */
const XE = PARTNER_IDS.bienXe;
const vehicleBase = { ...stamp, partnerId: XE, status: 'active' as const, moderation: 'approved' as const, isDemo: true };

export function seedVehicles(): Vehicle[] {
  return [
    {
      ...vehicleBase,
      id: 've_sedan',
      slug: 'xe-4-cho',
      name: 'Xe 4 chỗ (sedan)',
      type: 'sedan',
      seats: 3,
      luggage: 2,
      amenities: ['Điều hoà', 'Nước uống', 'Tài xế không hút thuốc'],
      policies: ['Tối đa 3 khách và 2 vali cỡ lớn', 'Chờ miễn phí 30 phút tại sân bay', 'Phụ thu 100.000 ₫ mỗi giờ chờ thêm'],
      images: [img('vehicle-car', 'vehicle')],
      fleetSize: 6,
      cancellationPolicy: 'flexible',
    },
    {
      ...vehicleBase,
      id: 've_suv',
      slug: 'xe-7-cho',
      name: 'Xe 7 chỗ',
      type: 'suv',
      seats: 6,
      luggage: 4,
      amenities: ['Điều hoà', 'Nước uống', 'Ghế trẻ em theo yêu cầu'],
      policies: ['Tối đa 6 khách và 4 vali cỡ lớn', 'Chờ miễn phí 30 phút tại sân bay', 'Ghế trẻ em cần báo trước khi đặt'],
      images: [img('vehicle-car', 'vehicle')],
      fleetSize: 5,
      cancellationPolicy: 'flexible',
    },
    {
      ...vehicleBase,
      id: 've_limo',
      slug: 'xe-limousine-9-cho',
      name: 'Limousine 9 chỗ',
      type: 'limousine',
      seats: 9,
      luggage: 9,
      amenities: ['Ghế da ngả rộng', 'Cổng sạc USB', 'Wi-Fi', 'Nước uống, khăn lạnh'],
      policies: ['Tối đa 9 khách', 'Mỗi khách 1 vali và 1 túi xách', 'Chờ miễn phí 30 phút tại sân bay'],
      images: [img('vehicle-van', 'vehicle')],
      fleetSize: 4,
      cancellationPolicy: 'moderate',
    },
    {
      ...vehicleBase,
      id: 've_van16',
      slug: 'xe-16-cho',
      name: 'Xe 16 chỗ',
      type: 'van',
      seats: 15,
      luggage: 12,
      amenities: ['Điều hoà', 'Nước uống'],
      policies: ['Tối đa 15 khách', 'Phù hợp đoàn gia đình, công ty', 'Chờ miễn phí 30 phút tại sân bay'],
      images: [img('vehicle-van', 'vehicle')],
      fleetSize: 3,
      cancellationPolicy: 'moderate',
    },
  ];
}

/** Giá mỗi chặng (VND) cho từng loại xe – dữ liệu mẫu. */
const price = (sedan: number, suv: number, limo: number, van: number): Record<string, number> => ({ ve_sedan: sedan, ve_suv: suv, ve_limo: limo, ve_van16: van });

export function seedTransferRoutes(): TransferRoute[] {
  const r = (id: string, from: string, to: string, distanceKm: number, durationLabel: string, prices: Record<string, number>): TransferRoute => ({ ...stamp, id, from, to, distanceKm, durationLabel, prices, active: true });
  return [
    r('rt_hn_bc', 'hanoi', 'bai-chay', 165, 'Khoảng 2 giờ 30 phút', price(1_500_000, 1_800_000, 2_600_000, 2_900_000)),
    r('rt_hn_tc', 'hanoi', 'tuan-chau', 160, 'Khoảng 2 giờ 30 phút', price(1_500_000, 1_800_000, 2_600_000, 2_900_000)),
    r('rt_nb_bc', 'noi-bai', 'bai-chay', 170, 'Khoảng 2 giờ 30 phút', price(1_600_000, 1_900_000, 2_700_000, 3_000_000)),
    r('rt_nb_tc', 'noi-bai', 'tuan-chau', 165, 'Khoảng 2 giờ 30 phút', price(1_600_000, 1_900_000, 2_700_000, 3_000_000)),
    r('rt_vd_bc', 'van-don', 'bai-chay', 55, 'Khoảng 50 phút', price(650_000, 800_000, 1_200_000, 1_400_000)),
    r('rt_vd_tc', 'van-don', 'tuan-chau', 60, 'Khoảng 1 giờ', price(700_000, 850_000, 1_250_000, 1_450_000)),
    r('rt_hp_bc', 'hai-phong', 'bai-chay', 70, 'Khoảng 1 giờ 15 phút', price(850_000, 1_000_000, 1_500_000, 1_700_000)),
    r('rt_bc_tc', 'bai-chay', 'tuan-chau', 9, 'Khoảng 20 phút', price(220_000, 280_000, 450_000, 500_000)),
    r('rt_hg_tc', 'hon-gai', 'tuan-chau', 16, 'Khoảng 30 phút', price(280_000, 350_000, 550_000, 600_000)),
    r('rt_hn_ht', 'hanoi', 'hung-thang', 160, 'Khoảng 2 giờ 30 phút', price(1_500_000, 1_800_000, 2_600_000, 2_900_000)),
  ];
}

/* ============================ COMBO ============================ */
const comboBase = { ...stamp, status: 'active' as const, moderation: 'approved' as const, ratingAvg: 0, ratingCount: 0, isDemo: true };

export function seedCombos(today: string): Combo[] {
  const validFrom = today;
  const validTo = `${Number(today.slice(0, 4)) + 1}${today.slice(4)}`;
  return [
    {
      ...comboBase,
      id: 'cb_family_3n2d',
      partnerId: PARTNER_IDS.lamKy,
      slug: 'combo-gia-dinh-3-ngay-2-dem',
      name: 'Combo gia đình 3 ngày 2 đêm: resort + du thuyền ngày + cáp treo',
      shortDescription: '2 đêm Premier hướng vịnh tại Lam Kỳ Bay Resort, du thuyền 6 tiếng, vé cáp treo và xe đưa đón Hà Nội.',
      description:
        'Combo mẫu dành cho gia đình muốn đi trọn vẹn mà không phải tự sắp xếp từng dịch vụ: nghỉ 2 đêm tại resort ven biển Bãi Cháy, một ngày đi du thuyền trên vịnh và một buổi chiều lên đồi bằng cáp treo. Xe limousine đón trả tại phố cổ Hà Nội.',
      highlights: ['Tiết kiệm so với đặt lẻ', 'Đã gồm xe limousine Hà Nội khứ hồi', 'Phòng hướng vịnh có ban công'],
      images: [img('bai-chay-beach', 'view'), img('cruise-fleet', 'activity'), img('cable-car', 'activity'), img('hotel-room-2', 'room')],
      areaId: AREA_IDS.baiChay,
      address: 'Bãi Cháy, Hạ Long, Quảng Ninh',
      location: PLACES.baiChayBeach,
      cancellationPolicy: 'moderate',
      faq: [{ q: 'Có thể đổi ngày đi du thuyền không?', a: 'Có. Ngày du thuyền có thể chọn vào ngày thứ 2 hoặc thứ 3 của hành trình, báo trước ít nhất 2 ngày.' }],
      featured: true,
      days: 3,
      nights: 2,
      audiences: ['family'],
      components: [
        { kind: 'transfer', refId: 've_limo', routeId: 'rt_hn_bc', label: 'Xe limousine Hà Nội – Bãi Cháy', detail: 'Khứ hồi, xe riêng cho nhóm', legs: 2 },
        { kind: 'stay', refId: 'un_lk_bayview', label: 'Lam Kỳ Bay Resort', detail: 'Premier hướng vịnh, 2 đêm, kèm bữa sáng', nights: 2 },
        { kind: 'cruise', refId: 'pk_vx6_std', label: 'Vịnh Xanh Day Cruise', detail: 'Du thuyền 6 tiếng, buffet trưa, kayak hang Luồn' },
        { kind: 'activity', refId: 'pk_cc_round', label: 'Vé cáp treo ngắm vịnh', detail: 'Khứ hồi, sử dụng trong ngày' },
      ],
      itinerary: [
        { title: 'Ngày 1 · Hà Nội – Hạ Long', meals: [], stops: [{ time: '08:00', title: 'Xe limousine đón tại phố cổ Hà Nội' }, { time: '11:00', title: 'Tới Bãi Cháy, gửi hành lý' }, { time: '14:00', title: 'Nhận phòng, tắm biển Bãi Cháy' }] },
        { title: 'Ngày 2 · Du thuyền trên vịnh', meals: ['Bữa sáng', 'Buffet trưa'], stops: [{ time: '08:30', title: 'Làm thủ tục tại cảng Tuần Châu' }, { time: '09:00', title: 'Du thuyền 6 tiếng: Sửng Sốt, Ti Tốp, hang Luồn' }, { time: '16:00', title: 'Cáp treo lên đồi ngắm hoàng hôn' }] },
        { title: 'Ngày 3 · Hạ Long – Hà Nội', meals: ['Bữa sáng'], stops: [{ time: '12:00', title: 'Trả phòng' }, { time: '14:00', title: 'Xe limousine đưa về Hà Nội' }] },
      ],
      pricePerAdult: 4_590_000,
      pricePerChild: 2_390_000,
      weekendSurcharge: 450_000,
      upgrades: [
        { id: 'up_family_suite', label: 'Nâng hạng Family Suite', description: 'Suite 62 m² cho gia đình 4 người', pricePerPerson: 650_000 },
        { id: 'up_vip_seat', label: 'Ghế VIP trên du thuyền', description: 'Khu ghế tầng 2 có sundeck riêng', pricePerPerson: 400_000 },
      ],
      includes: ['2 đêm resort kèm bữa sáng', 'Du thuyền 6 tiếng kèm buffet trưa', 'Vé cáp treo khứ hồi', 'Xe limousine Hà Nội khứ hồi'],
      excludes: ['Bữa trưa, tối ngày 1 và ngày 3', 'Chi phí cá nhân'],
      surchargeNotes: ['Khởi hành thứ Sáu, thứ Bảy hoặc ngày lễ: phụ thu 450.000 ₫ mỗi người lớn', 'Trẻ dưới 5 tuổi miễn phí, ngủ chung giường bố mẹ'],
      dailyCapacity: 10,
      validFrom,
      validTo,
      depositRate: 0.3,
    },
    {
      ...comboBase,
      id: 'cb_couple_cruise',
      partnerId: PARTNER_IDS.lamKy,
      slug: 'combo-cap-doi-du-thuyen-ngu-dem',
      name: 'Combo cặp đôi: du thuyền ngủ đêm + xe limousine',
      shortDescription: 'Cabin Deluxe Balcony 2 ngày 1 đêm trên Lam Kỳ Signature và xe limousine khứ hồi Hà Nội.',
      description:
        'Combo mẫu cho cặp đôi: một đêm trên du thuyền 5 sao với cabin ban công riêng, tiệc hoàng hôn trên boong và bữa tối lãng mạn. Xe limousine đón trả tận nơi tại phố cổ Hà Nội.',
      highlights: ['Cabin ban công riêng', 'Trang trí cabin theo chủ đề', 'Xe limousine khứ hồi'],
      images: [img('cruise-sunset', 'view'), img('cabin-balcony', 'cabin'), img('cruise-night', 'view')],
      areaId: AREA_IDS.vinhHaLong,
      address: 'Cảng tàu khách quốc tế Tuần Châu, Hạ Long, Quảng Ninh',
      location: PLACES.tuanChauPort,
      cancellationPolicy: 'moderate',
      faq: [],
      featured: true,
      days: 2,
      nights: 1,
      audiences: ['couple'],
      components: [
        { kind: 'transfer', refId: 've_limo', routeId: 'rt_hn_tc', label: 'Xe limousine Hà Nội – Tuần Châu', detail: 'Khứ hồi, xe riêng cho nhóm', legs: 2 },
        { kind: 'cruise', refId: 'cb_ls_deluxe', label: 'Lam Kỳ Signature Cruise', detail: 'Cabin Deluxe Balcony, 2 ngày 1 đêm', nights: 1 },
      ],
      itinerary: [
        { title: 'Ngày 1 · Hà Nội – vịnh Hạ Long', meals: ['Bữa trưa', 'Bữa tối'], stops: [{ time: '08:00', title: 'Xe limousine đón tại phố cổ' }, { time: '12:15', title: 'Lên du thuyền, bữa trưa' }, { time: '15:00', title: 'Hang Sửng Sốt, đảo Ti Tốp' }, { time: '18:00', title: 'Tiệc hoàng hôn' }] },
        { title: 'Ngày 2 · Hang Luồn – Hà Nội', meals: ['Bữa sáng', 'Brunch'], stops: [{ time: '07:45', title: 'Kayak hang Luồn' }, { time: '11:00', title: 'Cập cảng' }, { time: '12:00', title: 'Xe limousine về Hà Nội' }] },
      ],
      pricePerAdult: 3_990_000,
      pricePerChild: 1_990_000,
      weekendSurcharge: 400_000,
      upgrades: [{ id: 'up_exec', label: 'Nâng hạng Executive Suite', description: 'Cabin 36 m², bồn tắm nhìn ra vịnh', pricePerPerson: 1_050_000 }],
      includes: ['1 đêm cabin Deluxe Balcony', 'Các bữa ăn theo chương trình', 'Vé tham quan', 'Xe limousine khứ hồi'],
      excludes: ['Đồ uống', 'Spa'],
      surchargeNotes: ['Khởi hành thứ Sáu, thứ Bảy hoặc ngày lễ: phụ thu 400.000 ₫ mỗi người lớn'],
      dailyCapacity: 6,
      validFrom,
      validTo,
      depositRate: 0.3,
    },
    {
      ...comboBase,
      id: 'cb_friends_villa',
      partnerId: PARTNER_IDS.sauDao,
      slug: 'combo-nhom-ban-villa-kayak',
      name: 'Combo nhóm bạn: villa bể bơi + kayak hang Luồn',
      shortDescription: '2 đêm villa 4 phòng ngủ có karaoke, bể bơi riêng và một buổi chèo kayak trên vịnh.',
      description:
        'Combo mẫu dành cho nhóm 8–12 bạn: hai đêm ở villa trên đồi Hùng Thắng có bể bơi, karaoke và sân BBQ, cộng một buổi sáng chèo kayak qua hang Luồn. Giá tính theo đầu người, tối thiểu 8 người lớn.',
      highlights: ['Villa bể bơi riêng, karaoke', 'Kayak hang Luồn', 'Giá theo đầu người, minh bạch'],
      images: [img('villa-pool', 'pool'), img('kayak-bay', 'activity'), img('villa-exterior', 'exterior'), img('bbq-terrace', 'facility')],
      areaId: AREA_IDS.hungThang,
      address: 'Hùng Thắng, Hạ Long, Quảng Ninh',
      location: PLACES.hungThang,
      cancellationPolicy: 'moderate',
      faq: [{ q: 'Nhóm dưới 8 người có đặt được không?', a: 'Combo áp dụng từ 8 người lớn. Nhóm nhỏ hơn vui lòng đặt riêng villa và tour kayak.' }],
      featured: true,
      days: 3,
      nights: 2,
      audiences: ['friends', 'corporate'],
      components: [
        { kind: 'stay', refId: 'un_villa_ht', label: 'Villa Đồi Thông Hùng Thắng', detail: 'Nguyên căn 4 phòng ngủ, 2 đêm', nights: 2 },
        { kind: 'activity', refId: 'pk_kayak_am', label: 'Chèo kayak hang Luồn', detail: 'Nửa ngày, có hướng dẫn viên' },
      ],
      itinerary: [
        { title: 'Ngày 1 · Nhận villa', meals: [], stops: [{ time: '14:00', title: 'Nhận villa, bơi, BBQ tối (tự túc nguyên liệu)' }] },
        { title: 'Ngày 2 · Kayak trên vịnh', meals: [], stops: [{ time: '07:30', title: 'Có mặt tại cảng Tuần Châu' }, { time: '08:00', title: 'Kayak hang Luồn' }, { time: '13:00', title: 'Tự do, karaoke tại villa' }] },
        { title: 'Ngày 3 · Trả villa', meals: [], stops: [{ time: '12:00', title: 'Trả villa' }] },
      ],
      pricePerAdult: 2_350_000,
      pricePerChild: 900_000,
      weekendSurcharge: 350_000,
      upgrades: [{ id: 'up_bbq', label: 'Set BBQ hải sản chuẩn bị sẵn', description: 'Nguyên liệu và người nướng tại villa', pricePerPerson: 450_000 }],
      includes: ['2 đêm nguyên villa', 'Kayak nửa ngày', 'Vé tham quan khu hang Luồn'],
      excludes: ['Ăn uống', 'Xe đưa đón'],
      surchargeNotes: ['Áp dụng từ 8 người lớn', 'Khởi hành thứ Sáu, thứ Bảy hoặc ngày lễ: phụ thu 350.000 ₫ mỗi người lớn'],
      dailyCapacity: 12,
      validFrom,
      validTo,
      depositRate: 0.3,
    },
    {
      ...comboBase,
      id: 'cb_lanha_explorer',
      partnerId: PARTNER_IDS.hanhTrinh,
      slug: 'combo-kham-pha-lan-ha-cat-ba',
      name: 'Combo khám phá: khách sạn Hòn Gai + tour Cát Bà – Lan Hạ + ẩm thực',
      shortDescription: '2 đêm khách sạn trung tâm Hòn Gai, tour Cát Bà – Lan Hạ trọn ngày và tour ẩm thực buổi tối.',
      description:
        'Combo mẫu cho khách thích khám phá: ở trung tâm Hòn Gai gần phố ẩm thực, một ngày sang Cát Bà và vịnh Lan Hạ, một buổi tối đi ăn cùng hướng dẫn viên địa phương.',
      highlights: ['Tour Cát Bà – Lan Hạ', 'Tour ẩm thực buổi tối', 'Khách sạn trung tâm'],
      images: [img('cat-ba-islands', 'view'), img('hon-gai', 'view'), img('seafood-plate', 'activity')],
      areaId: AREA_IDS.honGai,
      address: 'Hòn Gai, Hạ Long, Quảng Ninh',
      location: PLACES.honGai,
      cancellationPolicy: 'moderate',
      faq: [],
      featured: false,
      days: 3,
      nights: 2,
      audiences: ['couple', 'friends'],
      components: [
        { kind: 'stay', refId: 'un_hg_deluxe', label: 'Hòn Gai City Hotel', detail: 'Deluxe hướng vịnh Cửa Lục, 2 đêm, kèm bữa sáng', nights: 2 },
        { kind: 'activity', refId: 'pk_catba_day', label: 'Tour Cát Bà – vịnh Lan Hạ', detail: 'Trọn ngày, bữa trưa hải sản' },
        { kind: 'activity', refId: 'pk_food_eve', label: 'Tour ẩm thực Hòn Gai', detail: 'Buổi tối, 6 món đặc sản' },
      ],
      itinerary: [
        { title: 'Ngày 1 · Nhận phòng – ẩm thực', meals: ['Bữa tối (tour ẩm thực)'], stops: [{ time: '14:00', title: 'Nhận phòng' }, { time: '17:30', title: 'Tour ẩm thực Hòn Gai' }] },
        { title: 'Ngày 2 · Cát Bà – Lan Hạ', meals: ['Bữa sáng', 'Bữa trưa'], stops: [{ time: '07:30', title: 'Có mặt tại cảng Tuần Châu' }, { time: '08:00', title: 'Tour Cát Bà – Lan Hạ trọn ngày' }] },
        { title: 'Ngày 3 · Trả phòng', meals: ['Bữa sáng'], stops: [{ time: '12:00', title: 'Trả phòng' }] },
      ],
      pricePerAdult: 3_150_000,
      pricePerChild: 1_450_000,
      weekendSurcharge: 300_000,
      upgrades: [],
      includes: ['2 đêm khách sạn kèm bữa sáng', 'Tour Cát Bà – Lan Hạ', 'Tour ẩm thực buổi tối'],
      excludes: ['Xe đưa đón Hà Nội', 'Chi phí cá nhân'],
      surchargeNotes: ['Khởi hành thứ Sáu, thứ Bảy hoặc ngày lễ: phụ thu 300.000 ₫ mỗi người lớn'],
      dailyCapacity: 8,
      validFrom,
      validTo,
      depositRate: null,
    },
  ];
}
