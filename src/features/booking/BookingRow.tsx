import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { Img } from '@/components/media/Img';
import { Badge } from '@/components/ui/primitives';
import { Button } from '@/components/ui/button';
import { useTilt } from '@/features/scene/useTilt';
import type { BookingView } from '@/services/bookingResultService';
import { formatVND } from '@/utils/format';
import { PAYMENT_STATE, SUPPLIER_STATE, bookingDates } from './shared';
import '@/styles/account.css';

/** Một đơn trong danh sách: ảnh, ngày, trạng thái, tổng tiền và việc làm tiếp. Bấm vào đâu cũng mở đơn. */
export function BookingRow({ v }: { v: BookingView }) {
  const b = v.booking;
  const tilt = useTilt();
  const to = `/tai-khoan/don-hang/${b.id}`;
  const reviewable = v.supplier === 'completed' && !b.reviewed;
  return (
    <li className="order-row card3d group" {...tilt}>
      <div className="home-tilt">
        <Img src={b.serviceSnapshot.image} alt="" sizes="(min-width: 640px) 240px, 120px" className="home-tilt-img" />
      </div>
      <div className="min-w-0">
        <Link to={to} className="text-[18px] font-bold leading-snug text-navy after:absolute after:inset-0 after:rounded-[16px] group-hover:text-teal sm:text-[20px]">
          {b.serviceSnapshot.name}
        </Link>
        <p className="mt-1 text-[15px] text-ink">{b.serviceSnapshot.option}</p>
        <p className="text-[15px] text-muted">{bookingDates(b)}</p>
        <p className="text-[15px] text-muted">
          Mã đơn <span className="font-semibold tabular-nums text-navy">{b.code}</span>
        </p>
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          <Badge tone={SUPPLIER_STATE[v.supplier].tone} className="text-[13.5px]">
            {SUPPLIER_STATE[v.supplier].label}
          </Badge>
          <Badge tone={PAYMENT_STATE[v.payment].tone} className="text-[13.5px]">
            {PAYMENT_STATE[v.payment].label}
          </Badge>
        </div>
      </div>
      <div className="order-row-end">
        <div className="sm:text-right">
          <p className="text-[19px] font-bold tabular-nums text-navy">{formatVND(b.price.total)}</p>
          {v.canPay && b.paidAmount > 0 && <p className="text-[14.5px] tabular-nums text-muted">Còn {formatVND(v.due)}</p>}
        </div>
        {v.canPay ? (
          <Button asChild className="relative z-[1]">
            <Link to={`/thanh-toan/${b.code}`} aria-label={`Thanh toán đơn ${b.code}`}>
              Thanh toán
            </Link>
          </Button>
        ) : (
          <span className="inline-flex min-h-11 items-center gap-1.5 text-[15px] font-semibold text-teal" aria-hidden>
            {reviewable ? 'Viết đánh giá' : 'Xem chi tiết'} <ArrowRight className="size-4" />
          </span>
        )}
      </div>
    </li>
  );
}
