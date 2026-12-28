import { CalendarDays, Check, CreditCard, FileCheck2, Hotel, ReceiptText, X } from 'lucide-react';
import type { BookingView } from '@/services/bookingResultService';
import { PAYMENT_METHOD_LABEL } from '@/constants/labels';
import { formatDate, formatDateTime } from '@/utils/date';
import { cn, formatVND } from '@/utils/format';
import { PAYMENT_STATE, SUPPLIER_STATE } from './shared';

type StepState = 'done' | 'wait' | 'fail';
const STATE_TEXT: Record<StepState, string> = { done: 'Đã xong', wait: 'Đang chờ', fail: 'Không thành công' };

/** Các bước từ lúc đặt tới ngày sử dụng. Thanh toán, nhà cung cấp và voucher là ba trạng thái độc lập. */
function stepsOf(view: BookingView) {
  const b = view.booking;
  const pay = PAYMENT_STATE[view.payment];
  const closed = view.supplier === 'cancelled' || view.supplier === 'rejected';
  const finished = view.supplier === 'completed';
  // Đơn đã hoàn thành vẫn là đơn từng có voucher, dù không còn mở lại được
  const issued = view.voucherReady || (finished && !!b.voucherIssuedAt);
  const payState: StepState = pay.tone === 'success' || pay.tone === 'teal' ? 'done' : pay.tone === 'danger' ? 'fail' : 'wait';
  const method = PAYMENT_METHOD_LABEL[b.paymentMethod];
  return [
    { icon: ReceiptText, title: 'Đặt chỗ', value: 'Đã tạo đơn', state: 'done' as StepState, sub: formatDateTime(b.createdAt) },
    { icon: CreditCard, title: 'Thanh toán', value: pay.label, state: payState, sub: b.paidAmount ? `Đã trả ${formatVND(b.paidAmount)} / ${formatVND(b.price.total)}` : method === pay.label ? '' : method },
    { icon: Hotel, title: 'Nhà cung cấp', value: SUPPLIER_STATE[view.supplier].label, state: (view.supplier === 'confirmed' || finished ? 'done' : closed ? 'fail' : 'wait') as StepState, sub: '' },
    {
      icon: FileCheck2,
      title: 'Voucher',
      value: issued ? 'Đã phát hành' : closed ? 'Không phát hành' : 'Chưa phát hành',
      state: (issued ? 'done' : closed ? 'fail' : 'wait') as StepState,
      sub: issued ? formatDateTime(b.voucherIssuedAt) : closed ? '' : 'Phát hành khi đơn được xác nhận và thanh toán',
    },
    ...(closed
      ? []
      : [
          {
            icon: CalendarDays,
            title: b.kind === 'stay' ? 'Nhận – trả phòng' : 'Ngày sử dụng',
            value: formatDate(b.startDate),
            state: (finished ? 'done' : 'wait') as StepState,
            sub: b.endDate !== b.startDate ? `Đến ${formatDate(b.endDate)}` : (b.time ?? ''),
          },
        ]),
  ];
}

/** Nằm ngang khi đủ rộng, dọc trên điện thoại. */
export function OrderProgress({ view }: { view: BookingView }) {
  return (
    <div className="order-steps-box">
      <ol className="order-steps" aria-label="Các bước của đơn">
        {stepsOf(view).map((s) => {
          const Icon = s.state === 'done' ? Check : s.state === 'fail' ? X : s.icon;
          return (
            <li key={s.title} className="order-step" data-state={s.state}>
              <span className="order-step-dot">
                <Icon className="size-5" aria-hidden />
              </span>
              <div>
                <p className="text-[14.5px] text-muted">{s.title}</p>
                <p className={cn('text-[16px] font-bold leading-snug', s.state === 'fail' ? 'text-danger' : 'text-navy')}>
                  {s.value}
                  <span className="sr-only"> ({STATE_TEXT[s.state]})</span>
                </p>
                {s.sub && <p className="mt-0.5 text-[14px] leading-snug text-muted">{s.sub}</p>}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
