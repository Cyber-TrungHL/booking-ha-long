import { useMemo, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { BedDouble, Images, Maximize2, Users, Waves } from 'lucide-react';
import { Img } from '@/components/media/Img';
import { Button } from '@/components/ui/button';
import { useCriteria } from '@/features/listing/CriteriaBar';
import { loadRateContext, unitsNeeded } from '@/features/listing/useStayQuotes';
import { useTilt } from '@/features/scene/useTilt';
import { useLive, useSettings } from '@/hooks/useData';
import { minUnitAvailable } from '@/services/inventoryService';
import { quoteUnit } from '@/services/pricing';
import type { Cruise, Itinerary, Unit } from '@/types/models';
import { addDays, formatDate } from '@/utils/date';
import { cn, formatVND } from '@/utils/format';
import { Lightbox } from './Gallery';
import { Note, checkoutHref } from './parts';
import { comma } from './tripText';

interface CabinState {
  unit: Unit;
  available: number;
  needed: number;
  total: number;
  planId: string;
}

/** Danh sách hạng cabin: ảnh lớn, thông tin quyết định, chỗ trống và tổng giá cho hành trình đang chọn. */
export function CabinList({ c, it, units, date }: { c: Cruise; it: Itinerary; units: Unit[]; date: string }) {
  const settings = useSettings();
  const crit = useCriteria();
  const navigate = useNavigate();
  const [lb, setLb] = useState<{ unit: Unit; i: number } | null>(null);
  const [qtyFor, setQtyFor] = useState<Record<string, number>>({});
  const guests = useMemo(() => ({ adults: crit.adults, childAges: crit.childAges }), [crit.adults, crit.childAges]);
  const end = date ? addDays(date, it.nights) : '';
  const word = c.privateCharter ? 'tàu' : 'cabin';

  const states = useLive(async (): Promise<CabinState[] | null> => {
    if (!date) return null;
    const ctx = await loadRateContext(units, date, end, settings);
    return Promise.all(
      units.map(async (u) => {
        const needed = unitsNeeded(u, guests);
        const qty = Number.isFinite(needed) ? needed : 1;
        const plan = [...u.ratePlans].sort((a, b) => a.priceDelta - b.priceDelta)[0];
        const total = quoteUnit({ unit: u, plan, checkIn: date, checkOut: end, quantity: qty, guests, ctx, settings, unitWord: 'cabin' }).total;
        return { unit: u, available: await minUnitAvailable(u.id, date, end), needed, total, planId: plan?.id ?? '' };
      }),
    );
  }, [date, end, units, guests, settings]);

  return (
    <>
      {!date && <Note>Chọn ngày khởi hành để xem {word} còn trống và tổng giá cho {it.label.toLowerCase()} (đã gồm thuế, phí).</Note>}
      <ul className="mt-11 space-y-12 lg:space-y-14">
        {units.map((u) => {
          const s = states?.find((x) => x.unit.id === u.id);
          const fits = !s || Number.isFinite(s.needed);
          const needed = s && fits ? s.needed : 1;
          const qty = Math.max(needed, qtyFor[u.id] ?? needed);
          const enough = !s || (fits && s.available >= qty);
          const total = s ? Math.round((s.total / needed) * qty) : null;
          return (
            <li key={u.id} className="trip-cabin" data-out={!!s && !enough}>
              <CabinPhoto unit={u} onOpen={() => setLb({ unit: u, i: 0 })} />
              <div className="flex min-w-0 flex-col">
                <h3 className="font-serif text-[24px] font-medium leading-[1.2] lg:text-[28px]">{u.name}</h3>
                <p className="mt-2 text-[16px] leading-relaxed text-ink">{u.description}</p>
                <ul className="mt-4 grid gap-y-2 text-[15px] text-ink">
                  {u.areaM2 > 0 && <Fact icon={Maximize2}>{u.areaM2} m²</Fact>}
                  <Fact icon={Waves}>
                    {u.view}
                    {u.balcony ? ', ban công riêng' : ''}
                  </Fact>
                  <Fact icon={BedDouble}>{u.bedType}</Fact>
                  <Fact icon={Users}>
                    Tối đa {u.maxAdults} người lớn{u.maxChildren ? `, ${u.maxChildren} trẻ em` : ''}
                  </Fact>
                </ul>
                <div className="mt-auto pt-5">
                  {s && (
                    <p className={cn('mb-1.5 text-[15px] font-bold', !fits || !enough ? 'text-danger' : s.available <= 3 ? 'text-warning' : 'text-success')}>
                      {!fits ? `Hạng ${word} này không nhận trẻ em` : s.available === 0 ? `Hết ${word} ngày ${formatDate(date)}` : s.available < qty ? `Chỉ còn ${s.available} ${word}` : s.available <= 3 ? `Chỉ còn ${s.available} ${word} trống` : `Còn ${word} trống`}
                    </p>
                  )}
                  <div className="flex flex-wrap items-end justify-between gap-x-5 gap-y-4">
                    <div>
                      <p className="text-[25px] font-bold leading-tight text-navy tabular-nums">{formatVND(total ?? u.basePrice)}</p>
                      <p className="mt-0.5 text-[14px] text-muted">{total !== null ? `${qty} ${word}, ${comma(it.label).toLowerCase()}, đã gồm thuế, phí` : `/ ${word} / đêm ngày thường`}</p>
                    </div>
                    <div className="flex items-center gap-2 max-sm:w-full">
                      {s && enough && s.available > needed && !c.privateCharter && (
                        <select aria-label={`Số cabin ${u.name}`} value={qty} onChange={(e) => setQtyFor((m) => ({ ...m, [u.id]: Number(e.target.value) }))} className="h-12 rounded-input border border-line-strong bg-white px-3 text-[15px] font-semibold text-navy">
                          {Array.from({ length: Math.min(s.available, needed + 4) - needed + 1 }, (_, k) => needed + k).map((n) => (
                            <option key={n} value={n}>
                              {n} cabin
                            </option>
                          ))}
                        </select>
                      )}
                      <Button
                        variant={date ? 'cta' : 'secondary'}
                        disabled={!!s && !enough}
                        className="h-12 px-7 text-[15.5px] max-sm:flex-1"
                        onClick={() =>
                          !s
                            ? document.getElementById('dat-cho')?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                            : navigate(
                                checkoutHref({
                                  request: { kind: 'cruise', cruiseId: c.id, itineraryCode: it.code, date, unitId: u.id, ratePlanId: s.planId, quantity: qty, adults: crit.adults, childAges: crit.childAges },
                                  addons: [],
                                  seenTotal: qty === needed ? s.total : undefined,
                                }),
                              )
                        }
                      >
                        {date ? 'Đặt ngay' : 'Chọn ngày'}
                      </Button>
                    </div>
                  </div>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      {lb && <Lightbox images={lb.unit.images} index={lb.i} onIndex={(i) => setLb(i === null ? null : { unit: lb.unit, i })} name={lb.unit.name} />}
    </>
  );
}

function CabinPhoto({ unit: u, onOpen }: { unit: Unit; onOpen: () => void }) {
  const tilt = useTilt();
  return (
    <button type="button" onClick={onOpen} className="card3d block w-full self-start rounded-[18px]" aria-label={`Xem ảnh ${u.name}`} {...tilt}>
      <span className="home-tilt block">
        <Img src={u.images[0]?.src} alt={u.images[0]?.alt ?? u.name} sizes="(min-width: 1024px) 460px, (min-width: 640px) 46vw, 100vw" className="home-tilt-img" />
        {u.images.length > 0 && (
          <span className="absolute bottom-3 right-3 inline-flex h-9 items-center gap-2 rounded-full bg-white px-3.5 text-[14px] font-bold text-navy">
            <Images className="size-4" aria-hidden />
            {u.images.length} ảnh
          </span>
        )}
      </span>
    </button>
  );
}

function Fact({ icon: I, children }: { icon: typeof Users; children: ReactNode }) {
  return (
    <li className="flex items-start gap-2.5">
      <I className="mt-[3px] size-[18px] shrink-0 text-teal" aria-hidden />
      <span>{children}</span>
    </li>
  );
}
