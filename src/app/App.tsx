import { lazy, useEffect, useState } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import { Toaster } from 'sonner';
import { ErrorBoundary } from './ErrorBoundary';
import { SiteLayout } from '@/layouts/SiteLayout';
import { ensureSeeded } from '@/database/seed';
import { expireStaleHolds } from '@/services/bookingService';
import { LogoMark } from '@/components/brand/Logo';

const HomePage = lazy(() => import('@/pages/HomePage'));
const NotFoundPage = lazy(() => import('@/pages/NotFoundPage'));
const CreditsPage = lazy(() => import('@/pages/CreditsPage'));
const StayDetailPage = lazy(() => import('@/pages/detail/StayDetailPage'));
const CruiseDetailPage = lazy(() => import('@/pages/detail/CruiseDetailPage'));
const ActivityDetailPage = lazy(() => import('@/pages/detail/ActivityDetailPage'));
const ComboDetailPage = lazy(() => import('@/pages/detail/ComboDetailPage'));
const CheckoutPage = lazy(() => import('@/pages/checkout/CheckoutPage'));
const PaymentPage = lazy(() => import('@/pages/checkout/PaymentPage'));
const OrderLookupPage = lazy(() => import('@/pages/order/OrderLookupPage'));
const GuestOrderPage = lazy(() => import('@/pages/order/OrderLookupPage').then((m) => ({ default: m.GuestOrderPage })));
const StaysListingPage = lazy(() => import('@/pages/listing/StaysListingPage'));
const CruiseListingPage = lazy(() => import('@/pages/listing/CatalogListingPages').then((m) => ({ default: m.CruiseListingPage })));
const ActivityListingPage = lazy(() => import('@/pages/listing/CatalogListingPages').then((m) => ({ default: m.ActivityListingPage })));
const ComboListingPage = lazy(() => import('@/pages/listing/CatalogListingPages').then((m) => ({ default: m.ComboListingPage })));

const basename = import.meta.env.BASE_URL.replace(/\/$/, '') || '/';

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [pathname]);
  return null;
}

/** Khởi tạo CSDL trình duyệt (dữ liệu mẫu) và dọn các đơn giữ chỗ đã hết hạn. */
function useBoot() {
  const [state, setState] = useState<'loading' | 'ready' | 'error'>('loading');
  useEffect(() => {
    let alive = true;
    ensureSeeded()
      .then(() => expireStaleHolds())
      .then(() => alive && setState('ready'))
      .catch((e) => {
        console.error(e);
        if (alive) setState('error');
      });
    const t = window.setInterval(() => void expireStaleHolds(), 60_000);
    return () => {
      alive = false;
      window.clearInterval(t);
    };
  }, []);
  return state;
}

export function App() {
  const boot = useBoot();
  if (boot !== 'ready')
    return (
      <div className="grid min-h-dvh place-items-center bg-ivory" role="status" aria-live="polite">
        <div className="flex flex-col items-center gap-4 text-center">
          <LogoMark className="size-12 animate-pulse" />
          <p className="text-[14px] text-muted">{boot === 'error' ? 'Trình duyệt không cho phép lưu dữ liệu (IndexedDB). Hãy tắt chế độ ẩn danh nghiêm ngặt rồi tải lại trang.' : 'Đang chuẩn bị dữ liệu…'}</p>
        </div>
      </div>
    );
  return (
    <ErrorBoundary>
      <BrowserRouter basename={basename}>
        <ScrollToTop />
        <Routes>
          <Route element={<SiteLayout />}>
            <Route index element={<HomePage />} />
            <Route path="khach-san" element={<StaysListingPage vertical="hotel" key="hotel" />} />
            <Route path="villa" element={<StaysListingPage vertical="villa" key="villa" />} />
            <Route path="khach-san/:slug" element={<StayDetailPage vertical="hotel" />} />
            <Route path="villa/:slug" element={<StayDetailPage vertical="villa" />} />
            <Route path="du-thuyen" element={<CruiseListingPage />} />
            <Route path="du-thuyen/:slug" element={<CruiseDetailPage />} />
            <Route path="tour" element={<ActivityListingPage key="tour" />} />
            <Route path="ve-vui-choi" element={<ActivityListingPage ticketsOnly key="tickets" />} />
            <Route path="combo" element={<ComboListingPage />} />
            <Route path="combo/:slug" element={<ComboDetailPage />} />
            <Route path="tour/:slug" element={<ActivityDetailPage />} />
            <Route path="ve-vui-choi/:slug" element={<ActivityDetailPage />} />
            <Route path="dat-dich-vu" element={<CheckoutPage />} />
            <Route path="thanh-toan/:code" element={<PaymentPage />} />
            <Route path="tra-cuu-don-hang" element={<OrderLookupPage />} />
            <Route path="tra-cuu-don-hang/:code" element={<GuestOrderPage />} />
            <Route path="ban-quyen-hinh-anh" element={<CreditsPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </BrowserRouter>
      <Toaster position="top-center" richColors closeButton toastOptions={{ style: { fontFamily: 'var(--font-sans)' } }} />
    </ErrorBoundary>
  );
}
