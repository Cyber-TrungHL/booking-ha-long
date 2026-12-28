import { Link } from 'react-router-dom';
import { Img } from '@/components/media/Img';
import type { ComboRetail } from '@/services/comboService';
import type { ComboComponent } from '@/types/models';
import { formatVND } from '@/utils/format';
import type { ComboPart } from './comboParts';
import { comma } from './tripText';

const KIND_LABEL: Record<ComboComponent['kind'], string> = { stay: 'Lưu trú', cruise: 'Du thuyền', activity: 'Vé và tour', transfer: 'Xe đưa đón' };

/** Từng dịch vụ trong combo với giá đặt lẻ, rồi so tổng giá lẻ với giá combo. */
export function ComboPrices({ parts, retail }: { parts: ComboPart[]; retail: ComboRetail | null }) {
  const done = retail?.complete ? retail : null;
  return (
    <div>
      <ul className="divide-y divide-line">
        {parts.map(({ comp, href, images }, i) => {
          const line = retail?.lines[i];
          return (
            <li key={comp.refId + i} className="grid grid-cols-[92px_1fr] gap-x-5 gap-y-3 py-5 first:pt-0 sm:grid-cols-[132px_1fr_auto] sm:items-center sm:gap-x-7">
              <Img src={images[0]?.src} alt={images[0]?.alt ?? comp.label} sizes="(min-width: 640px) 260px, 180px" className="aspect-[4/3] w-full rounded-[12px]" />
              <div className="min-w-0">
                <p className="text-[15px] text-muted">{KIND_LABEL[comp.kind]}</p>
                <p className="text-[17px] font-bold leading-snug text-navy">
                  {href ? (
                    <Link to={href} className="underline-offset-4 hover:underline">
                      {comp.label}
                    </Link>
                  ) : (
                    comp.label
                  )}
                </p>
                <p className="mt-1 text-[15px] text-ink">{comp.detail}</p>
              </div>
              {line && line.amount > 0 && (
                <div className="col-start-2 sm:col-start-auto sm:max-w-[210px] sm:text-right">
                  <p className="text-[18px] font-bold tabular-nums text-navy">{formatVND(line.amount)}</p>
                  <p className="text-[14px] leading-snug text-muted">{comma(line.detail)}</p>
                </div>
              )}
            </li>
          );
        })}
      </ul>

      {done && (
        <div className="mt-4 rounded-[20px] bg-navy px-6 py-7 text-white sm:px-9 sm:py-8">
          <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-6">
            <dl className="grid flex-1 gap-2.5 text-[16px] sm:max-w-[400px]">
              <div className="flex items-baseline justify-between gap-5">
                <dt className="text-white/80">Đặt lẻ cho {done.party} người lớn</dt>
                <dd className={done.saving > 0 ? 'tabular-nums text-white/80 line-through' : 'font-bold tabular-nums'}>{formatVND(done.retail)}</dd>
              </div>
              <div className="flex items-baseline justify-between gap-5">
                <dt className="font-bold">Giá combo cho {done.party} người lớn</dt>
                <dd className="text-[21px] font-bold tabular-nums">{formatVND(done.comboTotal)}</dd>
              </div>
            </dl>
            {done.saving > 0 ? (
              <p className="sm:text-right">
                <span className="block text-[16px] text-white/80">Tiết kiệm {done.percent}%</span>
                <span className="block text-[32px] font-bold leading-[1.2] tabular-nums lg:text-[38px]">{formatVND(done.saving)}</span>
              </p>
            ) : (
              <p className="max-w-[24em] text-[15px] text-white/85">Giá combo tương đương đặt lẻ, đổi lại được giữ chỗ trọn gói và một đầu mối hỗ trợ.</p>
            )}
          </div>
          <p className="mt-6 text-[14px] leading-relaxed text-white/75">So sánh theo giá ngày thường hiện đang mở bán của từng dịch vụ trên Booking Hạ Long, chưa gồm thuế và phí ở cả hai bên. Giá lẻ thực tế thay đổi theo ngày.</p>
        </div>
      )}
    </div>
  );
}
