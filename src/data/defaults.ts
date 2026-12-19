import type { AddonService, Amenity, SystemSetting, TransferPlace, Vertical } from '@/types/models';

export const DEFAULT_SETTINGS: SystemSetting = {
  id: 'system',
  siteName: 'Booking Hạ Long',
  slogan: 'Khám phá kỳ quan, tận hưởng từng khoảnh khắc',
  currency: 'VND',
  serviceFeeRate: 0.03,
  taxRate: 0.08,
  defaultDepositRate: 0.3,
  defaultCommissionRate: 0.12,
  holdMinutes: 30,
  holidays: [
    '2026-01-01', '2026-02-16', '2026-02-17', '2026-02-18', '2026-02-19', '2026-02-20', '2026-04-26', '2026-04-30', '2026-05-01', '2026-09-01', '2026-09-02',
    '2026-12-24', '2026-12-31', '2027-01-01', '2027-02-05', '2027-02-06', '2027-02-07', '2027-02-08', '2027-02-09', '2027-04-16', '2027-04-30', '2027-05-01', '2027-09-02',
  ],
  peakSeasons: [{ name: 'Cao điểm hè', start: '06-01', end: '08-25' }],
  cancellation: {
    flexible: { label: 'Huỷ linh hoạt', freeBeforeDays: 2, refundPercentAfter: 0.5 },
    moderate: { label: 'Huỷ có điều kiện', freeBeforeDays: 7, refundPercentAfter: 0.3 },
    strict: { label: 'Huỷ nghiêm ngặt', freeBeforeDays: 14, refundPercentAfter: 0 },
    non_refundable: { label: 'Không hoàn huỷ', freeBeforeDays: 9999, refundPercentAfter: 0 },
  },
  paymentMethods: { bank_transfer: true, online: true, pay_later: true },
  bank: { bankName: '', bankBin: '', accountNumber: '', accountName: '', branch: '' },
  demoMode: true,
  seo: {
    title: 'Booking Hạ Long – Du thuyền, khách sạn, villa và tour Vịnh Hạ Long',
    description:
      'Đặt du thuyền Vịnh Hạ Long, Lan Hạ, khách sạn Bãi Cháy, villa Tuần Châu, tour và vé vui chơi với giá hiển thị minh bạch và đội ngũ tư vấn địa phương.',
    keywords: 'du thuyền hạ long, khách sạn hạ long, villa hạ long, tour hạ long, vé sun world hạ long, combo hạ long',
    ogImage: 'og-image.jpg',
  },
  updatedAt: '2026-12-01T00:00:00.000Z',
};

export const AMENITIES: Amenity[] = [
  { code: 'wifi', name: 'Wi-Fi miễn phí', icon: 'Wifi', group: 'general' },
  { code: 'parking', name: 'Chỗ đỗ xe', icon: 'SquareParking', group: 'general' },
  { code: 'reception', name: 'Lễ tân 24/7', icon: 'ConciergeBell', group: 'service' },
  { code: 'elevator', name: 'Thang máy', icon: 'ArrowUpDown', group: 'general' },
  { code: 'ac', name: 'Điều hoà', icon: 'AirVent', group: 'room' },
  { code: 'tv', name: 'TV màn hình phẳng', icon: 'Tv', group: 'room' },
  { code: 'minibar', name: 'Minibar', icon: 'Wine', group: 'room' },
  { code: 'bathtub', name: 'Bồn tắm', icon: 'Bath', group: 'room' },
  { code: 'balcony', name: 'Ban công', icon: 'DoorOpen', group: 'room' },
  { code: 'seaview', name: 'View biển', icon: 'Waves', group: 'room' },
  { code: 'kitchen', name: 'Bếp riêng', icon: 'CookingPot', group: 'room' },
  { code: 'pool', name: 'Hồ bơi ngoài trời', icon: 'WavesLadder', group: 'pool' },
  { code: 'indoor_pool', name: 'Hồ bơi trong nhà', icon: 'WavesLadder', group: 'pool' },
  { code: 'private_pool', name: 'Bể bơi riêng', icon: 'WavesLadder', group: 'pool' },
  { code: 'restaurant', name: 'Nhà hàng', icon: 'UtensilsCrossed', group: 'food' },
  { code: 'bar', name: 'Quầy bar', icon: 'Martini', group: 'food' },
  { code: 'breakfast', name: 'Bữa sáng', icon: 'Coffee', group: 'food' },
  { code: 'bbq', name: 'Khu BBQ', icon: 'Flame', group: 'outdoor' },
  { code: 'garden', name: 'Sân vườn', icon: 'Trees', group: 'outdoor' },
  { code: 'beach', name: 'Bãi biển riêng', icon: 'Umbrella', group: 'outdoor' },
  { code: 'spa', name: 'Spa', icon: 'Flower2', group: 'wellness' },
  { code: 'gym', name: 'Phòng gym', icon: 'Dumbbell', group: 'wellness' },
  { code: 'sauna', name: 'Xông hơi', icon: 'ThermometerSun', group: 'wellness' },
  { code: 'kids_club', name: 'Khu vui chơi trẻ em', icon: 'Blocks', group: 'family' },
  { code: 'karaoke', name: 'Karaoke', icon: 'Mic2', group: 'family' },
  { code: 'shuttle', name: 'Xe đưa đón', icon: 'Bus', group: 'service' },
  { code: 'laundry', name: 'Giặt là', icon: 'Shirt', group: 'service' },
  { code: 'luggage', name: 'Giữ hành lý', icon: 'Luggage', group: 'service' },
  { code: 'sundeck', name: 'Sundeck', icon: 'Sun', group: 'cruise' },
  { code: 'jacuzzi', name: 'Jacuzzi', icon: 'Bath', group: 'cruise' },
  { code: 'kayak', name: 'Kayak', icon: 'Sailboat', group: 'cruise' },
];

export const AMENITY_GROUP_LABEL: Record<Amenity['group'], string> = {
  general: 'Tiện ích chung',
  room: 'Trong phòng',
  pool: 'Hồ bơi',
  food: 'Ẩm thực',
  wellness: 'Spa & sức khoẻ',
  service: 'Dịch vụ',
  outdoor: 'Ngoài trời',
  family: 'Gia đình & giải trí',
  cruise: 'Trên du thuyền',
};

export const PLATFORM_ADDONS: Omit<AddonService, 'createdAt' | 'updatedAt'>[] = [
  { id: 'ad_transfer_hn', kinds: ['stay', 'cruise', 'combo'], parentId: null, name: 'Xe đưa đón Hà Nội – Hạ Long', description: 'Xe limousine 1 chiều, đón tại phố cổ Hà Nội', price: 300_000, unit: 'per_person', icon: 'Bus', active: true },
  { id: 'ad_extra_bed', kinds: ['stay'], parentId: null, name: 'Giường phụ', description: 'Kê thêm giường phụ, đã gồm bữa sáng cho 1 người', price: 450_000, unit: 'per_night', icon: 'BedSingle', active: true },
  { id: 'ad_dinner', kinds: ['stay', 'combo'], parentId: null, name: 'Bữa tối hải sản', description: 'Set hải sản Quảng Ninh tại nhà hàng đối tác', price: 550_000, unit: 'per_person', icon: 'UtensilsCrossed', active: true },
  { id: 'ad_late_checkout', kinds: ['stay'], parentId: null, name: 'Trả phòng muộn đến 16:00', description: 'Tuỳ tình trạng phòng, sẽ được xác nhận trước ngày đến', price: 350_000, unit: 'per_booking', icon: 'Clock', active: true },
  { id: 'ad_decor', kinds: ['stay', 'cruise'], parentId: null, name: 'Trang trí kỷ niệm', description: 'Hoa tươi, bánh nhỏ và thiệp cho dịp đặc biệt', price: 600_000, unit: 'per_booking', icon: 'Gift', active: true },
  { id: 'ad_insurance', kinds: ['activity', 'cruise', 'combo'], parentId: null, name: 'Bảo hiểm du lịch', description: 'Bảo hiểm tai nạn trong thời gian sử dụng dịch vụ', price: 40_000, unit: 'per_person', icon: 'ShieldCheck', active: true },
  { id: 'ad_bbq_villa', kinds: ['stay'], parentId: null, name: 'Set BBQ tại villa', description: 'Nguyên liệu nướng cho 6–8 người, kèm than và dụng cụ', price: 1_800_000, unit: 'per_booking', icon: 'Flame', active: true },
];

export const TRANSFER_PLACES: TransferPlace[] = [
  { id: 'hanoi', name: 'Phố cổ Hà Nội', kind: 'city' },
  { id: 'noi-bai', name: 'Sân bay Nội Bài', kind: 'airport' },
  { id: 'van-don', name: 'Sân bay Vân Đồn', kind: 'airport' },
  { id: 'bai-chay', name: 'Bãi Cháy', kind: 'ward' },
  { id: 'tuan-chau', name: 'Cảng Tuần Châu', kind: 'port' },
  { id: 'hon-gai', name: 'Hòn Gai', kind: 'ward' },
  { id: 'hung-thang', name: 'Hùng Thắng', kind: 'ward' },
  { id: 'hai-phong', name: 'Trung tâm Hải Phòng', kind: 'city' },
];

/* ============================== CMS ============================== */

export interface HeroContent {
  eyebrow: string;
  title: string;
  subtitle: string;
  image: string;
  videoUrl: string;
}

export interface ContactContent {
  hotline: string;
  hotlineDisplay: string;
  email: string;
  zalo: string;
  messenger: string;
  address: string;
  workingHours: string;
  mapLat: number;
  mapLng: number;
}

export interface CompanyContent {
  legalName: string;
  taxCode: string;
  license: string;
  address: string;
  /** Logo chứng nhận đã xác minh (URL). Rỗng = không hiển thị. */
  certifications: { label: string; image: string; url: string }[];
  socials: { kind: 'facebook' | 'instagram' | 'youtube' | 'tiktok'; url: string }[];
}

export type HomeSectionKey =
  | 'trust'
  | 'discover'
  | 'offers'
  | 'cruises'
  | 'hotels'
  | 'signature'
  | 'villas'
  | 'activities'
  | 'areas'
  | 'reviews'
  | 'journal'
  | 'consult';

export interface HomeSection {
  key: HomeSectionKey;
  enabled: boolean;
  eyebrow?: string;
  title: string;
  subtitle: string;
}

export interface TrustItem {
  icon: string;
  title: string;
  text: string;
}

export interface DiscoverTile {
  title: string;
  text: string;
  image: string;
  link: string;
}

export interface SignatureContent {
  eyebrow: string;
  title: string;
  text: string;
  image: string;
  ctaLabel: string;
  ctaLink: string;
}

export interface AboutContent {
  title: string;
  intro: string;
  heroImage: string;
  story: { title: string; text: string; image: string }[];
  values: { title: string; text: string }[];
}

export interface CmsShape {
  hero: HeroContent;
  contact: ContactContent;
  company: CompanyContent;
  homeSections: HomeSection[];
  trust: TrustItem[];
  discover: DiscoverTile[];
  signature: SignatureContent;
  about: AboutContent;
  faq: { group: string; q: string; a: string }[];
  policies: Record<'privacy' | 'terms' | 'payment' | 'cancellation', { title: string; updated: string; body: string }>;
  footerAbout: string;
  /** Danh sách id sản phẩm được ghim nổi bật trên trang chủ theo ngành hàng (rỗng = tự động theo cờ featured) */
  pinned: Partial<Record<Vertical, string[]>>;
}

export const DEFAULT_CMS: CmsShape = {
  hero: {
    eyebrow: 'Booking Hạ Long',
    title: 'Chạm vào vẻ đẹp\ncủa kỳ quan',
    subtitle: 'Tìm kiếm kỳ nghỉ lý tưởng giữa lòng Vịnh Hạ Long.',
    image: 'hero-bay',
    videoUrl: '',
  },
  contact: {
    hotline: '0900000000',
    hotlineDisplay: '0900 000 000',
    email: 'hotro@bookinghalong.demo',
    zalo: '0900000000',
    messenger: '',
    address: 'Đường Hạ Long, phường Bãi Cháy, TP. Hạ Long, Quảng Ninh',
    workingHours: '7:30 – 22:00 hằng ngày',
    mapLat: 20.9561,
    mapLng: 107.0465,
  },
  company: {
    legalName: 'Booking Hạ Long (dữ liệu mẫu – cập nhật trong Quản trị › Cấu hình)',
    taxCode: '',
    license: '',
    address: '',
    certifications: [],
    socials: [],
  },
  homeSections: [
    { key: 'trust', enabled: true, title: 'Cam kết dịch vụ', subtitle: '' },
    { key: 'discover', enabled: true, title: 'Một Hạ Long, muôn trải nghiệm', subtitle: 'Từ những đêm ngủ giữa vịnh đến buổi sáng chèo kayak qua hang Sáng – hang Tối, chọn cách bạn muốn gặp kỳ quan.' },
    { key: 'offers', enabled: true, title: 'Ưu đãi cho kỳ nghỉ sắp tới', subtitle: 'Chương trình đang áp dụng, cập nhật theo từng mùa.' },
    { key: 'cruises', enabled: true, eyebrow: 'Du thuyền', title: 'Thức giấc giữa lòng di sản', subtitle: 'Khám phá những hành trình du thuyền trên vịnh.' },
    { key: 'hotels', enabled: true, eyebrow: 'Khách sạn & Resort', title: 'Những điểm nghỉ dưỡng đáng nhớ', subtitle: 'Khách sạn ven biển Bãi Cháy, resort trên đảo Tuần Châu và lựa chọn cho gia đình.' },
    { key: 'signature', enabled: true, title: 'Signature Collection', subtitle: '' },
    { key: 'villas', enabled: true, eyebrow: 'Villa & Homestay', title: 'Không gian riêng cho những người thân yêu', subtitle: 'Nguyên căn cho gia đình và nhóm bạn, có bể bơi, khu BBQ và bếp riêng.' },
    { key: 'activities', enabled: true, eyebrow: 'Tour & Vé', title: 'Chơi gì ở Hạ Long?', subtitle: 'Vé vui chơi, tham quan vịnh, kayak và những trải nghiệm địa phương.' },
    { key: 'areas', enabled: true, eyebrow: 'Khu vực', title: 'Chọn nơi bạn muốn đến', subtitle: 'Mỗi khu vực một nhịp sống, chọn nơi phù hợp với chuyến đi.' },
    { key: 'reviews', enabled: true, title: 'Những chuyến đi được kể lại', subtitle: 'Đánh giá từ khách đã hoàn thành chuyến đi qua Booking Hạ Long.' },
    { key: 'journal', enabled: true, eyebrow: 'Cẩm nang', title: 'Cảm hứng cho hành trình của bạn', subtitle: '' },
    { key: 'consult', enabled: true, title: 'Bạn cần một hành trình riêng?', subtitle: 'Chia sẻ mong muốn của bạn để được tư vấn lịch trình phù hợp.' },
  ],
  trust: [
    { icon: 'MapPinned', title: 'Tư vấn bởi người địa phương', text: 'Đội ngũ sống và làm việc tại Hạ Long' },
    { icon: 'ReceiptText', title: 'Giá hiển thị minh bạch', text: 'Thuế, phí và phụ thu ghi rõ trước khi đặt' },
    { icon: 'Headset', title: 'Hỗ trợ trong suốt chuyến đi', text: 'Hotline và Zalo từ 7:30 đến 22:00' },
    { icon: 'CreditCard', title: 'Thanh toán thuận tiện', text: 'Chuyển khoản, QR hoặc đặt cọc trước' },
  ],
  discover: [
    { title: 'Du thuyền trên vịnh', text: 'Ngủ đêm giữa hàng nghìn đảo đá', image: 'cruise-bay', link: '/du-thuyen' },
    { title: 'Nghỉ dưỡng ven biển', text: 'Khách sạn và resort Bãi Cháy, Tuần Châu', image: 'bai-chay-beach', link: '/khach-san' },
    { title: 'Villa riêng tư', text: 'Nguyên căn cho gia đình, nhóm bạn', image: 'villa-pool', link: '/villa' },
    { title: 'Vui chơi giải trí', text: 'Cáp treo, vòng quay, công viên', image: 'sun-world-park', link: '/tour?loai=park' },
    { title: 'Khám phá địa phương', text: 'Làng chài, hang động, ẩm thực', image: 'floating-village', link: '/tour?loai=local_tour' },
  ],
  signature: {
    eyebrow: 'Signature Collection',
    title: 'Một đêm giữa những kỳ quan',
    text: 'Khi những chiếc tàu ngày đã về bến, vịnh trở lại tĩnh lặng. Bữa tối trên boong dưới ánh hoàng hôn, buổi sáng chèo kayak qua mặt nước phẳng lặng và tách cà phê đầu ngày giữa núi đá vôi.',
    image: 'cruise-sunset',
    ctaLabel: 'Khám phá bộ sưu tập',
    ctaLink: '/du-thuyen?loai=overnight',
  },
  about: {
    title: 'Người địa phương, kể chuyện vịnh theo cách của mình',
    intro:
      'Booking Hạ Long là nền tảng đặt dịch vụ du lịch tập trung vào Vịnh Hạ Long và vùng lân cận. Chúng tôi chọn lọc du thuyền, nơi lưu trú và trải nghiệm, hiển thị giá rõ ràng và đồng hành cùng khách từ lúc lên kế hoạch đến khi trở về.',
    heroImage: 'ti-top-panorama',
    story: [
      { title: 'Chọn lọc từ thực tế', text: 'Mỗi du thuyền, khách sạn hay tour đều được đội ngũ trải nghiệm hoặc kiểm tra thông tin trước khi mở bán. Những gì có trên trang là những gì khách nhận được.', image: 'cruise-deck' },
      { title: 'Hiểu vịnh theo mùa', text: 'Mùa hè trời trong, biển êm; mùa đông sương mờ phủ đảo đá. Chúng tôi tư vấn tuyến vịnh, thời điểm và hành trình phù hợp với từng nhóm khách.', image: 'kayak-bay' },
      { title: 'Minh bạch trong từng khoản', text: 'Giá phòng, phụ thu, thuế phí và chính sách huỷ được hiển thị trước khi khách xác nhận. Đơn hàng, thanh toán và voucher đều tra cứu được bất cứ lúc nào.', image: 'bai-chay-bridge' },
    ],
    values: [
      { title: 'Rõ ràng', text: 'Không phí ẩn, không ép mua thêm.' },
      { title: 'Tận tâm', text: 'Hỗ trợ trước, trong và sau chuyến đi.' },
      { title: 'Tôn trọng di sản', text: 'Ưu tiên đối tác vận hành có trách nhiệm với môi trường vịnh.' },
    ],
  },
  faq: [
    { group: 'Đặt dịch vụ', q: 'Tôi có cần đăng nhập để đặt dịch vụ không?', a: 'Không bắt buộc. Bạn có thể đặt với tư cách khách và tra cứu đơn bằng mã đơn kèm email hoặc số điện thoại. Đăng nhập giúp lưu đơn, yêu thích và đặt lại nhanh hơn.' },
    { group: 'Đặt dịch vụ', q: 'Khi nào đơn của tôi được xác nhận?', a: 'Đơn được gửi tới nhà cung cấp ngay khi tạo. Phần lớn đơn được xác nhận trong vòng 2 giờ làm việc; vé có nhãn "Xác nhận ngay" được xác nhận tự động khi thanh toán.' },
    { group: 'Thanh toán', q: 'Tôi có thể thanh toán bằng những cách nào?', a: 'Chuyển khoản hoặc quét QR ngân hàng, thanh toán trực tuyến và một số dịch vụ cho phép thanh toán sau tại nơi sử dụng. Với villa, du thuyền và combo bạn có thể chọn đặt cọc trước.' },
    { group: 'Thanh toán', q: 'Chỗ của tôi được giữ trong bao lâu?', a: 'Đơn chưa thanh toán được giữ chỗ trong thời gian hiển thị ở trang thanh toán (mặc định 30 phút). Hết thời gian, đơn tự huỷ và chỗ được mở bán lại.' },
    { group: 'Huỷ & đổi', q: 'Tôi huỷ đơn thì được hoàn bao nhiêu?', a: 'Tuỳ chính sách của từng dịch vụ, hiển thị ở trang sản phẩm và trong đơn. Trang chi tiết đơn cho biết trước số tiền hoàn nếu huỷ ở thời điểm hiện tại.' },
    { group: 'Huỷ & đổi', q: 'Thời tiết xấu, du thuyền không chạy thì sao?', a: 'Khi Cảng vụ không cấp phép rời bến vì thời tiết, đơn du thuyền được đổi ngày miễn phí hoặc hoàn 100% số tiền đã thanh toán.' },
    { group: 'Du thuyền', q: 'Nên chọn du thuyền trong ngày hay ngủ đêm?', a: 'Du thuyền trong ngày phù hợp khi bạn có ít thời gian. Ngủ đêm cho trải nghiệm trọn vẹn hơn: hoàng hôn, câu mực đêm, bình minh trên vịnh và những điểm tham quan ít tàu ngày ghé.' },
    { group: 'Du thuyền', q: 'Trẻ em đi du thuyền tính giá như thế nào?', a: 'Trẻ dưới 5 tuổi thường được miễn phí khi ngủ chung giường với bố mẹ; trẻ 5–11 tuổi tính giá trẻ em. Chính sách cụ thể của từng du thuyền nằm trong mục Thông tin quan trọng.' },
  ],
  policies: {
    privacy: { title: 'Chính sách bảo mật', updated: '2026-12-01', body: '## Thông tin chúng tôi thu thập\nHọ tên, số điện thoại, email và thông tin cần thiết để nhà cung cấp phục vụ bạn (ví dụ: danh sách khách lên du thuyền theo quy định của Cảng vụ).\n\n## Mục đích sử dụng\n- Xử lý và xác nhận đơn đặt dịch vụ.\n- Liên hệ hỗ trợ trước và trong chuyến đi.\n- Gửi thông tin ưu đãi khi bạn đồng ý.\n\n## Chia sẻ thông tin\nThông tin chỉ được chia sẻ với nhà cung cấp dịch vụ trong đơn của bạn và đơn vị thanh toán. Chúng tôi không bán dữ liệu cá nhân.\n\n## Quyền của bạn\nBạn có thể yêu cầu xem, sửa hoặc xoá dữ liệu cá nhân qua trang Liên hệ.' },
    terms: { title: 'Điều khoản sử dụng', updated: '2026-12-01', body: '## Phạm vi\nBooking Hạ Long là nền tảng trung gian kết nối khách hàng với các nhà cung cấp dịch vụ du lịch.\n\n## Đặt dịch vụ\nĐơn được coi là thành công khi có trạng thái "Đã xác nhận". Giá và tình trạng còn chỗ được kiểm tra lại khi tạo đơn.\n\n## Trách nhiệm\nNhà cung cấp chịu trách nhiệm về chất lượng dịch vụ. Booking Hạ Long hỗ trợ khách giải quyết khiếu nại phát sinh.' },
    payment: { title: 'Chính sách thanh toán', updated: '2026-12-01', body: '## Phương thức\n- Chuyển khoản / QR ngân hàng: đơn được cập nhật sau khi bộ phận kế toán xác nhận đã nhận tiền.\n- Thanh toán trực tuyến.\n- Thanh toán sau tại nơi sử dụng (với dịch vụ cho phép).\n\n## Đặt cọc\nVilla, du thuyền và combo có thể đặt cọc theo tỷ lệ ghi trên trang sản phẩm. Phần còn lại thanh toán trước ngày sử dụng.\n\n## Thời hạn giữ chỗ\nĐơn chưa thanh toán được giữ trong thời gian hiển thị ở trang thanh toán.' },
    cancellation: { title: 'Chính sách huỷ', updated: '2026-12-01', body: '## Các mức chính sách\n- Huỷ linh hoạt: miễn phí trước 2 ngày; sau đó hoàn 50% số đã thanh toán.\n- Huỷ có điều kiện: miễn phí trước 7 ngày; sau đó hoàn 30%.\n- Huỷ nghiêm ngặt: miễn phí trước 14 ngày; sau đó không hoàn.\n- Không hoàn huỷ: không hoàn tiền.\n\n## Thời tiết\nDu thuyền không được phép rời bến do thời tiết: đổi ngày miễn phí hoặc hoàn 100%.\n\n## Thời gian hoàn tiền\n5–7 ngày làm việc kể từ khi yêu cầu được duyệt.' },
  },
  footerAbout: 'Nền tảng đặt du thuyền, nơi lưu trú và trải nghiệm tại Vịnh Hạ Long, do người địa phương tư vấn.',
  pinned: {},
};

export type CmsKey = keyof CmsShape;
export type CmsValue<K extends CmsKey> = CmsShape[K];
