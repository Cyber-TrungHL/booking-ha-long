import type {
  ActivityCategory,
  BookingStatus,
  CancellationPolicy,
  ComboAudience,
  CruiseActivity,
  CruiseRoute,
  ModerationStatus,
  PartnerStatus,
  PaymentMethod,
  PaymentStatus,
  PermissionCode,
  PropertyType,
  Role,
  RoleCode,
  ServiceKind,
  TravelerType,
  Vertical,
} from '@/types/models';

export const DEMO_PASSWORD = 'Demo@123';
export const DEMO_ACCOUNTS = [
  { role: 'customer' as const, email: 'khach@demo.local', label: 'Khách hàng' },
  { role: 'partner' as const, email: 'doitac@demo.local', label: 'Đối tác' },
  { role: 'admin' as const, email: 'admin@demo.local', label: 'Quản trị viên' },
];

export const VERTICAL_LABEL: Record<Vertical, string> = {
  hotel: 'Khách sạn',
  villa: 'Villa',
  cruise: 'Du thuyền',
  tour: 'Tour & Vé',
  combo: 'Combo',
  transfer: 'Xe đưa đón',
};

/** Đường dẫn danh sách theo ngành hàng */
export const VERTICAL_PATH: Record<Vertical, string> = {
  hotel: '/khach-san',
  villa: '/villa',
  cruise: '/du-thuyen',
  tour: '/tour',
  combo: '/combo',
  transfer: '/xe-dua-don',
};

export const SERVICE_KIND_LABEL: Record<ServiceKind, string> = {
  stay: 'Lưu trú',
  cruise: 'Du thuyền',
  activity: 'Tour & vé',
  combo: 'Combo',
  transfer: 'Xe đưa đón',
};

export const PROPERTY_TYPE_LABEL: Record<PropertyType, string> = {
  hotel: 'Khách sạn',
  resort: 'Resort',
  homestay: 'Homestay',
  villa: 'Villa',
  apartment: 'Căn hộ',
};

export const CRUISE_ROUTE_LABEL: Record<CruiseRoute, string> = {
  'ha-long': 'Vịnh Hạ Long',
  'lan-ha': 'Vịnh Lan Hạ',
  'bai-tu-long': 'Vịnh Bái Tử Long',
};

export const CRUISE_ACTIVITY_LABEL: Record<CruiseActivity, string> = {
  kayak: 'Chèo kayak',
  cave: 'Thăm hang động',
  swimming: 'Tắm biển',
  sundeck: 'Sundeck ngắm hoàng hôn',
  pool: 'Bể bơi trên tàu',
  spa: 'Spa & massage',
  cooking: 'Lớp học nấu ăn',
  squid_fishing: 'Câu mực đêm',
  taichi: 'Thái cực quyền buổi sáng',
  sunset_party: 'Tiệc hoàng hôn',
  fishing_village: 'Làng chài',
  bamboo_boat: 'Đò nan',
  island_hike: 'Leo núi ngắm vịnh',
};

export const ACTIVITY_CATEGORY_LABEL: Record<ActivityCategory, string> = {
  park: 'Vé vui chơi',
  bay_tour: 'Tham quan vịnh',
  kayak: 'Chèo kayak',
  food: 'Ẩm thực',
  local_tour: 'Tour địa phương',
  outdoor: 'Ngoài trời',
  show: 'Show diễn',
  cable_car: 'Cáp treo',
};

export const COMBO_AUDIENCE_LABEL: Record<ComboAudience, string> = {
  family: 'Gia đình',
  couple: 'Cặp đôi',
  friends: 'Nhóm bạn',
  corporate: 'Doanh nghiệp',
};

export const TRAVELER_TYPE_LABEL: Record<TravelerType, string> = {
  family: 'Gia đình',
  couple: 'Cặp đôi',
  friends: 'Nhóm bạn',
  solo: 'Đi một mình',
  business: 'Công tác',
};

export const BOOKING_STATUS_LABEL: Record<BookingStatus, string> = {
  Pending: 'Chờ xác nhận',
  Confirmed: 'Đã xác nhận',
  CheckedIn: 'Đang sử dụng',
  CheckedOut: 'Đã trả phòng',
  Completed: 'Hoàn thành',
  Cancelled: 'Đã huỷ',
  Rejected: 'Bị từ chối',
  NoShow: 'Không đến',
};

export type BadgeTone = 'neutral' | 'teal' | 'navy' | 'success' | 'warning' | 'danger' | 'gold' | 'info';

export const BOOKING_STATUS_TONE: Record<BookingStatus, BadgeTone> = {
  Pending: 'warning',
  Confirmed: 'teal',
  CheckedIn: 'info',
  CheckedOut: 'info',
  Completed: 'success',
  Cancelled: 'neutral',
  Rejected: 'danger',
  NoShow: 'danger',
};

export const PAYMENT_STATUS_LABEL: Record<PaymentStatus, string> = {
  Unpaid: 'Chưa thanh toán',
  PartiallyPaid: 'Đã đặt cọc',
  Paid: 'Đã thanh toán',
  RefundPending: 'Chờ hoàn tiền',
  Refunded: 'Đã hoàn tiền',
};

export const PAYMENT_STATUS_TONE: Record<PaymentStatus, BadgeTone> = {
  Unpaid: 'neutral',
  PartiallyPaid: 'gold',
  Paid: 'success',
  RefundPending: 'warning',
  Refunded: 'info',
};

export const PAYMENT_METHOD_LABEL: Record<PaymentMethod, string> = {
  bank_transfer: 'Chuyển khoản / QR ngân hàng',
  online: 'Thanh toán trực tuyến',
  pay_later: 'Thanh toán sau',
};

export const CANCELLATION_LABEL: Record<CancellationPolicy, string> = {
  flexible: 'Huỷ linh hoạt',
  moderate: 'Huỷ có điều kiện',
  strict: 'Huỷ nghiêm ngặt',
  non_refundable: 'Không hoàn huỷ',
};

export const PARTNER_STATUS_LABEL: Record<PartnerStatus, string> = {
  pending: 'Chờ duyệt',
  approved: 'Đã duyệt',
  rejected: 'Từ chối',
  suspended: 'Tạm khoá',
};

export const MODERATION_LABEL: Record<ModerationStatus, string> = {
  draft: 'Nháp',
  pending: 'Chờ duyệt',
  approved: 'Đã duyệt',
  rejected: 'Từ chối',
  hidden: 'Đã ẩn',
};

export const ROLE_LABEL: Record<RoleCode, string> = {
  guest: 'Khách vãng lai',
  customer: 'Khách hàng',
  partner: 'Đối tác',
  staff: 'Nhân viên',
  admin: 'Quản trị viên',
};

export const PERMISSIONS: { code: PermissionCode; name: string; group: string }[] = [
  { code: 'booking:create', name: 'Tạo đơn', group: 'Đơn hàng' },
  { code: 'booking:view:own', name: 'Xem đơn của mình', group: 'Đơn hàng' },
  { code: 'booking:manage:partner', name: 'Quản lý đơn của đối tác', group: 'Đơn hàng' },
  { code: 'booking:manage:all', name: 'Quản lý toàn bộ đơn', group: 'Đơn hàng' },
  { code: 'catalog:manage:partner', name: 'Quản lý sản phẩm của đối tác', group: 'Sản phẩm' },
  { code: 'catalog:manage:all', name: 'Quản lý toàn bộ sản phẩm', group: 'Sản phẩm' },
  { code: 'inventory:manage', name: 'Quản lý giá & tồn kho', group: 'Sản phẩm' },
  { code: 'promotion:manage', name: 'Quản lý khuyến mãi', group: 'Sản phẩm' },
  { code: 'review:create', name: 'Viết đánh giá', group: 'Đánh giá' },
  { code: 'review:reply', name: 'Phản hồi đánh giá', group: 'Đánh giá' },
  { code: 'review:moderate', name: 'Kiểm duyệt đánh giá', group: 'Đánh giá' },
  { code: 'payment:verify', name: 'Xác nhận thanh toán', group: 'Tài chính' },
  { code: 'finance:view:partner', name: 'Xem doanh thu đối tác', group: 'Tài chính' },
  { code: 'finance:manage', name: 'Quản lý tài chính', group: 'Tài chính' },
  { code: 'user:manage', name: 'Quản lý tài khoản', group: 'Hệ thống' },
  { code: 'partner:approve', name: 'Duyệt đối tác', group: 'Hệ thống' },
  { code: 'service:moderate', name: 'Kiểm duyệt sản phẩm', group: 'Hệ thống' },
  { code: 'content:manage', name: 'Quản lý nội dung', group: 'Hệ thống' },
  { code: 'lead:manage', name: 'Xử lý yêu cầu tư vấn', group: 'Hệ thống' },
  { code: 'settings:manage', name: 'Cấu hình website', group: 'Hệ thống' },
  { code: 'audit:view', name: 'Xem nhật ký', group: 'Hệ thống' },
  { code: 'data:backup', name: 'Sao lưu / khôi phục', group: 'Hệ thống' },
];

export const ROLES: Role[] = [
  { id: 'guest', name: 'Khách vãng lai', description: 'Chưa đăng nhập', permissions: [] },
  { id: 'customer', name: 'Khách hàng', description: 'Khách đã đăng ký', permissions: ['booking:create', 'booking:view:own', 'review:create'] },
  {
    id: 'partner',
    name: 'Đối tác',
    description: 'Đơn vị cung cấp dịch vụ',
    permissions: ['booking:manage:partner', 'catalog:manage:partner', 'inventory:manage', 'promotion:manage', 'review:reply', 'finance:view:partner'],
  },
  {
    id: 'staff',
    name: 'Nhân viên vận hành',
    description: 'Xử lý đơn, thanh toán, tư vấn và nội dung',
    permissions: ['booking:manage:all', 'payment:verify', 'service:moderate', 'review:moderate', 'lead:manage', 'content:manage', 'audit:view'],
  },
  { id: 'admin', name: 'Quản trị viên', description: 'Toàn quyền', permissions: PERMISSIONS.map((p) => p.code) },
];

export function roleHasPermission(role: RoleCode, perm: PermissionCode): boolean {
  return ROLES.find((r) => r.id === role)?.permissions.includes(perm) ?? false;
}

export const POST_CATEGORY_LABEL: Record<'kinh-nghiem' | 'lich-trinh' | 'am-thuc' | 'check-in' | 'du-thuyen', string> = {
  'kinh-nghiem': 'Kinh nghiệm du lịch',
  'lich-trinh': 'Lịch trình gợi ý',
  'am-thuc': 'Ẩm thực',
  'check-in': 'Địa điểm check-in',
  'du-thuyen': 'Chọn du thuyền',
};
