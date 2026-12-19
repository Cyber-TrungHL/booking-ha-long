import { Navigate, useLocation } from 'react-router-dom';
import { Bell, Building2, CalendarRange, ClipboardList, LayoutDashboard, Package, Star, TicketPercent, Wallet } from 'lucide-react';
import { db } from '@/database/db';
import { useLive, useNotifications } from '@/hooks/useData';
import { useAuthStore } from '@/stores/authStore';
import { BackofficeShell, type NavGroup } from '@/backoffice/ui';
import type { Partner } from '@/types/models';

/** Đối tác đang đăng nhập (null = chưa tải, undefined = không có hồ sơ) */
export function usePartner(): Partner | null | undefined {
  const pid = useAuthStore((s) => s.user?.partnerId ?? null);
  const p = useLive(async () => (pid ? ((await db.partners.get(pid)) ?? false) : false), [pid]);
  return p === undefined ? null : p === false ? undefined : p;
}

const READY = new Set(['/doi-tac', '/doi-tac/don-hang', '/doi-tac/san-pham', '/doi-tac/lich-gia', '/doi-tac/ma-giam-gia', '/doi-tac/danh-gia', '/doi-tac/doi-soat', '/doi-tac/ho-so', '/doi-tac/thong-bao']);

export default function PartnerLayout() {
  const user = useAuthStore((s) => s.user);
  const { pathname } = useLocation();
  const partner = usePartner();
  const notes = useNotifications('partner');
  const pending = useLive(async () => (user?.partnerId ? db.bookings.where('partnerId').equals(user.partnerId).filter((b) => b.status === 'Pending').count() : 0), [user?.partnerId]);
  if (!user) return <Navigate to={`/dang-nhap?tiep=${encodeURIComponent(pathname)}`} replace />;
  if (user.role !== 'partner') return <Navigate to={user.role === 'customer' ? '/tai-khoan' : '/quan-tri'} replace />;

  const groups: NavGroup[] = [
    { items: [{ to: '/doi-tac', label: 'Tổng quan', icon: LayoutDashboard, end: true }] },
    {
      title: 'Kinh doanh',
      items: [
        { to: '/doi-tac/don-hang', label: 'Đơn đặt', icon: ClipboardList, badge: pending },
        { to: '/doi-tac/san-pham', label: 'Sản phẩm', icon: Package },
        { to: '/doi-tac/lich-gia', label: 'Lịch giá & tồn', icon: CalendarRange },
        { to: '/doi-tac/ma-giam-gia', label: 'Mã giảm giá', icon: TicketPercent },
        { to: '/doi-tac/danh-gia', label: 'Đánh giá', icon: Star },
        { to: '/doi-tac/doi-soat', label: 'Đối soát', icon: Wallet },
      ],
    },
    {
      title: 'Tài khoản',
      items: [
        { to: '/doi-tac/ho-so', label: 'Hồ sơ cơ sở', icon: Building2 },
        { to: '/doi-tac/thong-bao', label: 'Thông báo', icon: Bell },
      ],
    },
  ].map((g) => ({ ...g, items: g.items.filter((it) => READY.has(it.to)) }));

  const banner =
    partner && partner.status !== 'approved' ? (
      <div className={`border-b px-4 py-2.5 text-[13.5px] sm:px-6 ${partner.status === 'pending' ? 'border-warning/30 bg-warning-50' : 'border-danger/30 bg-danger-50'}`} role="status">
        {partner.status === 'pending' && 'Hồ sơ đang chờ duyệt (thường 1–2 ngày làm việc). Bạn có thể chuẩn bị sản phẩm; sản phẩm chỉ mở bán sau khi hồ sơ được duyệt.'}
        {partner.status === 'rejected' && `Hồ sơ chưa được duyệt${partner.rejectReason ? `: ${partner.rejectReason}` : ''}. Cập nhật hồ sơ và liên hệ Booking Hạ Long để được xem xét lại.`}
        {partner.status === 'suspended' && 'Tài khoản đối tác đang tạm khoá – sản phẩm không hiển thị với khách. Liên hệ Booking Hạ Long để được hỗ trợ.'}
      </div>
    ) : null;

  return <BackofficeShell area={partner?.businessName ?? 'Kênh đối tác'} groups={groups} notificationsTo="/doi-tac/thong-bao" unread={notes.filter((n) => !n.read).length} banner={banner} />;
}
