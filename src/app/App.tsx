import { lazy, useEffect, useRef, useState, type ComponentType } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigationType } from 'react-router-dom';
import { Toaster } from 'sonner';
import { ErrorBoundary } from './ErrorBoundary';
import { SiteLayout } from '@/layouts/SiteLayout';
import { ensureSeeded } from '@/database/seed';
import { expireStaleHolds } from '@/services/bookingService';
import { LogoMark } from '@/components/brand/Logo';

/** Tải lười một export có tên của module trang (giữ nguyên kiểu props). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function page<M extends Record<K, ComponentType<any>>, K extends string>(load: () => Promise<M>, name: K) {
  return lazy(() => load().then((m) => ({ default: m[name] })));
}

const HomePage = lazy(() => import('@/pages/HomePage'));
const NotFoundPage = lazy(() => import('@/pages/NotFoundPage'));
const CreditsPage = lazy(() => import('@/pages/CreditsPage'));
const FavoritesPage = lazy(() => import('@/pages/FavoritesPage'));

const StaysListingPage = lazy(() => import('@/pages/listing/StaysListingPage'));
const listing = () => import('@/pages/listing/CatalogListingPages');
const CruiseListingPage = page(listing, 'CruiseListingPage');
const ActivityListingPage = page(listing, 'ActivityListingPage');
const ComboListingPage = page(listing, 'ComboListingPage');

const StayDetailPage = lazy(() => import('@/pages/detail/StayDetailPage'));
const CruiseDetailPage = lazy(() => import('@/pages/detail/CruiseDetailPage'));
const ActivityDetailPage = lazy(() => import('@/pages/detail/ActivityDetailPage'));
const ComboDetailPage = lazy(() => import('@/pages/detail/ComboDetailPage'));

const CheckoutPage = lazy(() => import('@/pages/checkout/CheckoutPage'));
const PaymentPage = lazy(() => import('@/pages/checkout/PaymentPage'));
const OrderLookupPage = lazy(() => import('@/pages/order/OrderLookupPage'));
const GuestOrderPage = page(() => import('@/pages/order/OrderLookupPage'), 'GuestOrderPage');

const auth = () => import('@/pages/auth/AuthPages');
const LoginPage = page(auth, 'LoginPage');
const RegisterPage = page(auth, 'RegisterPage');
const ForgotPasswordPage = page(auth, 'ForgotPasswordPage');
const VerifyCodePage = page(auth, 'VerifyCodePage');
const ResetPasswordPage = page(auth, 'ResetPasswordPage');

const account = () => import('@/pages/account/AccountPages');
const AccountLayout = page(account, 'AccountLayout');
const AccountOverview = page(account, 'AccountOverview');
const AccountOrders = page(account, 'AccountOrders');
const AccountOrderDetail = page(account, 'AccountOrderDetail');
const AccountReviews = page(account, 'AccountReviews');
const AccountNotifications = page(account, 'AccountNotifications');
const AccountProfile = page(account, 'AccountProfile');
const PartnerSignupPage = page(auth, 'PartnerSignupPage');

const AdminLayout = lazy(() => import('@/admin/AdminLayout'));
const AdminDashboard = lazy(() => import('@/admin/pages/DashboardPage'));
const AdminPayments = lazy(() => import('@/admin/pages/PaymentsPage'));
const bo = () => import('@/backoffice/bookings');
const BookingsListPage = page(bo, 'BookingsListPage');
const BookingManagePage = page(bo, 'BookingManagePage');
const ops = () => import('@/admin/pages/OpsPages');
const AdminLeads = page(ops, 'LeadsPage');
const AdminReviews = page(ops, 'AdminReviews');
const AdminSettlements = page(ops, 'AdminSettlements');
const AdminNotifications = page(ops, 'AdminNotifications');
const AdminPartners = page(ops, 'PartnersPage');
const AdminUsers = page(ops, 'UsersPage');
const AdminRoles = page(ops, 'RolesPage');
const AdminAudit = page(ops, 'AuditPage');
const AdminBackup = page(ops, 'BackupPage');
const prod = () => import('@/backoffice/products');
const ProductsPage = page(prod, 'ProductsPage');
const ProductEditorPage = page(prod, 'ProductEditorPage');
const InventoryPage = page(() => import('@/backoffice/inventory'), 'InventoryPage');
const PromotionsAdminPage = page(() => import('@/backoffice/promotions'), 'PromotionsAdminPage');
const content = () => import('@/admin/pages/ContentPages');
const AdminHomeCms = page(content, 'HomeCmsPage');
const AdminJournal = page(() => import('@/admin/pages/JournalAdmin'), 'JournalAdminPage');
const AdminReports = lazy(() => import('@/admin/pages/ReportsPage'));
const AdminSettings = lazy(() => import('@/admin/pages/SettingsPage'));
const Guard = page(() => import('@/backoffice/ui'), 'RequirePerm');
const AdminNotFound = page(() => import('@/backoffice/ui'), 'BackofficeNotFound');
const PartnerLayout = lazy(() => import('@/partner/PartnerLayout'));
const pt = () => import('@/partner/pages');
const PartnerDashboard = page(pt, 'PartnerDashboard');
const PartnerBookings = page(pt, 'PartnerBookings');
const PartnerBookingDetail = page(pt, 'PartnerBookingDetail');
const PartnerProducts = page(pt, 'PartnerProducts');
const PartnerProductEditor = page(pt, 'PartnerProductEditor');
const PartnerInventory = page(pt, 'PartnerInventory');
const PartnerCoupons = page(pt, 'PartnerCoupons');
const PartnerReviews = page(pt, 'PartnerReviews');
const PartnerSettlements = page(pt, 'PartnerSettlements');
const PartnerProfile = page(pt, 'PartnerProfile');
const PartnerNotifications = page(pt, 'PartnerNotifications');

const TransferPage = page(() => import('@/pages/TransferPage'), 'TransferPage');
const SearchPage = lazy(() => import('@/pages/SearchPage'));
const journal = () => import('@/pages/content/JournalPages');
const JournalListPage = page(journal, 'JournalListPage');
const JournalDetailPage = page(journal, 'JournalDetailPage');
const info = () => import('@/pages/content/InfoPages');
const place = () => import('@/pages/content/PlacePages');
const AboutPage = page(place, 'AboutPage');
const ContactPage = page(info, 'ContactPage');
const PolicyPage = page(info, 'PolicyPage');
const PromotionsPage = page(info, 'PromotionsPage');
const PromotionDetailPage = page(info, 'PromotionDetailPage');
const HelpPage = page(info, 'HelpPage');
const AreaPage = page(place, 'AreaPage');
const AreaIndexRedirect = page(place, 'AreaIndexRedirect');

const basename = import.meta.env.BASE_URL.replace(/\/$/, '') || '/';

/** Cuộn lên đầu khi sang trang mới, tới #neo nếu có; giữ vị trí khi bấm Quay lại của trình duyệt. */
function ScrollManager() {
  const { pathname, hash } = useLocation();
  const nav = useNavigationType();
  const last = useRef<string | null>(null);
  const stop = useRef(() => {});
  useEffect(() => {
    // Bộ lọc và ngày chọn ghi vào phần ?… của địa chỉ, làm `nav` đổi mà vẫn ở trang cũ: không được cuộn lại
    if (last.current === pathname + hash) return;
    last.current = pathname + hash;
    stop.current();
    if (nav === 'POP') return;
    if (hash) {
      // Nội dung phía trên còn đang tải sẽ đẩy mục cần tới đi chỗ khác: canh lại vài lần, thôi ngay khi khách tự cuộn
      const timers = [150, 700, 1500].map((ms) => window.setTimeout(() => document.getElementById(decodeURIComponent(hash.slice(1)))?.scrollIntoView(), ms));
      stop.current = () => timers.forEach((t) => window.clearTimeout(t));
      for (const e of ['wheel', 'touchstart', 'pointerdown', 'keydown']) window.addEventListener(e, stop.current, { once: true, passive: true });
      return;
    }
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [pathname, hash, nav]);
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
        <ScrollManager />
        <Routes>
          <Route path="dang-nhap" element={<LoginPage />} />
          <Route path="dang-ky" element={<RegisterPage />} />
          <Route path="quen-mat-khau" element={<ForgotPasswordPage />} />
          <Route path="xac-minh" element={<VerifyCodePage />} />
          <Route path="dat-lai-mat-khau" element={<ResetPasswordPage />} />
          <Route path="dang-ky-doi-tac" element={<PartnerSignupPage />} />
          <Route path="quan-tri" element={<AdminLayout />}>
            <Route index element={<AdminDashboard />} />
            <Route path="don-hang" element={<Guard perm="booking:manage:all"><BookingsListPage scope={{ kind: 'admin' }} /></Guard>} />
            <Route path="don-hang/:code" element={<Guard perm="booking:manage:all"><BookingManagePage scope={{ kind: 'admin' }} /></Guard>} />
            <Route path="thanh-toan" element={<Guard perm="payment:verify"><AdminPayments /></Guard>} />
            <Route path="san-pham" element={<Guard perm="service:moderate"><ProductsPage scope={{ kind: 'admin' }} /></Guard>} />
            <Route path="san-pham/:kind/:id" element={<Guard perm="service:moderate"><ProductEditorPage scope={{ kind: 'admin' }} /></Guard>} />
            <Route path="lich-gia" element={<Guard perm="inventory:manage"><InventoryPage scope={{ kind: 'admin' }} /></Guard>} />
            <Route path="khuyen-mai" element={<Guard perm="promotion:manage"><PromotionsAdminPage scope={{ kind: 'admin' }} /></Guard>} />
            <Route path="trang-chu" element={<Guard perm="content:manage"><AdminHomeCms /></Guard>} />
            <Route path="cam-nang" element={<Guard perm="content:manage"><AdminJournal /></Guard>} />
            <Route path="bao-cao" element={<Guard perm="finance:manage"><AdminReports /></Guard>} />
            <Route path="cau-hinh" element={<Guard perm="settings:manage"><AdminSettings /></Guard>} />
            <Route path="tu-van" element={<Guard perm="lead:manage"><AdminLeads /></Guard>} />
            {/* Thông báo đã lưu từ trước còn trỏ tới đường dẫn cũ */}
            <Route path="lien-he" element={<Navigate to="/quan-tri/tu-van" replace />} />
            <Route path="danh-gia" element={<Guard perm="review:moderate"><AdminReviews /></Guard>} />
            <Route path="doi-tac" element={<Guard perm="partner:approve"><AdminPartners /></Guard>} />
            <Route path="doi-soat" element={<Guard perm="finance:manage"><AdminSettlements /></Guard>} />
            <Route path="khach-hang" element={<Guard perm="user:manage"><AdminUsers /></Guard>} />
            <Route path="phan-quyen" element={<Guard perm="user:manage"><AdminRoles /></Guard>} />
            <Route path="nhat-ky" element={<Guard perm="audit:view"><AdminAudit /></Guard>} />
            <Route path="sao-luu" element={<Guard perm="data:backup"><AdminBackup /></Guard>} />
            <Route path="thong-bao" element={<AdminNotifications />} />
            <Route path="*" element={<AdminNotFound />} />
          </Route>
          <Route path="doi-tac" element={<PartnerLayout />}>
            <Route index element={<PartnerDashboard />} />
            <Route path="don-hang" element={<PartnerBookings />} />
            <Route path="don-hang/:code" element={<PartnerBookingDetail />} />
            <Route path="san-pham" element={<PartnerProducts />} />
            <Route path="san-pham/:kind/:id" element={<PartnerProductEditor />} />
            <Route path="lich-gia" element={<PartnerInventory />} />
            <Route path="ma-giam-gia" element={<PartnerCoupons />} />
            <Route path="danh-gia" element={<PartnerReviews />} />
            <Route path="doi-soat" element={<PartnerSettlements />} />
            <Route path="ho-so" element={<PartnerProfile />} />
            <Route path="thong-bao" element={<PartnerNotifications />} />
            <Route path="*" element={<AdminNotFound />} />
          </Route>
          <Route element={<SiteLayout />}>
            <Route index element={<HomePage />} />
            <Route path="khach-san" element={<StaysListingPage vertical="hotel" key="hotel" />} />
            <Route path="khach-san/:slug" element={<StayDetailPage vertical="hotel" />} />
            <Route path="villa" element={<StaysListingPage vertical="villa" key="villa" />} />
            <Route path="villa/:slug" element={<StayDetailPage vertical="villa" />} />
            <Route path="du-thuyen" element={<CruiseListingPage />} />
            <Route path="du-thuyen/:slug" element={<CruiseDetailPage />} />
            <Route path="tour" element={<ActivityListingPage key="tour" />} />
            <Route path="tour/:slug" element={<ActivityDetailPage />} />
            <Route path="ve-vui-choi" element={<ActivityListingPage ticketsOnly key="tickets" />} />
            <Route path="ve-vui-choi/:slug" element={<ActivityDetailPage />} />
            <Route path="combo" element={<ComboListingPage />} />
            <Route path="combo/:slug" element={<ComboDetailPage />} />
            <Route path="xe-dua-don" element={<TransferPage />} />
            <Route path="khu-vuc" element={<AreaIndexRedirect />} />
            <Route path="khu-vuc/:slug" element={<AreaPage />} />
            <Route path="cam-nang" element={<JournalListPage />} />
            <Route path="cam-nang/:slug" element={<JournalDetailPage />} />
            <Route path="khuyen-mai" element={<PromotionsPage />} />
            <Route path="khuyen-mai/:slug" element={<PromotionDetailPage />} />
            <Route path="gioi-thieu" element={<AboutPage />} />
            <Route path="lien-he" element={<ContactPage />} />
            <Route path="ho-tro" element={<HelpPage />} />
            <Route path="chinh-sach/:slug" element={<PolicyPage />} />
            <Route path="tim-kiem" element={<SearchPage />} />
            <Route path="dat-dich-vu" element={<CheckoutPage />} />
            <Route path="thanh-toan/:code" element={<PaymentPage />} />
            <Route path="tra-cuu-don-hang" element={<OrderLookupPage />} />
            <Route path="tra-cuu-don-hang/:code" element={<GuestOrderPage />} />
            <Route path="yeu-thich" element={<FavoritesPage />} />
            <Route path="tai-khoan" element={<AccountLayout />}>
              <Route index element={<AccountOverview />} />
              <Route path="don-hang" element={<AccountOrders />} />
              <Route path="don-hang/:id" element={<AccountOrderDetail />} />
              <Route path="danh-gia" element={<AccountReviews />} />
              <Route path="thong-bao" element={<AccountNotifications />} />
              <Route path="ho-so" element={<AccountProfile />} />
            </Route>
            <Route path="ban-quyen-hinh-anh" element={<CreditsPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
      </BrowserRouter>
      <Toaster position="top-center" richColors closeButton toastOptions={{ style: { fontFamily: 'var(--font-sans)' } }} />
    </ErrorBoundary>
  );
}
