/**
 * DATA MODEL – BOOKING HẠ LONG
 * Dùng chung cho website khách, kênh đối tác và trang quản trị.
 * Ánh xạ 1-1 sang bảng SQL ở giai đoạn backend:
 * - id: string => NVARCHAR(64) PRIMARY KEY
 * - Ngày giờ: ISO 8601 => DATETIME2; ngày sử dụng 'yyyy-MM-dd' => DATE
 * - Tiền: số nguyên VND => BIGINT
 */

export type ID = string;
export type ISODate = string;
export type ISODateTime = string;

export interface BaseEntity {
  id: ID;
  createdAt: ISODateTime;
  updatedAt: ISODateTime;
  createdBy?: ID | null;
}

/* ============================ AUTH ============================ */
export type RoleCode = 'guest' | 'customer' | 'partner' | 'staff' | 'admin';

export type PermissionCode =
  | 'booking:create'
  | 'booking:view:own'
  | 'booking:manage:partner'
  | 'booking:manage:all'
  | 'catalog:manage:partner'
  | 'catalog:manage:all'
  | 'inventory:manage'
  | 'promotion:manage'
  | 'review:create'
  | 'review:reply'
  | 'review:moderate'
  | 'payment:verify'
  | 'user:manage'
  | 'partner:approve'
  | 'service:moderate'
  | 'finance:view:partner'
  | 'finance:manage'
  | 'content:manage'
  | 'lead:manage'
  | 'settings:manage'
  | 'audit:view'
  | 'data:backup';

export interface Role {
  id: RoleCode;
  name: string;
  description: string;
  permissions: PermissionCode[];
}

export interface User extends BaseEntity {
  email: string;
  /** Băm SHA-256 phía client – chỉ dùng cho bản chạy trình duyệt; backend sẽ dùng Argon2/bcrypt. */
  passwordHash: string;
  fullName: string;
  phone: string;
  role: RoleCode;
  status: 'active' | 'locked';
  partnerId?: ID | null;
  nationality?: string;
  birthday?: ISODate | null;
  lastLoginAt?: ISODateTime | null;
  isDemo: boolean;
}

export interface Customer extends BaseEntity {
  userId: ID | null;
  fullName: string;
  email: string;
  phone: string;
  city: string;
  note?: string;
  status: 'active' | 'inactive';
}

export interface PasswordReset extends BaseEntity {
  userId: ID;
  codeHash: string;
  expiresAt: ISODateTime;
  usedAt?: ISODateTime | null;
  attempts: number;
}

export type PartnerStatus = 'pending' | 'approved' | 'rejected' | 'suspended';

/** Nhóm sản phẩm ở tầng nghiệp vụ (tồn kho, giá, booking). */
export type ServiceKind = 'stay' | 'cruise' | 'activity' | 'combo' | 'transfer';

/** Ngành hàng hiển thị cho khách (menu, tìm kiếm, URL). */
export type Vertical = 'hotel' | 'villa' | 'cruise' | 'tour' | 'combo' | 'transfer';

export interface Partner extends BaseEntity {
  ownerUserId: ID | null;
  businessName: string;
  contactName: string;
  email: string;
  phone: string;
  address: string;
  taxCode: string;
  verticals: Vertical[];
  status: PartnerStatus;
  commissionRate: number;
  rejectReason?: string | null;
  description: string;
  bankInfoMasked: string;
}

/* ========================= COMMON ========================= */
export type ModerationStatus = 'draft' | 'pending' | 'approved' | 'rejected' | 'hidden';
export type CancellationPolicy = 'flexible' | 'moderate' | 'strict' | 'non_refundable';
export type PublishStatus = 'active' | 'inactive';

export interface GeoPoint {
  lat: number;
  lng: number;
  /** true = toạ độ gần đúng (dữ liệu mẫu), không phải vị trí đã xác minh */
  approximate: boolean;
}

export type ImageTag = 'exterior' | 'room' | 'pool' | 'restaurant' | 'facility' | 'view' | 'activity' | 'cabin' | 'deck' | 'vehicle' | 'other';

/** Ảnh: `src` là id ảnh trong thư viện (src/data/photos.ts) hoặc URL tuyệt đối do CMS cung cấp. */
export interface ImageRef {
  src: string;
  alt: string;
  tag?: ImageTag;
  caption?: string;
}

export interface FaqItem {
  q: string;
  a: string;
}

export interface NearbyPlace {
  name: string;
  distanceKm: number;
  kind: 'attraction' | 'beach' | 'transport' | 'food' | 'shopping';
}

interface Listing extends BaseEntity {
  partnerId: ID;
  slug: string;
  name: string;
  shortDescription: string;
  description: string;
  highlights: string[];
  images: ImageRef[];
  areaId: ID;
  address: string;
  location: GeoPoint;
  cancellationPolicy: CancellationPolicy;
  faq: FaqItem[];
  status: PublishStatus;
  moderation: ModerationStatus;
  featured: boolean;
  ratingAvg: number;
  ratingCount: number;
  seo?: SeoMeta;
  isDemo: boolean;
}

export interface SeoMeta {
  title?: string;
  description?: string;
  ogImage?: string;
  noindex?: boolean;
}

/* ========================= AREA ========================= */
export interface Area extends BaseEntity {
  slug: string;
  name: string;
  kind: 'ward' | 'bay' | 'island';
  shortDescription: string;
  description: string;
  highlights: string[];
  cover: ImageRef;
  location: GeoPoint;
  sortOrder: number;
  status: 'published' | 'hidden';
}

/* ========================= STAY (khách sạn, resort, villa, homestay) ========================= */
export type PropertyType = 'hotel' | 'resort' | 'homestay' | 'villa' | 'apartment';

export interface Amenity {
  code: string;
  name: string;
  icon: string;
  group: 'general' | 'room' | 'pool' | 'food' | 'wellness' | 'service' | 'outdoor' | 'family' | 'cruise';
}

export interface StayPolicies {
  children: string;
  extraBed: string;
  pets: string;
  smoking: string;
  quietHours?: string;
  deposit?: string;
  rules: string[];
}

export interface Property extends Listing {
  vertical: 'hotel' | 'villa';
  type: PropertyType;
  /** 0 = không xếp hạng sao */
  stars: number;
  amenityCodes: string[];
  seaView: boolean;
  familyFriendly: boolean;
  nearAttractions: boolean;
  checkInTime: string;
  checkOutTime: string;
  policies: StayPolicies;
  nearby: NearbyPlace[];
  /* --- Chỉ villa / homestay nguyên căn --- */
  bedrooms?: number;
  beds?: number;
  bathrooms?: number;
  areaM2?: number;
  stdGuests?: number;
  maxGuests?: number;
  layout?: string[];
  /** Tỷ lệ đặt cọc (0..1). Không có => dùng cấu hình hệ thống. */
  depositRate?: number | null;
}

/** Gói giá của một loại phòng / cabin. */
export interface RatePlan {
  id: string;
  name: string;
  breakfast: boolean;
  /** Chính sách huỷ của gói; null = theo cơ sở. */
  cancellationPolicy: CancellationPolicy | null;
  payment: 'prepay' | 'pay_later';
  /** Chênh lệch giá mỗi đêm mỗi phòng (VND, có thể âm). */
  priceDelta: number;
}

/**
 * Đơn vị lưu kho theo đêm: loại phòng khách sạn, căn villa, hạng cabin du thuyền.
 * Tồn mỗi đêm = totalUnits + điều chỉnh − khoá − số đơn vị đang được giữ.
 */
export interface Unit extends BaseEntity {
  parentKind: 'property' | 'cruise';
  parentId: ID;
  partnerId: ID;
  name: string;
  description: string;
  areaM2: number;
  bedType: string;
  view: string;
  balcony: boolean;
  stdAdults: number;
  maxAdults: number;
  maxChildren: number;
  /** Phụ thu mỗi người lớn vượt tiêu chuẩn / đêm */
  extraAdultFee: number;
  /** Phụ thu mỗi trẻ em / đêm (ăn sáng, giường phụ…) */
  extraChildFee: number;
  amenityCodes: string[];
  images: ImageRef[];
  totalUnits: number;
  basePrice: number;
  weekendPrice: number;
  holidayPrice: number;
  peakPrice: number;
  ratePlans: RatePlan[];
  sortOrder: number;
  status: PublishStatus;
}

/** Ghi đè tồn / giá theo ngày cho một Unit hoặc một gói vé (khi có slot). */
export interface InventoryOverride extends BaseEntity {
  targetKind: 'unit' | 'package' | 'combo' | 'vehicle';
  targetId: ID;
  parentId: ID;
  date: ISODate;
  /** Khung giờ (gói vé). Rỗng = cả ngày. */
  slot?: string | null;
  blocked: number;
  adjustment: number;
  stopSell: boolean;
  priceOverride?: number | null;
  note?: string;
}

export interface SeasonRate extends BaseEntity {
  parentId: ID;
  unitId: ID | null;
  name: string;
  kind: 'peak' | 'holiday';
  startDate: ISODate;
  endDate: ISODate;
  active: boolean;
}

/* ========================= CRUISE ========================= */
export type CruiseRoute = 'ha-long' | 'lan-ha' | 'bai-tu-long';
export type CruiseActivity = 'kayak' | 'cave' | 'swimming' | 'sundeck' | 'pool' | 'spa' | 'cooking' | 'squid_fishing' | 'taichi' | 'sunset_party' | 'fishing_village' | 'bamboo_boat' | 'island_hike';

export interface ItineraryStop {
  time: string;
  title: string;
  description?: string;
  place?: string;
  meal?: 'breakfast' | 'brunch' | 'lunch' | 'dinner' | 'snack' | null;
}

export interface ItineraryDay {
  title: string;
  stops: ItineraryStop[];
  meals: string[];
  note?: string;
  image?: ImageRef;
}

export interface Itinerary {
  code: 'day' | '2d1n' | '3d2n';
  label: string;
  nights: 0 | 1 | 2;
  durationHours?: number;
  summary: string;
  days: ItineraryDay[];
}

export interface CruiseInfo {
  pickup: string;
  checkIn: string;
  children: string;
  surcharge: string;
  weather: string;
  notes: string[];
}

export interface Cruise extends Listing {
  type: 'overnight' | 'day';
  stars: number;
  route: CruiseRoute;
  port: string;
  launchedYear?: number | null;
  capacity: number;
  /** Du thuyền thuê riêng nguyên tàu */
  privateCharter: boolean;
  amenityCodes: string[];
  activities: CruiseActivity[];
  includes: string[];
  excludes: string[];
  info: CruiseInfo;
  itineraries: Itinerary[];
  depositRate?: number | null;
}

/* ========================= ACTIVITY (tour, vé) + gói vé ========================= */
export type ActivityCategory = 'park' | 'bay_tour' | 'kayak' | 'food' | 'local_tour' | 'outdoor' | 'show' | 'cable_car';

export interface Activity extends Listing {
  type: 'tour' | 'ticket';
  category: ActivityCategory;
  durationLabel: string;
  durationHours: number;
  meetingPoint: string;
  includes: string[];
  excludes: string[];
  conditions: string[];
  redemption: string;
  validity: string;
  instantConfirm: boolean;
  /** 0=CN … 6=T7; rỗng = mở hằng ngày */
  operatingDays: number[];
}

/** Gói vé có khung giờ: dùng cho du thuyền trong ngày, tour và vé tham quan. */
export interface TicketPackage extends BaseEntity {
  parentKind: 'cruise' | 'activity';
  parentId: ID;
  partnerId: ID;
  name: string;
  /** Hạng chỗ (du thuyền ngày) hoặc loại vé */
  seatClass?: string;
  description: string;
  benefits: string[];
  conditions: string[];
  priceAdult: number;
  priceChild: number;
  /** Giá nhóm khách đặc biệt (người cao tuổi…); null = không áp dụng */
  priceSenior: number | null;
  timeslots: string[];
  capacityPerSlot: number;
  sortOrder: number;
  status: PublishStatus;
}

/* ========================= COMBO ========================= */
export type ComboAudience = 'family' | 'couple' | 'friends' | 'corporate';

export interface ComboComponent {
  kind: 'stay' | 'cruise' | 'activity' | 'transfer';
  /** Unit (stay/cruise cabin), TicketPackage (activity / du thuyền ngày) hoặc Vehicle (transfer) */
  refId: ID;
  label: string;
  detail: string;
  /** Số đêm (stay / cabin), số chặng (transfer) */
  nights?: number;
  legs?: number;
  routeId?: ID;
}

export interface ComboUpgrade {
  id: string;
  label: string;
  description: string;
  pricePerPerson: number;
}

export interface Combo extends Listing {
  days: number;
  nights: number;
  audiences: ComboAudience[];
  components: ComboComponent[];
  itinerary: ItineraryDay[];
  pricePerAdult: number;
  pricePerChild: number;
  /** Phụ thu mỗi người lớn khi khởi hành T6, T7 hoặc ngày lễ */
  weekendSurcharge: number;
  upgrades: ComboUpgrade[];
  includes: string[];
  excludes: string[];
  surchargeNotes: string[];
  dailyCapacity: number;
  validFrom: ISODate;
  validTo: ISODate;
  depositRate?: number | null;
}

/* ========================= TRANSFER ========================= */
export interface TransferPlace {
  id: string;
  name: string;
  kind: 'airport' | 'city' | 'port' | 'ward';
}

export interface Vehicle extends BaseEntity {
  partnerId: ID;
  slug: string;
  name: string;
  type: 'sedan' | 'suv' | 'van' | 'limousine' | 'bus';
  seats: number;
  luggage: number;
  amenities: string[];
  policies: string[];
  images: ImageRef[];
  fleetSize: number;
  cancellationPolicy: CancellationPolicy;
  status: PublishStatus;
  moderation: ModerationStatus;
  isDemo: boolean;
}

export interface TransferRoute extends BaseEntity {
  from: string;
  to: string;
  distanceKm: number;
  durationLabel: string;
  /** Giá mỗi chặng theo xe: vehicleId -> VND */
  prices: Record<ID, number>;
  active: boolean;
}

/* ========================= ADD-ON ========================= */
export interface AddonService extends BaseEntity {
  kinds: ServiceKind[];
  /** null = dùng chung toàn nền tảng */
  parentId: ID | null;
  name: string;
  description: string;
  price: number;
  unit: 'per_booking' | 'per_night' | 'per_person';
  icon: string;
  active: boolean;
}

/* ========================= BOOKING ========================= */
export type BookingStatus = 'Pending' | 'Confirmed' | 'CheckedIn' | 'CheckedOut' | 'Completed' | 'Cancelled' | 'Rejected' | 'NoShow';
export type PaymentStatus = 'Unpaid' | 'PartiallyPaid' | 'Paid' | 'RefundPending' | 'Refunded';
export type PaymentMethod = 'bank_transfer' | 'online' | 'pay_later';
export type PaymentPlan = 'full' | 'deposit';

export interface PriceLine {
  label: string;
  amount: number;
  kind: 'base' | 'addon' | 'surcharge' | 'fee' | 'tax' | 'discount';
}

export interface PriceBreakdown {
  /** Giá dịch vụ chính (phòng, cabin, vé, combo, xe) */
  subtotal: number;
  addonSubtotal: number;
  surcharge: number;
  serviceFee: number;
  tax: number;
  discount: number;
  total: number;
  serviceFeeRate: number;
  taxRate: number;
  nightly?: { date: ISODate; price: number; label: string }[];
  lines: PriceLine[];
}

export interface BookingGuest {
  fullName: string;
  email: string;
  phone: string;
  nationality?: string;
}

export interface BookingTraveler {
  fullName: string;
  phone?: string;
  idNumber?: string;
}

export interface ChangeRequest {
  newStartDate: ISODate;
  newEndDate: ISODate;
  newTime?: string;
  reason: string;
  status: 'pending' | 'approved' | 'rejected';
  requestedAt: ISODateTime;
  resolvedAt?: ISODateTime | null;
  resolveNote?: string | null;
}

export interface ServiceSnapshot {
  name: string;
  slug: string;
  vertical: Vertical;
  address: string;
  image: string;
  /** Loại phòng / hạng cabin / gói vé / loại xe */
  option: string;
  cancellationPolicy: CancellationPolicy;
}

export interface TransferDetail {
  tripType: 'one_way' | 'round_trip';
  routeId: ID;
  from: string;
  to: string;
  pickupAddress: string;
  dropoffAddress: string;
  returnDate?: ISODate | null;
  returnTime?: string | null;
  flightNumber?: string;
  luggage: number;
  driverNote?: string;
}

export interface Booking extends BaseEntity {
  code: string;
  idempotencyKey: string;
  kind: ServiceKind;
  customerId: ID | null;
  userId: ID | null;
  partnerId: ID;
  serviceId: ID;
  serviceSnapshot: ServiceSnapshot;
  startDate: ISODate;
  endDate: ISODate;
  time?: string | null;
  adults: number;
  children: number;
  childAges: number[];
  seniors: number;
  guest: BookingGuest;
  bookingForOther: boolean;
  traveler?: BookingTraveler | null;
  arrivalTime?: string | null;
  specialRequest?: string;
  transfer?: TransferDetail | null;
  status: BookingStatus;
  paymentStatus: PaymentStatus;
  paymentMethod: PaymentMethod;
  paymentPlan: PaymentPlan;
  /** Số tiền cần trả trước (cọc hoặc toàn bộ) */
  amountDueNow: number;
  price: PriceBreakdown;
  paidAmount: number;
  /** Hạn giữ chỗ khi chưa thanh toán; null = không giới hạn (trả sau) */
  holdExpiresAt: ISODateTime | null;
  couponCode?: string | null;
  internalNote?: string;
  rejectReason?: string | null;
  cancelReason?: string | null;
  changeRequest?: ChangeRequest | null;
  voucherIssuedAt?: ISODateTime | null;
  reviewed: boolean;
  settlementId?: ID | null;
  isDemo: boolean;
}

export type BookingItemType = 'unit' | 'ticket' | 'combo' | 'vehicle' | 'addon' | 'upgrade';

export interface BookingItem extends BaseEntity {
  bookingId: ID;
  type: BookingItemType;
  refId: ID;
  name: string;
  quantity: number;
  unitPrice: number;
  nights: number;
  amount: number;
  /** Ngày / giờ sử dụng của mục (chặng xe, khung giờ vé) */
  date?: ISODate | null;
  time?: string | null;
  /** Số khách chiếm chỗ (vé, combo) */
  seats?: number;
}

export interface BookingStatusHistory extends BaseEntity {
  bookingId: ID;
  fromStatus: BookingStatus | null;
  toStatus: BookingStatus;
  paymentStatus?: PaymentStatus;
  actorId: ID | null;
  actorName: string;
  note?: string;
}

export interface Payment extends BaseEntity {
  bookingId: ID;
  method: PaymentMethod;
  amount: number;
  status: 'success' | 'failed' | 'pending' | 'expired' | 'awaiting_verification' | 'rejected';
  reference: string;
  /** true = giao dịch qua cổng mô phỏng (không phát sinh tiền thật) */
  isSimulated: boolean;
  note?: string;
  verifiedBy?: ID | null;
  verifiedAt?: ISODateTime | null;
}

export interface Refund extends BaseEntity {
  bookingId: ID;
  amount: number;
  reason: string;
  status: 'pending' | 'completed' | 'rejected';
  processedBy?: ID | null;
}

export interface Complaint extends BaseEntity {
  bookingId: ID;
  userId: ID | null;
  subject: string;
  content: string;
  status: 'open' | 'in_progress' | 'resolved' | 'rejected';
  resolution?: string | null;
}

/* ========================= PROMOTION ========================= */
export interface Coupon extends BaseEntity {
  code: string;
  name: string;
  description: string;
  partnerId: ID | null;
  discountType: 'percent' | 'amount';
  value: number;
  maxDiscount?: number | null;
  minOrder: number;
  startDate: ISODate;
  endDate: ISODate;
  usageLimit: number;
  usedCount: number;
  appliesTo: ServiceKind[];
  /** Hiển thị trong "Ưu đãi của tôi" / trang khuyến mãi */
  public: boolean;
  active: boolean;
}

export interface Promotion extends BaseEntity {
  slug: string;
  title: string;
  subtitle: string;
  description: string;
  terms: string[];
  image: ImageRef;
  theme: 'navy' | 'ivory' | 'image';
  couponCode?: string | null;
  verticals: Vertical[];
  ctaLabel: string;
  ctaLink: string;
  startDate: ISODate;
  endDate: ISODate;
  showOnHome: boolean;
  sortOrder: number;
  active: boolean;
}

/* ========================= REVIEW ========================= */
export type TravelerType = 'family' | 'couple' | 'friends' | 'solo' | 'business';

export interface Review extends BaseEntity {
  bookingId: ID | null;
  userId: ID | null;
  authorName: string;
  serviceKind: ServiceKind;
  serviceId: ID;
  partnerId: ID;
  rating: number;
  scores: Partial<Record<'service' | 'cleanliness' | 'location' | 'value' | 'food' | 'facilities', number>>;
  travelerType: TravelerType;
  title: string;
  content: string;
  photos: ImageRef[];
  /** Ngày sử dụng dịch vụ */
  stayDate: ISODate;
  status: 'published' | 'reported' | 'hidden';
  reportReason?: string | null;
  isDemo: boolean;
}

export interface ReviewReply extends BaseEntity {
  reviewId: ID;
  partnerId: ID;
  content: string;
}

/* ========================= CUSTOMER TOOLS ========================= */
export interface Favorite extends BaseEntity {
  userId: ID;
  kind: ServiceKind;
  refId: ID;
}

export interface Notification extends BaseEntity {
  userId: ID | null;
  audience: 'customer' | 'partner' | 'admin';
  partnerId?: ID | null;
  title: string;
  message: string;
  link?: string;
  read: boolean;
  type: 'booking' | 'payment' | 'review' | 'system' | 'partner' | 'complaint' | 'lead';
}

/** Yêu cầu tư vấn / liên hệ từ website. */
export interface Lead extends BaseEntity {
  source: 'contact' | 'consult' | 'product';
  fullName: string;
  phone: string;
  email: string;
  topic: string;
  message: string;
  travelDate?: ISODate | null;
  travelers?: number | null;
  budget?: string | null;
  refKind?: ServiceKind | null;
  refId?: ID | null;
  status: 'new' | 'contacted' | 'converted' | 'closed';
  assignee?: string | null;
  note?: string;
}

/* ========================= CONTENT ========================= */
export interface Post extends BaseEntity {
  slug: string;
  title: string;
  category: 'kinh-nghiem' | 'lich-trinh' | 'am-thuc' | 'check-in' | 'du-thuyen';
  excerpt: string;
  /** Markdown giới hạn: ## / ### tiêu đề, đoạn văn, - danh sách, > trích dẫn, ![alt](photo-id "caption") */
  content: string;
  author: string;
  readMinutes: number;
  tags: string[];
  cover: ImageRef;
  /** Sản phẩm liên quan hiển thị trong bài */
  related: { kind: ServiceKind; id: ID }[];
  featured: boolean;
  status: 'published' | 'draft' | 'hidden';
  publishedAt: ISODateTime;
  seo?: SeoMeta;
}

/* ========================= FINANCE ========================= */
export interface Commission extends BaseEntity {
  bookingId: ID;
  partnerId: ID;
  bookingTotal: number;
  rate: number;
  amount: number;
  settlementId?: ID | null;
  status: 'accrued' | 'settled' | 'reversed';
}

export interface Settlement extends BaseEntity {
  partnerId: ID;
  periodStart: ISODate;
  periodEnd: ISODate;
  bookingIds: ID[];
  grossAmount: number;
  commissionAmount: number;
  refundAmount: number;
  netPayable: number;
  status: 'draft' | 'confirmed' | 'paid';
  confirmedAt?: ISODateTime | null;
  paidAt?: ISODateTime | null;
  note?: string;
}

/* ========================= SYSTEM ========================= */
export interface BankAccount {
  bankName: string;
  /** Mã BIN ngân hàng theo chuẩn VietQR (napas). Rỗng = không tạo QR thật. */
  bankBin: string;
  accountNumber: string;
  accountName: string;
  branch?: string;
}

export interface SystemSetting {
  id: 'system';
  siteName: string;
  slogan: string;
  currency: 'VND';
  serviceFeeRate: number;
  taxRate: number;
  defaultDepositRate: number;
  defaultCommissionRate: number;
  /** Phút giữ chỗ cho đơn chưa thanh toán (chuyển khoản / trực tuyến) */
  holdMinutes: number;
  holidays: ISODate[];
  peakSeasons: { name: string; start: string; end: string }[];
  cancellation: Record<CancellationPolicy, { label: string; freeBeforeDays: number; refundPercentAfter: number }>;
  paymentMethods: Record<PaymentMethod, boolean>;
  bank: BankAccount;
  /** Hiển thị thông báo môi trường demo / dữ liệu mẫu */
  demoMode: boolean;
  seo: { title: string; description: string; keywords: string; ogImage: string };
  updatedAt: ISODateTime;
}

export interface CmsContent {
  id: string;
  value: unknown;
  updatedAt: ISODateTime;
  updatedBy?: ID | null;
}

export interface AuditLog {
  id: ID;
  createdAt: ISODateTime;
  actorId: ID | null;
  actorName: string;
  actorRole: RoleCode;
  action: string;
  entity: string;
  entityId: ID | null;
  before?: unknown;
  after?: unknown;
  note?: string;
}

export interface MetaRecord {
  key: string;
  value: unknown;
}
