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
import { BookingSummaryCard, StatusTrio } from './shared';

const PAY_STATUS: Record<string, string> = { success: 'Thành công', failed: 'Thất bại', pending: 'Đang xử lý', expired: 'Hết hạn', awaiting_verification: 'Chờ đối soát', rejected: 'Bị từ chối', refunded: 'Đã hoàn' };

/** Chi tiết đơn cho khách: trạng thái, thanh toán, voucher, huỷ / đổi lịch, đánh giá. */
export function OrderDetail({ view, mode }: { view: BookingView; mode: 'guest' | 'account' }) {
  const b = view.booking;
  const [dialog, setDialog] = useState<null | 'cancel' | 'change' | 'voucher' | 'review'>(null);
  const cancellable = canCustomerCancel(b);
  const changeable = cancellable && b.changeRequest?.status !== 'pending';
  const reviewable = mode === 'account' && ['CheckedOut', 'Completed'].includes(b.status) && !b.reviewed;

  return (
    <div className={cn('grid items-start gap-8', mode === 'account' ? '2xl:grid-cols-[minmax(0,1fr)_380px]' : 'lg:grid-cols-[minmax(0,1fr)_400px] xl:gap-12')}>
      <div className="min-w-0 space-y-6">
        <StatusTrio view={view} />

        <div className="flex flex-wrap gap-3">
          {view.canPay && (
            <Button asChild>
              <Link to={`/thanh-toan/${b.code}`}>
                <CreditCard aria-hidden />
                Thanh toán {formatVND(view.nextAmount)}
              </Link>
            </Button>
          )}
          {view.voucherReady && (
            <Button variant="secondary" onClick={() => setDialog('voucher')}>
              <QrCode aria-hidden />
              Xem voucher
            </Button>
          )}
          {reviewable && (
            <Button variant="secondary" onClick={() => setDialog('review')}>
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
        </div>

        {b.changeRequest && (
          <div className={cn('rounded-card px-4 py-3 text-[14.5px]', b.changeRequest.status === 'pending' ? 'bg-warning-50 text-[#6d3e04]' : b.changeRequest.status === 'approved' ? 'bg-success-50 text-success' : 'bg-danger-50 text-danger')}>
            <strong>Yêu cầu đổi lịch {b.changeRequest.status === 'pending' ? 'đang chờ xử lý' : b.changeRequest.status === 'approved' ? 'đã được chấp nhận' : 'không được chấp nhận'}:</strong> {formatDate(b.changeRequest.newStartDate)}
            {b.changeRequest.newEndDate && b.changeRequest.newEndDate !== b.changeRequest.newStartDate ? ` – ${formatDate(b.changeRequest.newEndDate)}` : ''} · {b.changeRequest.reason}
          </div>
        )}

        <section className="rounded-card border border-line bg-white p-5 sm:p-6" aria-labelledby="items-title">
          <h2 id="items-title" className="text-[17px] font-semibold text-navy">
            Chi tiết dịch vụ
          </h2>
          <ul className="mt-3 divide-y divide-line">
            {view.items.map((it) => (
              <li key={it.id} className="flex justify-between gap-4 py-3 text-[14.5px]">
                <span>
                  {it.name}
                  <span className="block text-[13px] text-muted">
                    SL {it.quantity}
                    {it.nights ? ` · ${it.nights} đêm` : ''}
                    {it.date ? ` · ${formatDate(it.date)}` : ''}
                    {it.time ? ` ${it.time}` : ''}
                  </span>
                </span>
                <span className="shrink-0 tabular-nums">{formatVND(it.amount)}</span>
              </li>
            ))}
          </ul>
          {(b.specialRequest || b.traveler || b.transfer || b.arrivalTime) && (
            <dl className="mt-3 grid gap-3 border-t border-line pt-4 text-[14px] sm:grid-cols-2">
              {b.traveler && (
                <div>
                  <dt className="text-muted">Người sử dụng</dt>
                  <dd className="text-navy">
                    {b.traveler.fullName}
                    {b.traveler.phone ? ` · ${b.traveler.phone}` : ''}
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
          <section className="rounded-card border border-line bg-white p-5 sm:p-6" aria-labelledby="pays-title">
            <h2 id="pays-title" className="text-[17px] font-semibold text-navy">
              Lịch sử thanh toán
            </h2>
            <ul className="mt-3 divide-y divide-line text-[14px]">
              {view.payments.map((p) => (
                <li key={p.id} className="flex flex-wrap justify-between gap-x-4 gap-y-1 py-3">
                  <span>
                    {PAYMENT_METHOD_LABEL[p.method]} · {PAY_STATUS[p.status] ?? p.status}
                    {p.isSimulated && <span className="ml-2 rounded bg-info-50 px-1.5 py-0.5 text-[11.5px] text-info">mô phỏng</span>}
                    <span className="block text-[12.5px] text-muted">{formatDateTime(p.createdAt)}</span>
                  </span>
                  <span className="tabular-nums font-medium">{formatVND(p.amount)}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="rounded-card border border-line bg-white p-5 sm:p-6" aria-labelledby="hist-title">
          <h2 id="hist-title" className="text-[17px] font-semibold text-navy">
            Diễn biến đơn
          </h2>
          <ol className="mt-4 space-y-4">
            {[...view.history].reverse().map((h) => (
              <li key={h.id} className="relative border-l border-line pl-5">
                <span className="absolute -left-[5px] top-1.5 size-[9px] rounded-full bg-teal" aria-hidden />
                <p className="text-[14.5px] font-medium text-navy">{BOOKING_STATUS_LABEL[h.toStatus]}</p>
                <p className="text-[13px] text-muted">
                  {formatDateTime(h.createdAt)} · {h.actorName}
                  {h.note ? ` · ${h.note}` : ''}
                </p>
              </li>
            ))}
          </ol>
        </section>
      </div>

      <div className={cn(mode === 'account' && 'order-first 2xl:order-none')}>
      <BookingSummaryCard view={view}>
        <p className="mt-4 text-[13px] text-muted">
          <Link to={`${VERTICAL_PATH[b.serviceSnapshot.vertical]}/${b.serviceSnapshot.slug}`} className="font-medium text-teal hover:underline">
            Xem trang dịch vụ
          </Link>{' '}
          · Đặt lúc {formatDateTime(b.createdAt)}
        </p>
      </BookingSummaryCard>
      </div>

      <CancelDialog view={view} open={dialog === 'cancel'} onClose={() => setDialog(null)} guest={mode === 'guest'} />
      <ChangeDialog view={view} open={dialog === 'change'} onClose={() => setDialog(null)} guest={mode === 'guest'} />
      <VoucherDialog view={view} open={dialog === 'voucher'} onClose={() => setDialog(null)} />
      {reviewable && <ReviewDialog view={view} open={dialog === 'review'} onClose={() => setDialog(null)} />}
    </div>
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
        <div className={cn('rounded-[12px] px-4 py-3 text-[14.5px]', preview.freeCancellation ? 'bg-success-50 text-success' : 'bg-warning-50 text-[#6d3e04]')}>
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
      <p className="mt-3 text-[13px] text-muted">Tiền hoàn được chuyển về phương thức thanh toán ban đầu trong 5–10 ngày làm việc sau khi được duyệt.</p>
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
      <div className="voucher rounded-card border-2 border-dashed border-teal/40 p-5 sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-[12.5px] font-medium uppercase tracking-[0.1em] text-teal">{settings.siteName}</p>
            <p className="mt-1 text-[20px] font-semibold text-navy">{b.serviceSnapshot.name}</p>
            <p className="text-[14px] text-muted">{b.serviceSnapshot.option}</p>
          </div>
          <div className="text-right">
            <p className="text-[12.5px] text-muted">Mã đơn</p>
            <p className="font-mono text-[22px] font-bold tracking-wider text-navy">{b.code}</p>
          </div>
        </div>
        <dl className="mt-5 grid gap-4 border-t border-line pt-4 text-[14.5px] sm:grid-cols-2">
          <div>
            <dt className="text-muted">Khách</dt>
            <dd className="font-medium text-navy">{b.traveler?.fullName ?? b.guest.fullName}</dd>
          </div>
          <div>
            <dt className="text-muted">Thời gian</dt>
            <dd className="font-medium text-navy">
              {formatDate(b.startDate)}
              {b.endDate !== b.startDate ? ` – ${formatDate(b.endDate)}` : ''}
              {b.time ? ` · ${b.time}` : ''}
            </dd>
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
        <p className="mt-5 text-[13px] text-muted">Xuất trình voucher này (bản in hoặc trên điện thoại) cùng giấy tờ tùy thân khi sử dụng dịch vụ. Hotline hỗ trợ: xem chân trang website.</p>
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
        <legend className="mb-2 text-[13.5px] font-medium text-navy">Điểm của bạn</legend>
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
