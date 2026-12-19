import type { Customer, Partner, User } from '@/types/models';
import { stamp } from './helpers';

export const PARTNER_IDS = {
  lamKy: 'pt_lamky',
  vinhXanh: 'pt_vinhxanh',
  sauDao: 'pt_saudao',
  hanhTrinh: 'pt_hanhtrinh',
  bienXe: 'pt_bienxe',
  moiDangKy: 'pt_moidangky',
} as const;

export function seedUsers(hash: string): User[] {
  const base = { ...stamp, status: 'active' as const, isDemo: true, passwordHash: hash };
  return [
    { ...base, id: 'u_admin', email: 'admin@demo.local', fullName: 'Quản trị Hệ thống', phone: '0900000001', role: 'admin' },
    { ...base, id: 'u_staff', email: 'vanhanh@demo.local', fullName: 'Nhân viên Vận hành', phone: '0900000002', role: 'staff' },
    { ...base, id: 'u_partner', email: 'doitac@demo.local', fullName: 'Đối tác Lam Kỳ (mẫu)', phone: '0900000003', role: 'partner', partnerId: PARTNER_IDS.lamKy },
    { ...base, id: 'u_partner2', email: 'vinhxanh@demo.local', fullName: 'Đối tác Vịnh Xanh (mẫu)', phone: '0900000004', role: 'partner', partnerId: PARTNER_IDS.vinhXanh },
    { ...base, id: 'u_partner3', email: 'moidangky@demo.local', fullName: 'Đối tác chờ duyệt (mẫu)', phone: '0900000009', role: 'partner', partnerId: PARTNER_IDS.moiDangKy },
    { ...base, id: 'u_customer', email: 'khach@demo.local', fullName: 'Khách hàng Mẫu', phone: '0900000005', role: 'customer', nationality: 'Việt Nam' },
  ];
}

export const DEMO_CUSTOMER_ID = 'c_demo';

export function seedCustomers(): Customer[] {
  return [{ ...stamp, id: DEMO_CUSTOMER_ID, userId: 'u_customer', fullName: 'Khách hàng Mẫu', email: 'khach@demo.local', phone: '0900000005', city: 'Hà Nội', status: 'active' }];
}

export function seedPartners(): Partner[] {
  const base = { ...stamp, taxCode: '', bankInfoMasked: '', commissionRate: 0.12 };
  return [
    {
      ...base,
      id: PARTNER_IDS.lamKy,
      ownerUserId: 'u_partner',
      businessName: 'Lam Kỳ Hospitality (đối tác mẫu)',
      contactName: 'Đối tác Lam Kỳ',
      email: 'doitac@demo.local',
      phone: '0900000003',
      address: 'Bãi Cháy, Hạ Long, Quảng Ninh',
      verticals: ['hotel', 'cruise', 'combo'],
      status: 'approved',
      description: 'Đơn vị vận hành mẫu: khách sạn ven biển Bãi Cháy và du thuyền ngủ đêm.',
      bankInfoMasked: '•••• 0000',
    },
    {
      ...base,
      id: PARTNER_IDS.vinhXanh,
      ownerUserId: 'u_partner2',
      businessName: 'Vịnh Xanh Cruises (đối tác mẫu)',
      contactName: 'Đối tác Vịnh Xanh',
      email: 'vinhxanh@demo.local',
      phone: '0900000004',
      address: 'Cảng Tuần Châu, Hạ Long, Quảng Ninh',
      verticals: ['cruise', 'tour'],
      status: 'approved',
      commissionRate: 0.1,
      description: 'Đơn vị mẫu khai thác du thuyền trong ngày và tour kayak.',
    },
    {
      ...base,
      id: PARTNER_IDS.sauDao,
      ownerUserId: null,
      businessName: 'Sáu Đảo Villas (đối tác mẫu)',
      contactName: 'Bộ phận đặt phòng',
      email: 'villa@demo.local',
      phone: '0900000006',
      address: 'Tuần Châu, Hạ Long, Quảng Ninh',
      verticals: ['villa', 'hotel'],
      status: 'approved',
      description: 'Đơn vị mẫu cho thuê villa và căn hộ nguyên căn.',
    },
    {
      ...base,
      id: PARTNER_IDS.hanhTrinh,
      ownerUserId: null,
      businessName: 'Hành Trình Quảng Ninh (đối tác mẫu)',
      contactName: 'Điều hành tour',
      email: 'tour@demo.local',
      phone: '0900000007',
      address: 'Hòn Gai, Hạ Long, Quảng Ninh',
      verticals: ['tour', 'combo'],
      status: 'approved',
      description: 'Đơn vị mẫu tổ chức tour địa phương và bán vé tham quan.',
    },
    {
      ...base,
      id: PARTNER_IDS.bienXe,
      ownerUserId: null,
      businessName: 'Xe Biển Bắc (đối tác mẫu)',
      contactName: 'Điều xe',
      email: 'xe@demo.local',
      phone: '0900000008',
      address: 'Hà Nội',
      verticals: ['transfer'],
      status: 'approved',
      commissionRate: 0.08,
      description: 'Đơn vị mẫu cung cấp xe đưa đón Hà Nội, Nội Bài, Vân Đồn – Hạ Long.',
    },
    {
      ...base,
      id: PARTNER_IDS.moiDangKy,
      ownerUserId: 'u_partner3',
      businessName: 'Homestay Ven Đồi (hồ sơ chờ duyệt – mẫu)',
      contactName: 'Đối tác chờ duyệt',
      email: 'moidangky@demo.local',
      phone: '0900000009',
      address: 'Hùng Thắng, Hạ Long, Quảng Ninh',
      verticals: ['villa'],
      status: 'pending',
      description: 'Hồ sơ đăng ký đối tác mẫu đang chờ quản trị duyệt.',
    },
  ];
}
