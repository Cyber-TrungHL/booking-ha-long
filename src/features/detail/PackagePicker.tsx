import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, Clock, Users } from 'lucide-react';
import { useLive } from '@/hooks/useData';
import { Button } from '@/components/ui/button';
import { packageAvailability } from '@/services/inventoryService';
import { CHILD_MAX_AGE, FREE_CHILD_AGE } from '@/services/pricing';
import type { BookingRequest } from '@/types/booking';
import type { TicketPackage } from '@/types/models';
import { formatDate, nowHHmm, todayISO } from '@/utils/date';
import { cn, formatVND } from '@/utils/format';
import { checkoutHref, Note, PriceLines } from './parts';
import { useQuote } from './useQuote';

/**
 * Chọn gói vé + khung giờ còn chỗ cho ngày đã chọn, báo giá trực tiếp và chuyển sang thanh toán.
 * Dùng cho du thuyền trong ngày, tour và vé tham quan.
 */
export function PackagePicker({
  packages,
  date,
  adults,
  childAges,
  closed,
  toRequest,
}: {
  packages: TicketPackage[];
  date: string;
  adults: number;
  childAges: number[];
  /** Lý do không bán trong ngày (ví dụ không hoạt động thứ này) */
  closed?: string | null;
  toRequest: (pkg: TicketPackage, slot: string) => BookingRequest;
}) {
  const navigate = useNavigate();
  const [pkgId, setPkgId] = useState<string | null>(null);
  const [slot, setSlot] = useState<string | null>(null);
  const seats = adults + childAges.length;
  const pkg = packages.find((p) => p.id === pkgId) ?? null;

  const avail = useLive(async () => {
    if (!date || closed) return null;
    const out = new Map<string, Awaited<ReturnType<typeof packageAvailability>>>();
    for (const p of packages) out.set(p.id, await packageAvailability(p, date));
    return out;
  }, [date, closed, packages]);

  const isToday = date === todayISO();
  const now = nowHHmm();
  const slotOk = (s: { slot: string; available: number }) => s.available >= seats && !(isToday && s.slot <= now);
  const chosenSlot = pkg && slot && avail?.get(pkg.id)?.find((s) => s.slot === slot && slotOk(s)) ? slot : null;
  const req = pkg && chosenSlot ? toRequest(pkg, chosenSlot) : null;
  const { quote, error, loading } = useQuote(req);

  return (
    <div>
      {!date && <Note>Chọn ngày sử dụng để xem khung giờ còn chỗ và đặt vé.</Note>}
      {closed && <Note tone="warn">{closed}</Note>}
      <ul className="mt-3 divide-y divide-line">
        {packages.map((p) => {
          const slots = avail?.get(p.id);
          const anyOk = slots?.some(slotOk);
          const selected = p.id === pkgId;
          return (
            <li key={p.id} className="py-8 last:pb-0">
              <div className="grid gap-x-10 gap-y-5 sm:grid-cols-[1fr_auto]">
                <div className="min-w-0">
                  <h3 className="font-serif text-[23px] font-medium leading-[1.25] lg:text-[26px]">{p.name}</h3>
                  {p.seatClass && <p className="mt-1 text-[15px] font-bold text-teal">{p.seatClass}</p>}
                  <p className="mt-2 text-[16px] leading-relaxed text-ink">{p.description}</p>
                  {p.benefits.length > 0 && (
                    <ul className="mt-4 grid gap-x-8 gap-y-2.5 text-[15px] xl:grid-cols-2">
                      {p.benefits.map((b) => (
                        <li key={b} className="flex gap-2.5">
                          <Check className="mt-[3px] size-[18px] shrink-0 text-success" aria-hidden />
                          {b}
                        </li>
                      ))}
                    </ul>
                  )}
                  {p.conditions.length > 0 && <p className="mt-4 text-[15px] text-muted">{p.conditions.join('. ')}</p>}
                </div>
                <div className="flex flex-wrap items-end justify-between gap-4 sm:flex-col sm:justify-start sm:text-right">
                  <div>
                    <p className="text-[25px] font-bold leading-tight text-navy tabular-nums">{formatVND(p.priceAdult)}</p>
                    <p className="mt-0.5 text-[14px] text-muted">/ người lớn</p>
                    <p className="mt-2 text-[14px] text-muted">
                      Trẻ {FREE_CHILD_AGE}–{CHILD_MAX_AGE} tuổi: {formatVND(p.priceChild)}
                    </p>
                    {p.priceSenior !== null && <p className="text-[14px] text-muted">Người cao tuổi: {formatVND(p.priceSenior)}</p>}
                  </div>
                  <Button
                    variant={selected ? 'primary' : 'secondary'}
                    disabled={!date || !!closed || (slots && !anyOk)}
                    onClick={() => {
                      setPkgId(p.id);
                      setSlot(null);
                    }}
                    aria-pressed={selected}
                    className="h-12 min-w-[140px] text-[15.5px]"
                  >
                    {slots && !anyOk ? 'Hết chỗ' : selected ? 'Đã chọn' : 'Chọn gói'}
                  </Button>
                </div>
              </div>
              {selected && slots && (
                <div className={cn('dock mt-7 grid gap-x-10 gap-y-7 p-5 sm:p-7', chosenSlot && 'md:grid-cols-2')}>
                  <div>
                    <p className="flex items-center gap-2 text-[16px] font-bold text-navy">
                      <Clock className="size-[18px] text-teal" aria-hidden />
                      Chọn khung giờ ngày {formatDate(date)}
                    </p>
                    <div className="mt-4 flex flex-wrap gap-2.5" role="radiogroup" aria-label="Khung giờ">
                      {slots.map((s) => {
                        const ok = slotOk(s);
                        return (
                          <button
                            key={s.slot}
                            type="button"
                            role="radio"
                            aria-checked={slot === s.slot}
                            disabled={!ok}
                            onClick={() => setSlot(s.slot)}
                            className={cn(
                              'min-h-[64px] min-w-[112px] rounded-[14px] border px-4 py-2 text-left disabled:cursor-not-allowed disabled:opacity-50',
                              slot === s.slot ? 'border-teal bg-teal text-white' : 'border-line-strong bg-white text-navy hover:border-teal',
                            )}
                          >
                            <span className="block text-[19px] font-bold leading-snug tabular-nums">{s.slot}</span>
                            <span className={cn('block text-[14px]', slot === s.slot ? 'text-white' : s.available <= 5 && ok ? 'text-warning' : 'text-muted')}>
                              {isToday && s.slot <= now ? 'Đã qua giờ' : s.stopSell || !s.available ? 'Hết chỗ' : s.available < seats ? `Còn ${s.available} chỗ` : s.available <= 5 ? `Chỉ còn ${s.available} chỗ` : 'Còn chỗ'}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                    <p className="mt-4 flex items-start gap-2 text-[15px] text-muted">
                      <Users className="mt-[3px] size-[18px] shrink-0" aria-hidden />
                      <span>
                        Cần {seats} chỗ cho {adults} người lớn{childAges.length ? `, ${childAges.length} trẻ em` : ''}. Trẻ dưới {FREE_CHILD_AGE} tuổi miễn phí vé.
                      </span>
                    </p>
                  </div>
                  {chosenSlot && (
                    <div className="max-md:border-t max-md:border-line max-md:pt-6">
                      {loading && !quote && <div className="h-24 skeleton rounded-[10px]" />}
                      {error && <p className="text-[15px] text-danger">{error}</p>}
                      {quote && (
                        <>
                          <PriceLines breakdown={quote.breakdown} />
                          <Button variant="cta" block size="lg" className="mt-5" onClick={() => req && navigate(checkoutHref({ request: req, addons: [], seenTotal: quote.breakdown.total }))}>
                            Đặt ngay
                          </Button>
                          {quote.instantConfirm && <p className="mt-2.5 text-center text-[14px] font-semibold text-success">Xác nhận ngay sau khi thanh toán</p>}
                        </>
                      )}
                    </div>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
