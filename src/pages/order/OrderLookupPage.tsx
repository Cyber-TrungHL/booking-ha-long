import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Search, ShieldCheck } from 'lucide-react';
import { Seo } from '@/components/seo/Seo';
import { Breadcrumb } from '@/components/ui/primitives';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/form';
import { PageSkeleton } from '@/components/ui/PageSkeleton';
import { FormError } from '@/features/account/AuthShell';
import { BIG_FORM } from '@/features/account/bigForm';
import { OrderDetail } from '@/features/booking/OrderDetail';
import { useBookingView, useCanView } from '@/features/booking/shared';
import { MotionButton } from '@/features/scene/PageHero';
import { ReliefPhoto } from '@/features/scene/ReliefPhoto';
import { lookupBooking } from '@/services/bookingResultService';
import { useAuthStore } from '@/stores/authStore';
import { useBookingAccessStore } from '@/stores/bookingAccessStore';
import { useOverlayHeader } from '@/stores/heroStore';
import { cn } from '@/utils/format';
import '@/styles/account.css';

/** Tra cứu đơn cho khách không đăng nhập: cần mã đơn + email hoặc SĐT đã đặt. */
export default function OrderLookupPage() {
  useOverlayHeader();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const grant = useBookingAccessStore((s) => s.grant);
  const [code, setCode] = useState(params.get('ma') ?? '');
  const [contact, setContact] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const c = await lookupBooking(code, contact);
      grant(c);
      navigate(`/tra-cuu-don-hang/${c}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Không tra cứu được');
    } finally {
      setBusy(false);
    }
  };
  return (
    <>
      <Seo title="Tra cứu đơn hàng" description="Tra cứu tình trạng đơn đặt du thuyền, khách sạn, tour tại Booking Hạ Long bằng mã đơn và email hoặc số điện thoại." />
      <section data-hero className="page-hero lookup-hero" aria-labelledby="page-title">
        <ReliefPhoto src="cruise-morning" position="62% 55%" priority />
        <div className="page-hero-veil" aria-hidden />
        <div className="lookup-body container-wide">
          <div className="lookup-head">
            <Breadcrumb light items={[{ label: 'Trang chủ', to: '/' }, { label: 'Tra cứu đơn hàng' }]} className="mb-3 max-sm:hidden" />
            <h1 id="page-title" className="page-hero-title">
              Tra cứu đơn hàng
            </h1>
            <p className="page-hero-intro max-w-[33em]">Nhập mã đơn (dạng HL-123456) trong email xác nhận và email hoặc số điện thoại bạn đã dùng khi đặt.</p>
          </div>
          <form onSubmit={submit} noValidate className={cn('dock lookup-form space-y-4', BIG_FORM)}>
            <Field label="Mã đơn" required>
              {(p) => <Input {...p} value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="HL-123456" autoComplete="off" className="uppercase tabular-nums" />}
            </Field>
            <Field label="Email hoặc số điện thoại" required>
              {(p) => <Input {...p} value={contact} onChange={(e) => setContact(e.target.value)} placeholder="ban@email.com hoặc 0912 345 678" autoComplete="email" />}
            </Field>
            {error && <FormError>{error}</FormError>}
            <Button type="submit" variant="cta" size="lg" block loading={busy} disabled={busy}>
              <Search aria-hidden />
              Tra cứu
            </Button>
            <p className="flex gap-2 text-[14.5px] leading-snug text-muted">
              <ShieldCheck className="size-[18px] shrink-0 text-success" aria-hidden />
              Chỉ biết mã đơn là không đủ để xem đơn. Thông tin của bạn được bảo vệ.
            </p>
          </form>
        </div>
        <MotionButton className="page-hero-motion" />
      </section>
      <div className="container-wide grid gap-10 py-14 md:grid-cols-2 lg:gap-20 lg:py-20">
        <section>
          <h2 className="font-serif text-[26px] font-medium lg:text-[30px]">Có tài khoản?</h2>
          <p className="mt-2 max-w-[34em] text-[16px] text-muted">Đăng nhập để xem tất cả đơn, lưu thông tin khách và viết đánh giá sau chuyến đi.</p>
          <Button asChild variant="secondary" className="mt-5">
            <Link to="/dang-nhap?tiep=/tai-khoan/don-hang">Đăng nhập</Link>
          </Button>
        </section>
        <section>
          <h2 className="font-serif text-[26px] font-medium lg:text-[30px]">Không tìm thấy email xác nhận?</h2>
          <p className="mt-2 max-w-[34em] text-[16px] text-muted">
            Kiểm tra hộp thư Quảng cáo / Spam, hoặc{' '}
            <Link to="/lien-he" className="font-semibold text-teal underline underline-offset-2">
              liên hệ hỗ trợ
            </Link>{' '}
            kèm số điện thoại đặt chỗ.
          </p>
        </section>
      </div>
    </>
  );
}

export function GuestOrderPage() {
  const { code = '' } = useParams();
  const view = useBookingView(code);
  const canView = useCanView(view);
  const user = useAuthStore((s) => s.user);
  if (view === undefined) return <PageSkeleton />;
  if (!view || !canView) return <Navigate to={`/tra-cuu-don-hang?ma=${encodeURIComponent(code.toUpperCase())}`} replace />;
  if (user && view.booking.userId === user.id) return <Navigate to={`/tai-khoan/don-hang/${view.booking.id}`} replace />;
  return (
    <>
      <Seo title={`Đơn ${view.booking.code}`} noindex />
      <OrderDetail view={view} mode={view.booking.userId ? 'account' : 'guest'} crumbs={[{ label: 'Trang chủ', to: '/' }, { label: 'Tra cứu đơn hàng', to: '/tra-cuu-don-hang' }, { label: view.booking.code }]} />
    </>
  );
}
