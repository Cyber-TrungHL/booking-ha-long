import { useId, useState, type ReactNode } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { ArrowRight, ChevronDown, CreditCard, FileCheck2, Hotel, Landmark, Lock, Smartphone } from 'lucide-react';
import { toast } from 'sonner';
import { useSettings } from '@/hooks/useData';
import { Seo } from '@/components/seo/Seo';
import { Button } from '@/components/ui/button';
import { PageSkeleton } from '@/components/ui/PageSkeleton';
import { PAYMENT_STATE, SUPPLIER_STATE, SuccessMark, useBookingView, useCanView, useCountdown } from '@/features/booking/shared';
import { isIllustrative } from '@/features/detail/Gallery';
import { PageHero } from '@/features/scene/PageHero';
import { claimBankTransfer, guestSummary, payOnline } from '@/services/bookingService';
import type { BookingView } from '@/services/bookingResultService';
import { useActor } from '@/stores/authStore';
import { PAYMENT_METHOD_LABEL, VERTICAL_PATH, type BadgeTone } from '@/constants/labels';
import type { OnlineScenario } from '@/types/booking';
import { formatDate, formatDateTime } from '@/utils/date';
import { cn, formatVND } from '@/utils/format';
import { Choice, CopyButton, Part, PriceTable, SummaryHead, SummaryPhoto } from './parts';
import { tidy } from './text';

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
  const done = head.tone === 'success';
  const ride = b.kind === 'transfer';
  const detail = b.userId ? `/tai-khoan/don-hang/${b.id}` : `/tra-cuu-don-hang/${b.code}`;
  // Đơn đã ổn hoặc đang chờ ngân hàng: ô thanh toán thu gọn để khách không trả nhầm lần hai
  const payNow = view.payment === 'unpaid' || view.payment === 'failed';

  const follow = (
    <Part id="track-title" title="Theo dõi đơn của bạn">
      <p className="max-w-[42em] text-[16px] leading-relaxed text-muted">
        Lưu lại mã <strong className="text-navy">{b.code}</strong>. Bạn có thể tra cứu bất cứ lúc nào bằng mã đơn và email {b.guest.email} hoặc số điện thoại đã đặt.
      </p>
      <div className="mt-5 flex flex-wrap gap-3">
        {!done && (
          <Button asChild variant="secondary" size="lg">
            <Link to={detail}>Xem chi tiết đơn</Link>
          </Button>
        )}
        <Button asChild variant={done ? 'secondary' : 'ghost'} size="lg">
          <Link to="/">Tiếp tục khám phá</Link>
        </Button>
      </div>
    </Part>
  );

  return (
    <>
      <Seo title={`Thanh toán đơn ${b.code}`} noindex />
      <p role="status" className="sr-only">
        {head.title}
      </p>

      {done && (
        <PageHero
          className="book-hero paid-hero"
          photo={ride ? 'bai-chay-bridge-3' : b.serviceSnapshot.image}
          title={head.title}
          intro={head.text(view)}
          dock={
            <div className="dock flex flex-col gap-x-10 gap-y-5 p-5 sm:p-6 lg:flex-row lg:items-center lg:py-5">
              <Fact label="Mã đơn">
                <span className="flex flex-wrap items-center gap-x-4 gap-y-2">
                  <span className="text-[26px] tracking-wide lg:text-[28px]">{b.code}</span>
                  <CopyButton value={b.code} label="Mã đơn" />
                </span>
              </Fact>
              <div className="flex gap-x-10 gap-y-4 max-sm:flex-wrap lg:flex-1">
                <Fact label={b.paidAmount ? (view.due ? 'Đã đặt cọc' : 'Đã thanh toán') : 'Trả khi sử dụng'}>{formatVND(b.paidAmount || b.price.total)}</Fact>
                <Fact label={b.kind === 'stay' ? 'Nhận phòng' : b.kind === 'transfer' ? 'Ngày đón' : 'Ngày sử dụng'}>
                  {formatDate(b.startDate)}
                  {b.time ? `, ${b.time}` : ''}
                </Fact>
              </div>
              <Button asChild size="lg" className="text-[16px]">
                <Link to={detail}>
                  Xem chi tiết đơn <ArrowRight aria-hidden />
                </Link>
              </Button>
            </div>
          }
        >
          {!ride && isIllustrative(b.serviceSnapshot.image) && <p className="mt-3 text-[13px] text-white/85">Ảnh minh hoạ</p>}
        </PageHero>
      )}

      <div className={cn('container-wide pb-20 lg:pb-28', done ? 'pt-24 lg:pt-28' : 'pt-8 lg:pt-10')}>
        <div className="grid items-start gap-x-14 gap-y-14 lg:grid-cols-[minmax(0,1fr)_410px] xl:grid-cols-[minmax(0,1fr)_450px] xl:gap-x-24">
          <div className="min-w-0 space-y-14 lg:space-y-16">
            {!done && (
              <div>
                {!payNow || view.payment === 'failed' ? (
                  <div className="mb-5">
                    <SuccessMark tone={head.tone} />
                  </div>
                ) : null}
                <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[16px] text-muted">
                  <span>
                    Mã đơn <span className="font-bold tabular-nums tracking-wide text-navy">{b.code}</span>
                  </span>
                  <CopyButton value={b.code} label="Mã đơn" />
                </div>
                <h1 className="text-h1 mt-3">{head.title}</h1>
                <p className="mt-3 max-w-[42em] text-[17px] leading-relaxed text-muted">{head.text(view)}</p>
                {cd && !payNow && (
                  <p className="mt-3 max-w-[42em] text-[17px] leading-relaxed text-navy" role="timer" aria-live="off">
                    Giữ chỗ còn <strong className="tabular-nums text-teal">{cd.label}</strong>. Sau thời gian này đơn sẽ tự huỷ nếu chưa thanh toán.
                  </p>
                )}
                {view.payment === 'expired' && (
                  <Button asChild variant="cta" size="lg" className="mt-7 h-auto min-h-[56px] whitespace-normal py-3 text-[16px]">
                    <Link to={`${VERTICAL_PATH[b.serviceSnapshot.vertical]}/${b.serviceSnapshot.slug}`}>Đặt lại {b.serviceSnapshot.name}</Link>
                  </Button>
                )}
                {view.canPay && payNow && (
                  <div className="mt-9">
                    <PayBox view={view} cd={cd} />
                  </div>
                )}
              </div>
            )}


            {done && follow}
            <OrderState view={view} />
            {!done && follow}

            {view.canPay && !payNow && (
              <Later label={view.payment === 'pending' ? 'Thanh toán bằng cách khác' : b.paidAmount > 0 ? `Trả nốt phần còn lại ${formatVND(view.nextAmount)}` : `Thanh toán trước ${formatVND(view.nextAmount)}`}>
                <PayBox view={view} cd={cd} />
              </Later>
            )}
          </div>
          <OrderCard view={view} photo={!done || ride} />
        </div>
      </div>
    </>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <p className="text-[15px] font-medium text-muted">{label}</p>
      <div className="mt-0.5 text-[19px] font-bold leading-tight tabular-nums text-navy lg:text-[21px]">{children}</div>
    </div>
  );
}

function Later({ label, children }: { label: string; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <div>
      <button type="button" aria-expanded={open} aria-controls={id} onClick={() => setOpen((v) => !v)} className="flex min-h-[60px] w-full items-center justify-between gap-4 border-y border-line py-4 text-left text-[17px] font-bold text-navy hover:text-teal">
        {label}
        <ChevronDown className={cn('size-5 shrink-0 text-teal transition-transform', open && 'rotate-180')} aria-hidden />
      </button>
      <div id={id} hidden={!open} className="pt-8">
        {open && children}
      </div>
    </div>
  );
}

const TONE: Record<BadgeTone, string> = { neutral: 'text-navy', teal: 'text-teal', navy: 'text-navy', success: 'text-success', warning: 'text-warning', danger: 'text-danger', gold: 'text-gold-700', info: 'text-info' };

/** Ba lớp trạng thái tách bạch: thanh toán, xác nhận nhà cung cấp, voucher. */
function OrderState({ view }: { view: BookingView }) {
  const b = view.booking;
  const pay = PAYMENT_STATE[view.payment];
  const sup = SUPPLIER_STATE[view.supplier];
  const off = view.supplier === 'cancelled' || view.supplier === 'rejected';
  const rows: { icon: typeof Hotel; title: string; value: string; tone: BadgeTone; sub: string }[] = [
    { icon: CreditCard, title: 'Thanh toán', value: pay.label, tone: pay.tone, sub: b.paidAmount ? `Đã trả ${formatVND(b.paidAmount)} trên tổng ${formatVND(b.price.total)}` : view.payment === 'pay_later' ? 'Trả trực tiếp khi sử dụng dịch vụ' : PAYMENT_METHOD_LABEL[b.paymentMethod] },
    { icon: Hotel, title: 'Nhà cung cấp', value: sup.label, tone: sup.tone, sub: b.serviceSnapshot.name },
    { icon: FileCheck2, title: 'Voucher', value: view.voucherReady ? 'Đã phát hành' : off ? 'Không phát hành' : 'Chưa phát hành', tone: view.voucherReady ? 'success' : 'neutral', sub: view.voucherReady ? `Phát hành ${formatDateTime(b.voucherIssuedAt)}` : off ? 'Đơn không còn hiệu lực' : 'Phát hành khi đơn được xác nhận và thanh toán' },
  ];
  return (
    <Part id="state-title" title="Tình trạng đơn">
      <ul className="grid gap-x-8 gap-y-6 sm:grid-cols-3">
        {rows.map((r) => (
          <li key={r.title} className="flex gap-4 sm:block">
            <r.icon className="size-7 shrink-0 text-teal max-sm:mt-0.5" strokeWidth={1.6} aria-hidden />
            <div className="min-w-0 sm:mt-3">
              <p className="text-[15px] text-muted">{r.title}</p>
              <p className={cn('mt-0.5 text-[17px] font-bold leading-snug', TONE[r.tone])}>{r.value}</p>
              <p className="mt-1 text-[15px] leading-normal text-muted">{r.sub}</p>
            </div>
          </li>
        ))}
      </ul>
    </Part>
  );
}

function OrderCard({ view, photo }: { view: BookingView; photo: boolean }) {
  const b = view.booking;
  const row = 'flex justify-between gap-5';
  return (
    <aside aria-label="Tóm tắt đơn" className="book-aside book-card min-w-0">
      {photo && <SummaryPhoto src={b.serviceSnapshot.image} alt={b.serviceSnapshot.name} />}
      <div className="p-5 sm:p-7">
        <SummaryHead title={b.serviceSnapshot.name} option={b.serviceSnapshot.option} address={b.serviceSnapshot.address} />
        <dl className="mt-5 space-y-2.5 text-[15px] [&_dd]:text-right [&_dd]:font-semibold [&_dd]:text-navy [&_dt]:shrink-0 [&_dt]:text-muted">
          <div className={row}>
            <dt>{b.kind === 'stay' ? 'Nhận và trả phòng' : 'Ngày sử dụng'}</dt>
            <dd>
              {formatDate(b.startDate)}
              {b.time ? `, ${b.time}` : ''}
              {b.endDate !== b.startDate ? ` – ${formatDate(b.endDate)}` : ''}
            </dd>
          </div>
          <div className={row}>
            <dt>Khách</dt>
            <dd>{b.kind === 'transfer' ? `${b.adults} hành khách` : tidy(guestSummary({ adults: b.adults, childAges: b.childAges, seniors: b.seniors }))}</dd>
          </div>
          <div className={row}>
            <dt>Người đặt</dt>
            <dd className="min-w-0 break-words">
              {b.guest.fullName}, {b.guest.phone}
            </dd>
          </div>
        </dl>
        <div className="mt-5 border-t border-line pt-5">
          <PriceTable breakdown={b.price} />
        </div>
      </div>
    </aside>
  );
}

function CopyRow({ label, value, display }: { label: string; value: string; display?: string }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-line py-3.5">
      <div className="min-w-0">
        <p className="text-[15px] text-muted">{label}</p>
        <p className="break-words text-[17px] font-bold tabular-nums text-navy">{display ?? value}</p>
      </div>
      <CopyButton value={value} label={label} />
    </div>
  );
}

function PayBox({ view, cd }: { view: BookingView; cd: ReturnType<typeof useCountdown> }) {
  const settings = useSettings();
  const actor = useActor();
  const b = view.booking;
  const bank = settings.bank;
  const bankReady = settings.paymentMethods.bank_transfer && !!(bank.accountNumber && bank.accountName && bank.bankName);
  const methods = [...(settings.paymentMethods.online ? ['online' as const] : []), ...(bankReady ? ['bank' as const] : [])];
  // Cấu hình ngân hàng nạp sau lần vẽ đầu nên suy ra lựa chọn mặc định thay vì chốt ngay
  const [picked, setTab] = useState<'online' | 'bank' | null>(null);
  const tab = picked && methods.includes(picked) ? picked : b.paymentMethod === 'bank_transfer' && bankReady ? 'bank' : (methods[0] ?? 'online');
  const [scenario, setScenario] = useState<OnlineScenario>('success');
  const [busy, setBusy] = useState(false);
  const amount = view.nextAmount;
  const content = b.code.replace('-', '');
  const urgent = !!cd && cd.left < 5 * 60_000;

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

  if (!methods.length)
    return (
      <p className="max-w-[42em] text-[17px] leading-relaxed text-ink">
        Hiện chưa có phương thức thanh toán trực tuyến khả dụng. Vui lòng{' '}
        <Link to="/lien-he" className="font-semibold text-teal underline underline-offset-[3px]">
          liên hệ
        </Link>{' '}
        để được hướng dẫn thanh toán đơn {b.code}.
      </p>
    );

  return (
    <section aria-labelledby="pay-title">
      <div className="flex flex-wrap items-end gap-x-14 gap-y-5">
        <div>
          <h2 id="pay-title" className="text-[17px] font-semibold text-muted">
            Thanh toán {b.paidAmount === 0 && b.paymentPlan === 'deposit' ? 'đặt cọc' : b.paidAmount > 0 ? 'phần còn lại' : 'đơn này'}
          </h2>
          <p className="mt-1 text-[42px] font-bold leading-none tabular-nums text-navy lg:text-[60px]">{formatVND(amount)}</p>
        </div>
        {cd && (
          <div role="timer" aria-live="off">
            <p className="text-[17px] font-semibold text-muted">Giữ chỗ còn</p>
            <p className={cn('mt-1 text-[28px] font-bold leading-none tabular-nums lg:text-[36px]', urgent ? 'text-danger' : 'text-teal')}>{cd.label}</p>
          </div>
        )}
      </div>
      {cd && <p className={cn('mt-4 text-[16px]', urgent ? 'font-semibold text-danger' : 'text-muted')}>Sau thời gian này đơn sẽ tự huỷ nếu chưa thanh toán.</p>}

      {methods.length > 1 && (
        <fieldset className="mt-10 grid gap-3 sm:grid-cols-2">
          <legend className="mb-4 font-serif text-[25px] font-medium text-navy lg:text-[30px]">Bạn muốn trả bằng cách nào?</legend>
          <Choice name="pay-method" checked={tab === 'online'} onChange={() => setTab('online')} icon={<Smartphone strokeWidth={1.7} />} title="Trực tuyến" description="Thẻ hoặc ví điện tử" />
          <Choice name="pay-method" checked={tab === 'bank'} onChange={() => setTab('bank')} icon={<Landmark strokeWidth={1.7} />} title="Chuyển khoản" description={bank.bankName} />
        </fieldset>
      )}

      {tab === 'online' ? (
        <div className="mt-8">
          {settings.demoMode && (
            <>
              <p className="max-w-[46em] rounded-[16px] bg-info-50 px-5 py-4 text-[15px] leading-relaxed text-info">
                <strong>Cổng thanh toán mô phỏng.</strong> Bản trình diễn không kết nối cổng thật và không trừ tiền. Chọn kết quả giao dịch để kiểm thử từng trạng thái của đơn.
              </p>
              <fieldset className="mt-6">
                <legend className="mb-3 text-[16px] font-bold text-navy">Kết quả giao dịch mô phỏng</legend>
                <div className="grid grid-cols-2 gap-2.5 sm:gap-3 xl:grid-cols-4">
                  {(
                    [
                      ['success', 'Thành công'],
                      ['failed', 'Thất bại'],
                      ['pending', 'Chờ ngân hàng xử lý'],
                      ['expired', 'Hết hạn phiên'],
                    ] as const
                  ).map(([v, l]) => (
                    <Choice key={v} name="scenario" checked={scenario === v} onChange={() => setScenario(v)} title={l} className="gap-3 p-4 sm:p-4 [&_.font-bold]:text-[16px]" />
                  ))}
                </div>
              </fieldset>
            </>
          )}
          <div className="book-bar mt-8">
            <Button variant="cta" size="lg" loading={busy} disabled={busy} onClick={() => run(() => payOnline(b.id, settings.demoMode ? scenario : 'success', actor))} className="h-[58px] w-full text-[17px] lg:w-auto lg:min-w-[360px] lg:px-8">
              {!busy && <Lock aria-hidden />}
              Thanh toán {formatVND(amount)}
            </Button>
          </div>
        </div>
      ) : (
        <div className="mt-8">
          <div className="grid gap-x-10 gap-y-6 md:grid-cols-[240px_1fr]">
            <div className="text-center">
              {bank.bankBin ? (
                <img
                  src={`https://img.vietqr.io/image/${bank.bankBin}-${bank.accountNumber}-compact2.png?amount=${amount}&addInfo=${encodeURIComponent(content)}&accountName=${encodeURIComponent(bank.accountName)}`}
                  alt={`Mã VietQR chuyển ${formatVND(amount)} tới ${bank.accountName}`}
                  width={240}
                  height={284}
                  className="mx-auto rounded-[16px] shadow-[0_0_0_1px_var(--color-line)]"
                />
              ) : (
                <div className="grid place-content-center gap-3 rounded-[16px] bg-ivory p-6 text-[15px] leading-relaxed text-muted md:aspect-square">
                  <Landmark className="mx-auto size-9 text-teal" strokeWidth={1.6} aria-hidden />
                  Chưa cấu hình mã BIN ngân hàng nên không tạo mã QR. Vui lòng nhập tay theo thông tin chuyển khoản.
                </div>
              )}
              {bank.bankBin && <p className="mt-3 text-[15px] text-muted">Quét bằng ứng dụng ngân hàng</p>}
            </div>
            <div className="min-w-0 border-t border-line">
              <CopyRow label="Ngân hàng" value={bank.bankName} display={`${bank.bankName}${bank.branch ? ` – ${bank.branch}` : ''}`} />
              <CopyRow label="Số tài khoản" value={bank.accountNumber} />
              <CopyRow label="Chủ tài khoản" value={bank.accountName} />
              <CopyRow label="Số tiền" value={String(amount)} display={formatVND(amount)} />
              <CopyRow label="Nội dung chuyển khoản" value={content} />
              <p className="mt-4 text-[15px] leading-relaxed text-muted">Ghi đúng nội dung để hệ thống đối soát nhanh. Sau khi chuyển, bấm nút bên dưới để thông báo cho chúng tôi.</p>
            </div>
          </div>
          <div className="book-bar mt-8 lg:flex lg:justify-end">
            <Button variant="cta" size="lg" loading={busy} disabled={busy} onClick={() => run(async () => (await claimBankTransfer(b.id, actor), toast.success('Đã ghi nhận, chúng tôi sẽ đối soát và xác nhận sớm')))} className="h-[58px] w-full text-[17px] lg:w-auto lg:min-w-[320px]">
              Tôi đã chuyển khoản
            </Button>
          </div>
        </div>
      )}
    </section>
  );
}
