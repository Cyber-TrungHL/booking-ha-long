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
      <ul className="mt-5 space-y-4">
        {packages.map((p) => {
          const slots = avail?.get(p.id);
          const anyOk = slots?.some(slotOk);
          const selected = p.id === pkgId;
          return (
            <li key={p.id} className={cn('rounded-card border bg-white transition-colors', selected ? 'border-teal ring-1 ring-teal' : 'border-line')}>
              <div className="grid gap-4 p-4 sm:grid-cols-[1fr_auto] sm:p-5">
                <div className="min-w-0">
                  <h3 className="text-[17px] font-semibold text-navy">
                    {p.name}
                    {p.seatClass && <span className="ml-2 align-middle text-[12.5px] font-medium uppercase tracking-[0.08em] text-teal">{p.seatClass}</span>}
                  </h3>
                  <p className="mt-1 text-[14.5px] text-muted">{p.description}</p>
                  {p.benefits.length > 0 && (
                    <ul className="mt-3 grid gap-x-6 gap-y-1.5 text-[14px] sm:grid-cols-2">
                      {p.benefits.map((b) => (
                        <li key={b} className="flex gap-2">
                          <Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
                          {b}
                        </li>
                      ))}
                    </ul>
                  )}
                  {p.conditions.length > 0 && <p className="mt-2 text-[13px] text-subtle">{p.conditions.join(' · ')}</p>}
                </div>
                <div className="flex items-end justify-between gap-4 sm:flex-col sm:items-end sm:text-right">
                  <div>
                    <p className="text-[20px] font-bold text-navy tabular-nums">{formatVND(p.priceAdult)}</p>
                    <p className="text-[12.5px] text-muted">/ người lớn</p>
                    <p className="text-[12.5px] text-muted">
                      Trẻ {FREE_CHILD_AGE}–{CHILD_MAX_AGE} tuổi: {formatVND(p.priceChild)}
                      {p.priceSenior !== null && ` · Người cao tuổi: ${formatVND(p.priceSenior)}`}
                    </p>
                  </div>
                  <Button
                    variant={selected ? 'primary' : 'outline'}
                    disabled={!date || !!closed || (slots && !anyOk)}
                    onClick={() => {
                      setPkgId(p.id);
                      setSlot(null);
                    }}
                    aria-pressed={selected}
                    className="min-w-[120px]"
                  >
                    {slots && !anyOk ? 'Hết chỗ' : selected ? 'Đã chọn' : 'Chọn gói'}
                  </Button>
                </div>
              </div>
              {selected && slots && (
                <div className="border-t border-line bg-ivory px-4 py-4 sm:px-5">
                  <p className="flex items-center gap-2 text-[14px] font-semibold text-navy">
                    <Clock className="size-4" aria-hidden />
                    Chọn khung giờ ngày {formatDate(date)}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2" role="radiogroup" aria-label="Khung giờ">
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
                            'min-h-12 rounded-[12px] border px-4 py-1.5 text-left disabled:cursor-not-allowed disabled:opacity-50',
                            slot === s.slot ? 'border-teal bg-teal text-white' : 'border-line bg-white text-navy hover:border-teal',
                          )}
                        >
                          <span className="block text-[15px] font-semibold tabular-nums">{s.slot}</span>
                          <span className={cn('block text-[12px]', slot === s.slot ? 'text-white/85' : s.available <= 5 && ok ? 'text-promo' : 'text-muted')}>
                            {isToday && s.slot <= now ? 'Đã qua giờ' : s.stopSell || !s.available ? 'Hết chỗ' : s.available < seats ? `Còn ${s.available} chỗ` : s.available <= 5 ? `Chỉ còn ${s.available} chỗ` : 'Còn chỗ'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  <p className="mt-3 flex items-center gap-2 text-[13px] text-muted">
                    <Users className="size-4" aria-hidden />
                    Cần {seats} chỗ cho {adults} người lớn{childAges.length ? `, ${childAges.length} trẻ em` : ''} · trẻ dưới {FREE_CHILD_AGE} tuổi miễn phí vé
                  </p>
                  {chosenSlot && (
                    <div className="mt-4 rounded-card border border-line bg-white p-4">
                      {loading && !quote && <div className="h-24 skeleton rounded-[10px]" />}
                      {error && <p className="text-[14px] text-danger">{error}</p>}
                      {quote && (
                        <>
                          <PriceLines breakdown={quote.breakdown} compact />
                          <Button block size="lg" className="mt-4" onClick={() => req && navigate(checkoutHref({ request: req, addons: [], seenTotal: quote.breakdown.total }))}>
                            Đặt ngay · {formatVND(quote.breakdown.total)}
                          </Button>
                          {quote.instantConfirm && <p className="mt-2 text-center text-[12.5px] text-success">Xác nhận ngay sau khi thanh toán</p>}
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
