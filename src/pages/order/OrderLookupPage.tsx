import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Search, ShieldCheck } from 'lucide-react';
import { Seo } from '@/components/seo/Seo';
import { Breadcrumb } from '@/components/ui/primitives';
import { Button } from '@/components/ui/button';
import { Field, Input } from '@/components/ui/form';
import { PageSkeleton } from '@/components/ui/PageSkeleton';
import { OrderDetail } from '@/features/booking/OrderDetail';
import { useBookingView, useCanView } from '@/features/booking/shared';
import { lookupBooking } from '@/services/bookingResultService';
import { useAuthStore } from '@/stores/authStore';
import { useBookingAccessStore } from '@/stores/bookingAccessStore';

/** Tra cứu đơn cho khách không đăng nhập: cần mã đơn + email hoặc SĐT đã đặt. */
export default function OrderLookupPage() {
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
      <div className="container-page grid gap-10 pb-20 pt-6 sm:pt-10 lg:grid-cols-[1fr_420px]">
        <div className="max-w-xl">
          <Breadcrumb items={[{ label: 'Trang chủ', to: '/' }, { label: 'Tra cứu đơn hàng' }]} />
          <h1 className="text-h1 mt-3">Tra cứu đơn hàng</h1>
          <p className="mt-2 text-[15.5px] text-muted">Nhập mã đơn (dạng HL-123456) trong email xác nhận và email hoặc số điện thoại bạn đã dùng khi đặt.</p>
          <form onSubmit={submit} noValidate className="mt-8 space-y-4 rounded-card border border-line bg-white p-5 sm:p-6">
            <Field label="Mã đơn" required>
              {(p) => <Input {...p} value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="HL-123456" autoComplete="off" className="uppercase tabular-nums" />}
            </Field>
            <Field label="Email hoặc số điện thoại" required>
              {(p) => <Input {...p} value={contact} onChange={(e) => setContact(e.target.value)} placeholder="ban@email.com hoặc 0912 345 678" autoComplete="email" />}
            </Field>
            {error && (
              <p role="alert" className="rounded-[10px] bg-danger-50 px-3.5 py-2.5 text-[14px] text-danger">
                {error}
              </p>
            )}
            <Button type="submit" size="lg" block loading={busy} disabled={busy}>
              <Search aria-hidden />
              Tra cứu
            </Button>
          </form>
          <p className="mt-4 flex items-center gap-2 text-[13.5px] text-muted">
            <ShieldCheck className="size-4 text-success" aria-hidden />
            Chỉ biết mã đơn là không đủ để xem đơn – thông tin của bạn được bảo vệ.
          </p>
        </div>
        <aside className="self-start rounded-card bg-ivory p-6 text-[14.5px]">
          <h2 className="font-semibold text-navy">Có tài khoản?</h2>
          <p className="mt-1 text-muted">Đăng nhập để xem tất cả đơn, lưu thông tin khách và viết đánh giá sau chuyến đi.</p>
          <Button asChild variant="outline" className="mt-4">
            <Link to="/dang-nhap?tiep=/tai-khoan/don-hang">Đăng nhập</Link>
          </Button>
          <h2 className="mt-6 font-semibold text-navy">Không tìm thấy email xác nhận?</h2>
          <p className="mt-1 text-muted">
            Kiểm tra hộp thư Quảng cáo / Spam, hoặc{' '}
            <Link to="/lien-he" className="font-medium text-teal underline">
              liên hệ hỗ trợ
            </Link>{' '}
            kèm số điện thoại đặt chỗ.
          </p>
        </aside>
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
      <div className="container-page pb-20 pt-6 sm:pt-10">
        <Breadcrumb items={[{ label: 'Trang chủ', to: '/' }, { label: 'Tra cứu đơn hàng', to: '/tra-cuu-don-hang' }, { label: view.booking.code }]} />
        <h1 className="text-h2 mt-3">
          Đơn <span className="tabular-nums">{view.booking.code}</span>
        </h1>
        <div className="mt-6">
          <OrderDetail view={view} mode={view.booking.userId ? 'account' : 'guest'} />
        </div>
      </div>
    </>
  );
}
