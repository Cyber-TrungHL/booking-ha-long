import { useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { Clock, Copy, Landmark, Mail, Smartphone } from 'lucide-react';
import { toast } from 'sonner';
import { useSettings } from '@/hooks/useData';
import { Seo } from '@/components/seo/Seo';
import { Button } from '@/components/ui/button';
import { RadioCard } from '@/components/ui/form';
import { Tabs } from '@/components/ui/primitives';
import { PageSkeleton } from '@/components/ui/PageSkeleton';
import { BookingSummaryCard, StatusTrio, SuccessMark, useBookingView, useCanView, useCountdown } from '@/features/booking/shared';
import { claimBankTransfer, payOnline } from '@/services/bookingService';
import type { BookingView } from '@/services/bookingResultService';
import { useActor } from '@/stores/authStore';
import { VERTICAL_PATH } from '@/constants/labels';
import type { OnlineScenario } from '@/types/booking';
import { formatDate } from '@/utils/date';
import { formatVND } from '@/utils/format';

export default function PaymentPage() {
  const { code = '' } = useParams();
  const view = useBookingView(code);
  const canView = useCanView(view);
  if (view === undefined) return <PageSkeleton />;
  if (!view || !canView) return <Navigate to={`/tra-cuu-don-hang?ma=${encodeURIComponent(code.toUpperCase())}`} replace />;
  return <Payment view={view} />;
}

const HEAD: Record<string, { tone: 'success' | 'warning' | 'danger' | 'info'; title: string; text: (v: BookingView) => string }> = {
  paid: { tone: 'success', title: 'Thanh toán thành công', text: (v) => (v.supplier === 'confirmed' ? 'Đơn đã được xác nhận. Voucher đã gửi tới email của bạn.' : 'Chúng tôi đã nhận thanh toán. Nhà cung cấp sẽ xác nhận đơn trong giờ làm việc, bạn sẽ nhận email ngay khi có kết quả.') },
  deposit: { tone: 'success', title: 'Đặt cọc thành công', text: (v) => `Đã nhận ${formatVND(v.booking.paidAmount)}. Phần còn lại ${formatVND(v.due)} thanh toán trước ngày ${formatDate(v.booking.startDate)}.` },
  verifying: { tone: 'info', title: 'Đã ghi nhận chuyển khoản', text: () => 'Bộ phận kế toán đang đối soát giao dịch, thường trong 15–60 phút giờ làm việc. Chỗ của bạn được giữ trong thời gian này.' },
  pending: { tone: 'warning', title: 'Giao dịch đang chờ xử lý', text: () => 'Ngân hàng chưa trả kết quả. Không thanh toán lại để tránh trừ tiền hai lần; trạng thái sẽ tự cập nhật.' },
  failed: { tone: 'danger', title: 'Thanh toán chưa thành công', text: () => 'Bạn chưa bị trừ tiền. Hãy thử lại hoặc chọn phương thức khác trong thời gian giữ chỗ.' },
  expired: { tone: 'danger', title: 'Đơn đã hết thời gian giữ chỗ', text: () => 'Đơn đã tự huỷ vì chưa được thanh toán đúng hạn. Bạn có thể đặt lại nếu còn chỗ.' },
  pay_later: { tone: 'success', title: 'Đặt chỗ thành công', text: (v) => (v.supplier === 'confirmed' ? 'Đơn đã được xác nhận. Bạn thanh toán trực tiếp khi sử dụng dịch vụ.' : 'Nhà cung cấp sẽ xác nhận trong giờ làm việc. Bạn thanh toán trực tiếp khi sử dụng dịch vụ.') },
  unpaid: { tone: 'warning', title: 'Hoàn tất thanh toán để giữ chỗ', text: () => 'Đơn đã được tạo và đang giữ chỗ cho bạn.' },
  refund: { tone: 'info', title: 'Đơn đã huỷ', text: (v) => (v.booking.paymentStatus === 'Refunded' ? 'Tiền đã được hoàn về tài khoản của bạn.' : 'Yêu cầu hoàn tiền đang được xử lý.') },
};

function Payment({ view }: { view: BookingView }) {
  const b = view.booking;
  const cd = useCountdown(view.canPay && b.paidAmount === 0 ? b.holdExpiresAt : null);
  const head = b.status === 'Cancelled' && view.payment !== 'expired' && view.payment !== 'refund' ? { tone: 'danger' as const, title: 'Đơn đã huỷ', text: () => b.cancelReason ?? '' } : b.status === 'Rejected' ? { tone: 'danger' as const, title: 'Nhà cung cấp không nhận đơn', text: () => b.cancelReason ?? 'Nếu bạn đã thanh toán, tiền sẽ được hoàn đầy đủ.' } : HEAD[view.payment];
  const productPath = `${VERTICAL_PATH[b.serviceSnapshot.vertical]}/${b.serviceSnapshot.slug}`;

  return (
    <>
      <Seo title={`Thanh toán đơn ${b.code}`} noindex />
      <div className="container-page pb-20 pt-6 sm:pt-10">
        <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_400px] xl:gap-12">
          <div className="min-w-0 space-y-6">
            <header className="flex flex-col gap-4 sm:flex-row sm:items-start">
              <SuccessMark tone={head.tone} />
              <div className="min-w-0">
                <p className="text-[13.5px] font-medium text-muted">
                  Đơn <span className="font-semibold tabular-nums text-navy">{b.code}</span>
                </p>
                <h1 className="text-h2 mt-1" aria-live="polite">
                  {head.title}
                </h1>
                <p className="mt-2 max-w-2xl text-[15px] text-muted">{head.text(view)}</p>
              </div>
            </header>

            {cd && (
              <div className={`flex items-center gap-3 rounded-card px-4 py-3 ${cd.left < 5 * 60_000 ? 'bg-danger-50 text-danger' : 'bg-warning-50 text-[#6d3e04]'}`} role="timer" aria-live="off">
                <Clock className="size-5 shrink-0" aria-hidden />
                <p className="text-[14.5px]">
                  Thời gian giữ chỗ còn <span className="font-bold tabular-nums">{cd.label}</span>. Sau thời gian này đơn sẽ tự huỷ nếu chưa thanh toán.
                </p>
              </div>
            )}

            <StatusTrio view={view} />

            {view.canPay && <PayBox view={view} />}

            {view.payment === 'expired' && (
              <Button asChild size="lg">
                <Link to={productPath}>Đặt lại {b.serviceSnapshot.name}</Link>
              </Button>
            )}

            <div className="rounded-card border border-line bg-ivory p-5 text-[14.5px]">
              <p className="flex items-center gap-2 font-semibold text-navy">
                <Mail className="size-4" aria-hidden />
                Theo dõi đơn của bạn
              </p>
              <p className="mt-1 text-muted">
                Lưu lại mã <strong className="text-navy">{b.code}</strong>. Bạn có thể tra cứu bất cứ lúc nào bằng mã đơn và email {b.guest.email} hoặc số điện thoại đã đặt.
              </p>
              <div className="mt-3 flex flex-wrap gap-3">
                <Button asChild variant="outline" size="sm">
                  <Link to={b.userId ? `/tai-khoan/don-hang/${b.id}` : `/tra-cuu-don-hang/${b.code}`}>Xem chi tiết đơn</Link>
                </Button>
                <Button asChild variant="ghost" size="sm">
                  <Link to="/">Tiếp tục khám phá</Link>
                </Button>
              </div>
            </div>
          </div>
          <BookingSummaryCard view={view} />
        </div>
      </div>
    </>
  );
}

function CopyRow({ label, value, display }: { label: string; value: string; display?: string }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-line py-3 last:border-b-0">
      <div className="min-w-0">
        <p className="text-[12.5px] text-muted">{label}</p>
        <p className="truncate font-semibold tabular-nums text-navy">{display ?? value}</p>
      </div>
      <button
        type="button"
        onClick={() => navigator.clipboard.writeText(value).then(() => toast.success(`Đã sao chép ${label.toLowerCase()}`), () => toast.error('Không sao chép được'))}
        className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-button border border-line px-3 text-[13.5px] font-medium text-navy hover:border-teal hover:text-teal"
        aria-label={`Sao chép ${label}`}
      >
        <Copy className="size-4" aria-hidden />
        Sao chép
      </button>
    </div>
  );
}

function PayBox({ view }: { view: BookingView }) {
  const settings = useSettings();
  const actor = useActor();
  const b = view.booking;
  const bank = settings.bank;
  const bankReady = settings.paymentMethods.bank_transfer && !!(bank.accountNumber && bank.accountName && bank.bankName);
  const onlineReady = settings.paymentMethods.online;
  const tabs = [...(onlineReady ? [{ value: 'online' as const, label: 'Trực tuyến' }] : []), ...(bankReady ? [{ value: 'bank' as const, label: 'Chuyển khoản' }] : [])];
  const [tab, setTab] = useState<'online' | 'bank'>(b.paymentMethod === 'bank_transfer' && bankReady ? 'bank' : tabs[0]?.value ?? 'online');
  const [scenario, setScenario] = useState<OnlineScenario>('success');
  const [busy, setBusy] = useState(false);
  const amount = view.nextAmount;
  const content = b.code.replace('-', '');

  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    try {
      await fn();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Đã có lỗi xảy ra');
    } finally {
      setBusy(false);
    }
  };

  if (!tabs.length)
    return (
      <div className="rounded-card border border-line bg-white p-5 text-[14.5px] text-muted">
        Hiện chưa có phương thức thanh toán trực tuyến khả dụng. Vui lòng{' '}
        <Link to="/lien-he" className="font-semibold text-teal underline">
          liên hệ
        </Link>{' '}
        để được hướng dẫn thanh toán đơn {b.code}.
      </div>
    );

  return (
    <section className="rounded-card border border-line bg-white p-5 sm:p-6" aria-labelledby="pay-title">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="pay-title" className="text-[18px] font-semibold text-navy">
            Thanh toán {b.paidAmount === 0 && b.paymentPlan === 'deposit' ? 'đặt cọc' : b.paidAmount > 0 ? 'phần còn lại' : ''}
          </h2>
          <p className="text-[26px] font-bold tabular-nums text-teal">{formatVND(amount)}</p>
        </div>
        {tabs.length > 1 && <Tabs ariaLabel="Phương thức thanh toán" variant="pill" items={tabs} value={tab} onChange={setTab} />}
      </div>

      {tab === 'online' ? (
        <div className="mt-5">
          {settings.demoMode && (
            <p className="mb-4 rounded-[12px] bg-info-50 px-4 py-3 text-[13.5px] text-info">
              <strong>Cổng thanh toán mô phỏng.</strong> Bản trình diễn không kết nối cổng thật và không trừ tiền. Chọn kết quả giao dịch để kiểm thử từng trạng thái của đơn.
            </p>
          )}
          {settings.demoMode ? (
            <fieldset>
              <legend className="mb-2 text-[14px] font-medium text-navy">Kết quả giao dịch mô phỏng</legend>
              <div className="grid gap-2 sm:grid-cols-2">
                {(
                  [
                    ['success', 'Thành công'],
                    ['failed', 'Thất bại'],
                    ['pending', 'Chờ ngân hàng xử lý'],
                    ['expired', 'Hết hạn phiên'],
                  ] as const
                ).map(([v, l]) => (
                  <RadioCard key={v} name="scenario" checked={scenario === v} onChange={() => setScenario(v)} title={l} className="py-3" />
                ))}
              </div>
            </fieldset>
          ) : null}
          <Button size="lg" block className="mt-5" loading={busy} disabled={busy} onClick={() => run(() => payOnline(b.id, settings.demoMode ? scenario : 'success', actor))}>
            <Smartphone aria-hidden />
            Thanh toán {formatVND(amount)}
          </Button>
        </div>
      ) : (
        <div className="mt-5 grid gap-6 md:grid-cols-[220px_1fr]">
          <div className="text-center">
            {bank.bankBin ? (
              <img
                src={`https://img.vietqr.io/image/${bank.bankBin}-${bank.accountNumber}-compact2.png?amount=${amount}&addInfo=${encodeURIComponent(content)}&accountName=${encodeURIComponent(bank.accountName)}`}
                alt={`Mã VietQR chuyển ${formatVND(amount)} tới ${bank.accountName}`}
                width={220}
                height={260}
                className="mx-auto rounded-[12px] border border-line"
              />
            ) : (
              <div className="grid aspect-square place-items-center rounded-[12px] border border-dashed border-line-strong bg-ivory p-4 text-[13px] text-muted">
                <Landmark className="mx-auto size-8 text-teal" aria-hidden />
                Chưa cấu hình mã BIN ngân hàng nên không tạo mã QR. Vui lòng chuyển khoản theo thông tin bên cạnh.
              </div>
            )}
            <p className="mt-2 text-[12.5px] text-muted">Quét bằng ứng dụng ngân hàng</p>
          </div>
          <div>
            <CopyRow label="Ngân hàng" value={bank.bankName} display={`${bank.bankName}${bank.branch ? ` – ${bank.branch}` : ''}`} />
            <CopyRow label="Số tài khoản" value={bank.accountNumber} />
            <CopyRow label="Chủ tài khoản" value={bank.accountName} />
            <CopyRow label="Số tiền" value={String(amount)} display={formatVND(amount)} />
            <CopyRow label="Nội dung chuyển khoản" value={content} />
            <p className="mt-3 text-[13px] text-muted">Ghi đúng nội dung để hệ thống đối soát nhanh. Sau khi chuyển, bấm nút bên dưới để thông báo cho chúng tôi.</p>
            <Button size="lg" block className="mt-4" loading={busy} disabled={busy} onClick={() => run(async () => (await claimBankTransfer(b.id, actor), toast.success('Đã ghi nhận, chúng tôi sẽ đối soát và xác nhận sớm')))}>
              Tôi đã chuyển khoản
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}
