import { useState } from 'react';
import { Link } from 'react-router-dom';
import { CalendarClock, CreditCard, Printer, QrCode, Star, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import { useLive, useSettings } from '@/hooks/useData';
import { Button } from '@/components/ui/button';
import { Field, Input, Select, Textarea } from '@/components/ui/form';
import { Modal } from '@/components/ui/overlay';
import { cancelBooking, canCustomerCancel, previewCancellation, requestChange, submitReview } from '@/services/bookingWorkflow';
import type { BookingView } from '@/services/bookingResultService';
import { useActor } from '@/stores/authStore';
import { BOOKING_STATUS_LABEL, PAYMENT_METHOD_LABEL, TRAVELER_TYPE_LABEL, VERTICAL_PATH } from '@/constants/labels';
import type { TravelerType } from '@/types/models';
import { formatDate, formatDateTime, todayISO } from '@/utils/date';
import { cn, formatVND } from '@/utils/format';
import { PageHero } from '@/features/scene/PageHero';
import { OrderProgress } from './OrderProgress';
import { NextStep, TripPanel } from './TripPanel';
import { BookingFacts, bookingDates, commas } from './shared';

const PAY_STATUS: Record<string, string> = { success: 'Thành công', failed: 'Thất bại', pending: 'Đang xử lý', expired: 'Hết hạn', awaiting_verification: 'Chờ đối soát', rejected: 'Bị từ chối', refunded: 'Đã hoàn' };

const PANEL = 'text-[22px] font-bold text-navy';

/**
 * Chi tiết đơn cho khách: trạng thái, thanh toán, voucher, huỷ / đổi lịch, đánh giá.
 * Có `crumbs` (trang tra cứu) thì ảnh mở đầu trải hết chiều rộng màn hình, không thì nằm gọn trong cột nội dung.
 */
export function OrderDetail({ view, mode, crumbs }: { view: BookingView; mode: 'guest' | 'account'; crumbs?: { label: string; to?: string }[] }) {
  const b = view.booking;
  const [dialog, setDialog] = useState<null | 'cancel' | 'change' | 'voucher' | 'review'>(null);
  const cancellable = canCustomerCancel(b);
  const changeable = cancellable && b.changeRequest?.status !== 'pending';
  const reviewable = mode === 'account' && ['CheckedOut', 'Completed'].includes(b.status) && !b.reviewed;
  const hasActions = view.canPay || view.voucherReady || reviewable || changeable || cancellable;

  const title = (
    <>
      <span className="mb-2 block font-sans text-[17px] font-semibold tracking-normal text-white/90">
        Đơn <span className="tabular-nums">{b.code}</span>
      </span>
      {b.serviceSnapshot.name}
    </>
  );
  const intro = (
    <>
      {b.serviceSnapshot.option}, <span className="whitespace-nowrap">{bookingDates(b)}</span>
    </>
  );
  const dock = (
    <NextStep view={view}>
      {hasActions && (
        <>
          {view.canPay && (
            <Button asChild variant="cta" className="trip-main">
              <Link to={`/thanh-toan/${b.code}`}>
                <CreditCard aria-hidden />
                Thanh toán {formatVND(view.nextAmount)}
              </Link>
            </Button>
          )}
          {view.voucherReady && (
            <Button variant={view.canPay ? 'secondary' : 'primary'} onClick={() => setDialog('voucher')}>
              <QrCode aria-hidden />
              Xem voucher
            </Button>
          )}
          {reviewable && (
            <Button onClick={() => setDialog('review')}>
              <Star aria-hidden />
              Viết đánh giá
            </Button>
          )}
          {changeable && (
            <Button variant="outline" onClick={() => setDialog('change')}>
              <CalendarClock aria-hidden />
              Yêu cầu đổi lịch
            </Button>
          )}
          {cancellable && (
            <Button variant="ghost" className="text-danger hover:bg-danger-50" onClick={() => setDialog('cancel')}>
              <XCircle aria-hidden />
              Huỷ đơn
            </Button>
          )}
        </>
      )}
    </NextStep>
  );

  return (
    <>
      {crumbs ? (
        <PageHero photo={b.serviceSnapshot.image} crumbs={crumbs} title={title} intro={intro} dock={<div className="dock">{dock}</div>} className="order-hero" />
      ) : (
        <TripPanel view={view} low dock={dock}>
          <h1 className="trip-title">{title}</h1>
          <p className="mt-2 text-[16px] text-white/90 lg:text-[17px]">{intro}</p>
        </TripPanel>
      )}

      <div className={cn('space-y-10 lg:space-y-14', crumbs ? 'container-wide pb-20 pt-20 lg:pb-28 lg:pt-24' : 'pt-10 lg:pt-12')}>
        <OrderProgress view={view} />

        {b.changeRequest && (
          <p className={cn('rounded-[16px] px-5 py-4 text-[15px]', b.changeRequest.status === 'pending' ? 'bg-warning-50 text-[#6d3e04]' : b.changeRequest.status === 'approved' ? 'bg-success-50 text-success' : 'bg-danger-50 text-danger')}>
            <strong>Yêu cầu đổi lịch {b.changeRequest.status === 'pending' ? 'đang chờ xử lý' : b.changeRequest.status === 'approved' ? 'đã được chấp nhận' : 'không được chấp nhận'}:</strong> {formatDate(b.changeRequest.newStartDate)}
            {b.changeRequest.newEndDate && b.changeRequest.newEndDate !== b.changeRequest.newStartDate ? ` – ${formatDate(b.changeRequest.newEndDate)}` : ''}. {b.changeRequest.reason}
          </p>
        )}

        <div className={cn('grid items-start gap-10', mode === 'account' && !crumbs ? 'xl:grid-cols-[minmax(0,1fr)_372px] xl:gap-14' : 'lg:grid-cols-[minmax(0,1fr)_400px] lg:gap-12 xl:gap-20')}>
          <div className="min-w-0 space-y-10 lg:space-y-12">
            <section aria-labelledby="items-title">
              <h2 id="items-title" className={PANEL}>
                Chi tiết dịch vụ
              </h2>
              <ul className="mt-3 divide-y divide-line">
                {view.items.map((it) => (
                  <li key={it.id} className="flex justify-between gap-4 py-4 text-[16px]">
                    <span className="font-semibold text-navy">
                      {it.name}
                      <span className="block text-[15px] font-normal text-muted">
                        Số lượng {it.quantity}
                        {it.nights ? `, ${it.nights} đêm` : ''}
                        {it.date ? `, ${formatDate(it.date)}` : ''}
                        {it.time ? ` ${it.time}` : ''}
                      </span>
                    </span>
                    <span className="shrink-0 tabular-nums text-ink">{formatVND(it.amount)}</span>
                  </li>
                ))}
              </ul>
              {(b.specialRequest || b.traveler || b.transfer || b.arrivalTime) && (
                <dl className="mt-3 grid gap-4 border-t border-line pt-5 text-[15px] sm:grid-cols-2">
                  {b.traveler && (
                    <div>
                      <dt className="text-muted">Người sử dụng</dt>
                      <dd className="text-navy">
                        {b.traveler.fullName}
                        {b.traveler.phone ? `, ${b.traveler.phone}` : ''}
                      </dd>
                    </div>
                  )}
                  {b.arrivalTime && (
                    <div>
                      <dt className="text-muted">Giờ đến dự kiến</dt>
                      <dd className="text-navy">{b.arrivalTime}</dd>
                    </div>
                  )}
                  {b.transfer && (
                    <>
                      <div>
                        <dt className="text-muted">Điểm đón</dt>
                        <dd className="text-navy">{b.transfer.pickupAddress}</dd>
                      </div>
                      <div>
                        <dt className="text-muted">Điểm trả</dt>
                        <dd className="text-navy">{b.transfer.dropoffAddress}</dd>
                      </div>
                    </>
                  )}
                  {b.specialRequest && (
                    <div className="sm:col-span-2">
                      <dt className="text-muted">Yêu cầu đặc biệt</dt>
                      <dd className="text-navy">{b.specialRequest}</dd>
                    </div>
                  )}
                </dl>
              )}
            </section>

            {view.payments.length > 0 && (
              <section aria-labelledby="pays-title">
                <h2 id="pays-title" className={PANEL}>
                  Lịch sử thanh toán
                </h2>
                <ul className="mt-3 divide-y divide-line text-[15px]">
                  {view.payments.map((p) => (
                    <li key={p.id} className="flex flex-wrap justify-between gap-x-4 gap-y-1 py-4">
                      <span>
                        <span className="text-[16px] font-semibold text-navy">{PAYMENT_METHOD_LABEL[p.method]}</span>
                        {p.isSimulated && <span className="ml-2 rounded-full bg-info-50 px-2 py-0.5 text-[13px] font-semibold text-info">mô phỏng</span>}
                        <span className="block text-muted">
                          {PAY_STATUS[p.status] ?? p.status}, {formatDateTime(p.createdAt)}
                        </span>
                      </span>
                      <span className="text-[16px] tabular-nums text-ink">{formatVND(p.amount)}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <section aria-labelledby="hist-title">
              <h2 id="hist-title" className={PANEL}>
                Diễn biến đơn
              </h2>
              <ol className="mt-3 divide-y divide-line">
                {[...view.history].reverse().map((h) => (
                  <li key={h.id} className="flex flex-col gap-x-6 py-4 sm:flex-row">
                    <span className="shrink-0 text-[15px] tabular-nums text-muted sm:w-36">{formatDateTime(h.createdAt)}</span>
                    <span>
                      <span className="block text-[16px] font-semibold text-navy">{BOOKING_STATUS_LABEL[h.toStatus]}</span>
                      <span className="text-[15px] text-muted">
                        {h.actorName}
                        {h.note ? `, ${commas(h.note)}` : ''}
                      </span>
                    </span>
                  </li>
                ))}
              </ol>
            </section>
          </div>

          <aside className={cn('rounded-[22px] bg-ivory p-5 sm:p-7 lg:sticky lg:top-28', mode === 'account' && !crumbs && 'max-xl:static max-xl:order-first', crumbs && 'max-lg:order-first')} aria-label="Thông tin đặt chỗ">
            <BookingFacts view={view} />
            <p className="mt-5 text-[15px] text-muted">
              {b.serviceSnapshot.address}
              <span className="block">Đặt lúc {formatDateTime(b.createdAt)}</span>
            </p>
            <Link to={`${VERTICAL_PATH[b.serviceSnapshot.vertical]}/${b.serviceSnapshot.slug}`} className="mt-1 inline-flex min-h-11 items-center text-[15px] font-semibold text-teal hover:underline">
              Xem trang dịch vụ
            </Link>
          </aside>
        </div>
      </div>

      <CancelDialog view={view} open={dialog === 'cancel'} onClose={() => setDialog(null)} guest={mode === 'guest'} />
      <ChangeDialog view={view} open={dialog === 'change'} onClose={() => setDialog(null)} guest={mode === 'guest'} />
      <VoucherDialog view={view} open={dialog === 'voucher'} onClose={() => setDialog(null)} />
      {reviewable && <ReviewDialog view={view} open={dialog === 'review'} onClose={() => setDialog(null)} />}
    </>
  );
}

function CancelDialog({ view, open, onClose, guest }: { view: BookingView; open: boolean; onClose: () => void; guest: boolean }) {
  const actor = useActor();
  const b = view.booking;
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const preview = useLive(() => (open ? previewCancellation(b) : null), [open, b]);
  const submit = async () => {
    setBusy(true);
    try {
      await cancelBooking(b.id, actor, reason, { guestAccess: guest });
      toast.success(`Đã huỷ đơn ${b.code}`);
      onClose();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Không huỷ được đơn');
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal
      open={open}
      onOpenChange={(v) => !v && onClose()}
      title={`Huỷ đơn ${b.code}`}
      footer={
        <div className="flex justify-end gap-3">
          <Button variant="ghost" onClick={onClose}>
            Giữ đơn
          </Button>
          <Button variant="danger" loading={busy} disabled={busy || !reason.trim()} onClick={submit}>
            Xác nhận huỷ
          </Button>
        </div>
      }
    >
      {preview && (
        <div className={cn('rounded-[12px] px-4 py-3 text-[15px]', preview.freeCancellation ? 'bg-success-50 text-success' : 'bg-warning-50 text-[#6d3e04]')}>
          <p className="font-semibold">{preview.message}</p>
          {b.paidAmount > 0 && <p className="mt-1">Số tiền hoàn dự kiến: {formatVND(preview.refundAmount)} (đã thanh toán {formatVND(b.paidAmount)}).</p>}
        </div>
      )}
      <Field label="Lý do huỷ" required className="mt-4">
        {(p) => (
          <Select {...p} value={reason} onChange={(e) => setReason(e.target.value)}>
            <option value="">Chọn lý do</option>
            {['Thay đổi kế hoạch', 'Tìm được lựa chọn khác', 'Đặt nhầm ngày / dịch vụ', 'Lý do sức khoẻ', 'Thời tiết', 'Khác'].map((r) => (
              <option key={r}>{r}</option>
            ))}
          </Select>
        )}
      </Field>
      <p className="mt-3 text-[14px] text-muted">Tiền hoàn được chuyển về phương thức thanh toán ban đầu trong 5–10 ngày làm việc sau khi được duyệt.</p>
    </Modal>
  );
}

function ChangeDialog({ view, open, onClose, guest }: { view: BookingView; open: boolean; onClose: () => void; guest: boolean }) {
  const actor = useActor();
  const b = view.booking;
  const [date, setDate] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true);
    try {
      await requestChange(b.id, actor, date, reason, { guestAccess: guest });
      toast.success('Đã gửi yêu cầu đổi lịch');
      onClose();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Không gửi được yêu cầu');
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal
      open={open}
      onOpenChange={(v) => !v && onClose()}
      title="Yêu cầu đổi lịch"
      description="Nhà cung cấp sẽ kiểm tra tình trạng chỗ và phản hồi. Chênh lệch giá (nếu có) được thông báo trước khi áp dụng."
      footer={
        <div className="flex justify-end gap-3">
          <Button variant="ghost" onClick={onClose}>
            Đóng
          </Button>
          <Button loading={busy} disabled={busy || !date || !reason.trim()} onClick={submit}>
            Gửi yêu cầu
          </Button>
        </div>
      }
    >
      <Field label={b.kind === 'stay' ? 'Ngày nhận phòng mới' : 'Ngày sử dụng mới'} required hint="Thời lượng giữ nguyên như đơn hiện tại">
        {(p) => <Input {...p} type="date" min={todayISO()} value={date} onChange={(e) => setDate(e.target.value)} />}
      </Field>
      <Field label="Lý do" required className="mt-4">
        {(p) => <Textarea {...p} rows={3} value={reason} onChange={(e) => setReason(e.target.value)} />}
      </Field>
    </Modal>
  );
}

function VoucherDialog({ view, open, onClose }: { view: BookingView; open: boolean; onClose: () => void }) {
  const b = view.booking;
  const settings = useSettings();
  return (
    <Modal
      open={open}
      onOpenChange={(v) => !v && onClose()}
      title="Voucher dịch vụ"
      size="lg"
      footer={
        <div className="flex justify-end">
          <Button onClick={() => window.print()}>
            <Printer aria-hidden />
            In / lưu PDF
          </Button>
        </div>
      }
    >
      <div className="voucher rounded-[18px] bg-ivory p-5 sm:p-7">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-[15px] font-semibold text-teal">{settings.siteName}</p>
            <p className="mt-1 font-serif text-[26px] font-medium leading-tight text-navy">{b.serviceSnapshot.name}</p>
            <p className="mt-1 text-[15px] text-muted">{b.serviceSnapshot.option}</p>
          </div>
          <div className="sm:text-right">
            <p className="text-[14px] text-muted">Mã đơn</p>
            <p className="tabular text-[24px] font-bold tracking-wide text-navy">{b.code}</p>
          </div>
        </div>
        <dl className="mt-6 grid gap-4 border-t border-line-strong pt-5 text-[15px] sm:grid-cols-2">
          <div>
            <dt className="text-muted">Khách</dt>
            <dd className="font-medium text-navy">{b.traveler?.fullName ?? b.guest.fullName}</dd>
          </div>
          <div>
            <dt className="text-muted">Thời gian</dt>
            <dd className="font-medium text-navy">{bookingDates(b)}</dd>
          </div>
          <div>
            <dt className="text-muted">Địa điểm</dt>
            <dd className="text-navy">{b.serviceSnapshot.address}</dd>
          </div>
          <div>
            <dt className="text-muted">Thanh toán</dt>
            <dd className="text-navy">{b.paymentStatus === 'Paid' ? 'Đã thanh toán đủ' : b.paidAmount ? `Đã trả ${formatVND(b.paidAmount)}, còn ${formatVND(view.due)}` : 'Thanh toán khi sử dụng'}</dd>
          </div>
        </dl>
        <p className="mt-6 text-[14px] text-muted">Xuất trình voucher này (bản in hoặc trên điện thoại) cùng giấy tờ tùy thân khi sử dụng dịch vụ. Hotline hỗ trợ: xem chân trang website.</p>
      </div>
    </Modal>
  );
}

function ReviewDialog({ view, open, onClose }: { view: BookingView; open: boolean; onClose: () => void }) {
  const actor = useActor();
  const [rating, setRating] = useState(5);
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [type, setType] = useState<TravelerType>('couple');
  const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true);
    try {
      await submitReview(view.booking.id, actor, { rating, title, content, travelerType: type });
      toast.success('Cảm ơn bạn đã đánh giá');
      onClose();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Không gửi được đánh giá');
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal
      open={open}
      onOpenChange={(v) => !v && onClose()}
      title={`Đánh giá ${view.booking.serviceSnapshot.name}`}
      footer={
        <div className="flex justify-end gap-3">
          <Button variant="ghost" onClick={onClose}>
            Để sau
          </Button>
          <Button loading={busy} disabled={busy || content.trim().length < 20} onClick={submit}>
            Gửi đánh giá
          </Button>
        </div>
      }
    >
      <fieldset>
        <legend className="mb-2 text-[15px] font-medium text-navy">Điểm của bạn</legend>
        <div className="flex gap-1" role="radiogroup" aria-label="Số sao">
          {[1, 2, 3, 4, 5].map((i) => (
            <button key={i} type="button" role="radio" aria-checked={rating === i} aria-label={`${i} sao`} onClick={() => setRating(i)} className="grid size-11 place-items-center rounded-full hover:bg-mist">
              <Star className={cn('size-7', i <= rating ? 'fill-gold text-gold' : 'text-line-strong')} aria-hidden />
            </button>
          ))}
        </div>
      </fieldset>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <Field label="Tiêu đề">{(p) => <Input {...p} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Tóm tắt trải nghiệm" />}</Field>
        <Field label="Bạn đi cùng">
          {(p) => (
            <Select {...p} value={type} onChange={(e) => setType(e.target.value as TravelerType)}>
              {(Object.keys(TRAVELER_TYPE_LABEL) as TravelerType[]).map((t) => (
                <option key={t} value={t}>
                  {TRAVELER_TYPE_LABEL[t]}
                </option>
              ))}
            </Select>
          )}
        </Field>
      </div>
      <Field label="Nội dung" required hint="Tối thiểu 20 ký tự" className="mt-4">
        {(p) => <Textarea {...p} rows={4} value={content} onChange={(e) => setContent(e.target.value)} />}
      </Field>
    </Modal>
  );
}
