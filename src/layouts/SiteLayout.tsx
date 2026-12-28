import { Suspense, useEffect, useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import { Info, MessageCircle, Phone, X } from 'lucide-react';
import { Header } from './Header';
import { Footer } from './Footer';
import { BottomNav } from './MobileMenu';
import { useCms, usePastHero, useReadingDown, useSettings } from '@/hooks/useData';
import { PageSkeleton } from '@/components/ui/PageSkeleton';
import { Scene3DProvider } from '@/features/scene/scene3d';
import { useHeroStore } from '@/stores/heroStore';
import { cn } from '@/utils/format';


export function SiteLayout() {
  const { pathname } = useLocation();
  // Trang có phần mở đầu toàn chiều rộng (trang chủ, PageHero): thanh đầu trang trong suốt nằm đè lên ảnh
  const overlay = useHeroStore((s) => s.count > 0) || pathname === '/';
  return (
    <div className="flex min-h-dvh flex-col bg-canvas">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-button focus:bg-white focus:px-4 focus:py-2 focus:text-navy focus:shadow-float">
        Bỏ qua điều hướng
      </a>
      <Header overlay={overlay} />
      <main id="main" className={cn('flex-1 pb-[calc(58px+env(safe-area-inset-bottom))] lg:pb-0', !overlay && 'pt-[68px] lg:pt-[80px]')}>
        {!overlay && <DemoNotice />}
        <Scene3DProvider>
          <Suspense fallback={<PageSkeleton />}>
            <Outlet />
          </Suspense>
        </Scene3DProvider>
        {/* Có ảnh mở đầu thì thông báo dữ liệu mẫu nằm cuối trang, trang chủ có phần giải thích riêng ở chân trang */}
        {overlay && pathname !== '/' && <DemoNotice />}
      </main>
      <Footer />
      <QuickContact />
      <BottomNav />
    </div>
  );
}

/** Dải thông báo dữ liệu mẫu – bật/tắt trong Quản trị › Cấu hình. */
function DemoNotice() {
  const settings = useSettings();
  const [hidden, setHidden] = useState(() => sessionStorage.getItem('hl.demoNotice') === '0');
  if (!settings.demoMode || hidden) return null;
  return (
    <div className="border-b border-line bg-ivory">
      <div className="container-wide flex items-center gap-3 py-2.5 text-[13px] text-muted">
        <Info className="size-4 shrink-0 text-teal" aria-hidden />
        <p className="flex-1">
          Bản trình diễn: sản phẩm, giá, đánh giá và đơn hàng là <strong className="font-semibold text-ink">dữ liệu mẫu</strong>, thanh toán trực tuyến là mô phỏng.{' '}
          <Link to="/gioi-thieu#du-lieu-mau" className="font-medium text-teal underline-offset-2 hover:underline">
            Tìm hiểu thêm
          </Link>
        </p>
        <button
          className="grid size-8 place-items-center rounded-full hover:bg-white"
          aria-label="Ẩn thông báo"
          onClick={() => {
            sessionStorage.setItem('hl.demoNotice', '0');
            setHidden(true);
          }}
        >
          <X className="size-4" />
        </button>
      </div>
    </div>
  );
}

/** Nút liên hệ nhanh (desktop) – mobile dùng thanh điều hướng dưới. */
function QuickContact() {
  const contact = useCms('contact');
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  const scrolled = usePastHero(520);
  const reading = useReadingDown();
  const hasHero = useHeroStore((s) => s.count > 0) || pathname === '/';
  useEffect(() => setOpen(false), [pathname]);
  if (/^\/(dat-dich-vu|thanh-toan|tai-khoan)/.test(pathname)) return null;
  // Trang có ảnh mở đầu: chỉ hiện sau khi cuộn qua để không che ô tìm kiếm và thẻ đặt chỗ
  if (hasHero && !scrolled && !open) return null;
  // Trang trong có giá và nút bấm sát lề phải: cất nút khi đang đọc xuống, cuộn lên là hiện lại
  if (pathname !== '/' && reading && !open) return null;
  return (
    <div className="fixed bottom-6 right-6 z-40 hidden flex-col items-end gap-2 lg:flex">
      {open && (
        <div className="w-64 rounded-card border border-line bg-white p-2 shadow-float animate-pop" role="dialog" aria-label="Liên hệ nhanh">
          <a href={`tel:${contact.hotline}`} className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-[14px] text-ink hover:bg-mist">
            <Phone className="size-4 text-teal" /> Gọi {contact.hotlineDisplay}
          </a>
          <a href={`https://zalo.me/${contact.zalo}`} target="_blank" rel="noreferrer" className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-[14px] text-ink hover:bg-mist">
            <MessageCircle className="size-4 text-teal" /> Nhắn Zalo
          </a>
          <Link to="/lien-he" className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-[14px] text-ink hover:bg-mist">
            <Info className="size-4 text-teal" /> Gửi yêu cầu tư vấn
          </Link>
          <p className="px-3 pb-1.5 pt-1 text-[12px] text-subtle">{contact.workingHours}</p>
        </div>
      )}
      <button
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label={open ? 'Đóng liên hệ nhanh' : 'Mở liên hệ nhanh'}
        className="grid size-14 place-items-center rounded-full bg-teal text-white shadow-float transition-colors hover:bg-teal-hover"
      >
        {open ? <X className="size-6" /> : <MessageCircle className="size-6" />}
      </button>
    </div>
  );
}
