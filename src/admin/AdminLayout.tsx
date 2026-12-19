import { Navigate, useLocation } from 'react-router-dom';
import {
  BadgeCheck,
  BarChart3,
  Bell,
  BookOpen,
  CalendarRange,
  ClipboardList,
  Database,
  FileClock,
  Gift,
  Handshake,
  Home,
  LayoutDashboard,
  MessageSquareText,
  Package,
  Receipt,
  Settings,
  ShieldCheck,
  Star,
  Users,
  Wallet,
} from 'lucide-react';
import { db } from '@/database/db';
import { useLive, useNotifications } from '@/hooks/useData';
import { useAuthStore } from '@/stores/authStore';
import { roleHasPermission } from '@/constants/labels';
import type { PermissionCode } from '@/types/models';
import { BackofficeShell, type NavGroup, type NavEntry } from '@/backoffice/ui';

type Item = NavEntry & { perm?: PermissionCode };

/** Các mục đã hoàn thiện – mục khác được mở dần theo từng bước phát triển */
const READY = new Set(['/quan-tri', '/quan-tri/don-hang', '/quan-tri/thanh-toan', '/quan-tri/san-pham', '/quan-tri/lich-gia', '/quan-tri/khuyen-mai', '/quan-tri/tu-van', '/quan-tri/danh-gia', '/quan-tri/doi-tac', '/quan-tri/doi-soat', '/quan-tri/khach-hang', '/quan-tri/phan-quyen', '/quan-tri/nhat-ky', '/quan-tri/sao-luu', '/quan-tri/thong-bao']);

export default function AdminLayout() {
  const user = useAuthStore((s) => s.user);
  const { pathname } = useLocation();
  const notes = useNotifications('admin');
  const counts = useLive(async () => {
    const [bookings, payments, refunds, leads, partners, reviews] = await Promise.all([
      db.bookings.where('status').equals('Pending').count(),
      db.payments.where('status').equals('awaiting_verification').count(),
      db.refunds.where('status').equals('pending').count(),
      db.leads.where('status').equals('new').count(),
      db.partners.where('status').equals('pending').count(),
      db.reviews.where('status').equals('reported').count(),
    ]);
    const [p, c, a, cb, v] = await Promise.all([db.properties.toArray(), db.cruises.toArray(), db.activities.toArray(), db.combos.toArray(), db.vehicles.toArray()]);
    const moderation = [...p, ...c, ...a, ...cb, ...v].filter((x) => x.moderation === 'pending').length;
    return { bookings, payments: payments + refunds, leads, partners, reviews, moderation };
  }, []);
  if (!user) return <Navigate to={`/dang-nhap?tiep=${encodeURIComponent(pathname)}`} replace />;
  if (user.role !== 'admin' && user.role !== 'staff') return <Navigate to={user.role === 'partner' ? '/doi-tac' : '/tai-khoan'} replace />;

  const groups: { title?: string; items: Item[] }[] = [
    { items: [{ to: '/quan-tri', label: 'Tổng quan', icon: LayoutDashboard, end: true }] },
    {
      title: 'Vận hành',
      items: [
        { to: '/quan-tri/don-hang', label: 'Đơn hàng', icon: ClipboardList, badge: counts?.bookings, perm: 'booking:manage:all' },
        { to: '/quan-tri/thanh-toan', label: 'Thanh toán & hoàn tiền', icon: Receipt, badge: counts?.payments, perm: 'payment:verify' },
        { to: '/quan-tri/tu-van', label: 'Yêu cầu tư vấn', icon: MessageSquareText, badge: counts?.leads, perm: 'lead:manage' },
        { to: '/quan-tri/danh-gia', label: 'Đánh giá', icon: Star, badge: counts?.reviews, perm: 'review:moderate' },
      ],
    },
    {
      title: 'Sản phẩm',
      items: [
        { to: '/quan-tri/san-pham', label: 'Sản phẩm', icon: Package, badge: counts?.moderation, perm: 'service:moderate' },
        { to: '/quan-tri/lich-gia', label: 'Lịch giá & tồn', icon: CalendarRange, perm: 'inventory:manage' },
        { to: '/quan-tri/khuyen-mai', label: 'Khuyến mãi & mã giảm', icon: Gift, perm: 'promotion:manage' },
        { to: '/quan-tri/doi-tac', label: 'Đối tác', icon: Handshake, badge: counts?.partners, perm: 'partner:approve' },
      ],
    },
    {
      title: 'Nội dung',
      items: [
        { to: '/quan-tri/trang-chu', label: 'Trang chủ & nội dung', icon: Home, perm: 'content:manage' },
        { to: '/quan-tri/cam-nang', label: 'Cẩm nang & khu vực', icon: BookOpen, perm: 'content:manage' },
      ],
    },
    {
      title: 'Kinh doanh',
      items: [
        { to: '/quan-tri/bao-cao', label: 'Báo cáo doanh thu', icon: BarChart3, perm: 'finance:manage' },
        { to: '/quan-tri/doi-soat', label: 'Đối soát đối tác', icon: Wallet, perm: 'finance:manage' },
        { to: '/quan-tri/khach-hang', label: 'Khách hàng & tài khoản', icon: Users, perm: 'user:manage' },
      ],
    },
    {
      title: 'Hệ thống',
      items: [
        { to: '/quan-tri/cau-hinh', label: 'Cấu hình', icon: Settings, perm: 'settings:manage' },
        { to: '/quan-tri/phan-quyen', label: 'Vai trò & quyền', icon: ShieldCheck, perm: 'user:manage' },
        { to: '/quan-tri/nhat-ky', label: 'Nhật ký hệ thống', icon: FileClock, perm: 'audit:view' },
        { to: '/quan-tri/sao-luu', label: 'Sao lưu dữ liệu', icon: Database, perm: 'data:backup' },
        { to: '/quan-tri/thong-bao', label: 'Thông báo', icon: Bell },
      ],
    },
  ];
  const visible: NavGroup[] = groups.map((g) => ({ ...g, items: g.items.filter((it) => READY.has(it.to) && (!it.perm || roleHasPermission(user.role, it.perm))) })).filter((g) => g.items.length);
  return <BackofficeShell area={user.role === 'admin' ? 'Quản trị hệ thống' : 'Vận hành'} groups={visible} notificationsTo="/quan-tri/thong-bao" unread={notes.filter((n) => !n.read).length} banner={<DemoBar />} />;
}

function DemoBar() {
  return (
    <div className="flex items-center gap-2 border-b border-line bg-ivory px-4 py-2 text-[12.5px] text-muted sm:px-6">
      <BadgeCheck className="size-4 shrink-0 text-teal" aria-hidden />
      Môi trường trình diễn: dữ liệu lưu trong trình duyệt này, thanh toán trực tuyến là mô phỏng.
    </div>
  );
}
