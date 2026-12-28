import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeftRight, ArrowRight, Briefcase, CalendarDays, Check, Plane, Search, ShieldCheck, Users } from 'lucide-react';
import { db } from '@/database/db';
import { useLive } from '@/hooks/useData';
import { Seo, breadcrumbLd } from '@/components/seo/Seo';
import { Img } from '@/components/media/Img';
import { EmptyState, FaqAccordion } from '@/components/ui/primitives';
import { Button } from '@/components/ui/button';
import { Popover } from '@/components/ui/overlay';
import { Counter } from '@/components/ui/form';
import { DateCalendar } from '@/components/search/DatePicker';
import { checkoutHref } from '@/features/detail/parts';
import { isIllustrative } from '@/features/detail/Gallery';
import { Heading, Segment } from '@/features/home/parts';
import { BAY_SOURCE, BayCanvas } from '@/features/scene/BayCanvas';
import { bayPoint } from '@/features/scene/bayGeo';
import { PageHero } from '@/features/scene/PageHero';
import { ReliefPhoto } from '@/features/scene/ReliefPhoto';
import { useTilt } from '@/features/scene/useTilt';
import { quoteRequest } from '@/services/bookingService';
import { vehicleAvailability } from '@/services/inventoryService';
import { TRANSFER_PLACES } from '@/data/defaults';
import { CANCELLATION_LABEL } from '@/constants/labels';
import type { BookingRequest, Quote } from '@/types/booking';
import type { TransferRoute, Vehicle } from '@/types/models';
import { addDays, formatDate, nowHHmm, todayISO } from '@/utils/date';
import { cn, formatVND } from '@/utils/format';
import '@/styles/book.css';

const TIMES = Array.from({ length: 40 }, (_, i) => {
  const m = 4 * 60 + i * 30;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
});

const placeName = (id: string) => TRANSFER_PLACES.find((p) => p.id === id)?.name ?? id;

/** Tìm tuyến theo cặp điểm, hỗ trợ đi chiều ngược. */
function findRoute(routes: TransferRoute[], from: string, to: string): { route: TransferRoute; reverse: boolean } | null {
  for (const r of routes) {
    if (r.from === from && r.to === to) return { route: r, reverse: false };
    if (r.from === to && r.to === from) return { route: r, reverse: true };
  }
  return null;
}

interface Criteria {
  from: string;
  to: string;
  trip: 'one_way' | 'round_trip';
  date: string;
  time: string;
  rdate: string;
  rtime: string;
  pax: number;
  bags: number;
}

function readCriteria(p: URLSearchParams): Criteria {
  const tomorrow = addDays(todayISO(), 1);
  const date = p.get('ngay') ?? tomorrow;
  return {
    from: p.get('tu') ?? 'noi-bai',
    to: p.get('den') ?? 'bai-chay',
    trip: p.get('chieu') === 'khu-hoi' ? 'round_trip' : 'one_way',
    date,
    time: p.get('gio') ?? '09:00',
    rdate: p.get('ngay-ve') ?? addDays(date, 2),
    rtime: p.get('gio-ve') ?? '12:00',
    pax: Math.max(1, Number(p.get('khach') ?? p.get('nguoi-lon')) || 2),
    bags: Math.max(0, Number(p.get('hanh-ly') ?? 2) || 0),
  };
}

function toParams(c: Criteria): Record<string, string> {
  const o: Record<string, string> = { tu: c.from, den: c.to, ngay: c.date, gio: c.time, khach: String(c.pax), 'hanh-ly': String(c.bags) };
  if (c.trip === 'round_trip') Object.assign(o, { chieu: 'khu-hoi', 'ngay-ve': c.rdate, 'gio-ve': c.rtime });
  return o;
}

export function TransferPage() {
  const [params, setParams] = useSearchParams();
  const applied = readCriteria(params);
  const [draft, setDraft] = useState<Criteria>(applied);
  const [error, setError] = useState('');
  const data = useLive(async () => {
    const [routes, vehicles] = await Promise.all([db.transferRoutes.toArray(), db.vehicles.toArray()]);
    return { routes: routes.filter((r) => r.active), vehicles: vehicles.filter((v) => v.status === 'active' && v.moderation === 'approved').sort((a, b) => a.seats - b.seats) };
  }, []);

  const places = useMemo(() => {
    if (!data) return [];
    const used = new Set(data.routes.flatMap((r) => [r.from, r.to]));
    return TRANSFER_PLACES.filter((p) => used.has(p.id));
  }, [data]);
  const destinations = useMemo(() => (data ? places.filter((p) => p.id !== draft.from && findRoute(data.routes, draft.from, p.id)) : []), [data, places, draft.from]);

  const submit = () => {
    if (!data) return;
    if (!findRoute(data.routes, draft.from, draft.to)) return setError('Chưa có tuyến cố định giữa hai điểm này. Bạn có thể gửi yêu cầu để được báo giá riêng.');
    const now = nowHHmm();
    if (draft.date < todayISO() || (draft.date === todayISO() && draft.time <= now)) return setError('Thời gian đón không được ở quá khứ.');
    if (draft.trip === 'round_trip' && `${draft.rdate} ${draft.rtime}` <= `${draft.date} ${draft.time}`) return setError('Chiều về phải sau chiều đi.');
    setError('');
    setParams(toParams(draft), { replace: true });
    requestAnimationFrame(() => document.getElementById('ket-qua')?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };

  const match = data ? findRoute(data.routes, applied.from, applied.to) : null;

  const map = useDropPoint(applied);

  return (
    <>
      <Seo title="Xe đưa đón Hà Nội, Nội Bài, Vân Đồn – Hạ Long" description="Đặt xe riêng 4–16 chỗ đưa đón sân bay, Hà Nội, Hải Phòng đi Bãi Cháy, Tuần Châu. Giá trọn gói theo chặng, tài xế đón tận nơi." jsonLd={breadcrumbLd([{ name: 'Trang chủ', path: '/' }, { name: 'Xe đưa đón', path: '/xe-dua-don' }])} />
      <PageHero
        className="book-hero"
        scene={
          <div className="ride-photo">
            <ReliefPhoto src="bai-chay-bridge-3" priority />
          </div>
        }
        crumbs={[{ label: 'Trang chủ', to: '/' }, { label: 'Xe đưa đón' }]}
        title="Xe riêng đưa đón tới Hạ Long"
        intro="Giá trọn gói theo chặng đã gồm cầu đường, xăng xe và tài xế. Đón tận nơi tại sân bay, khách sạn hoặc bến tàu."
        dock={<TransferForm draft={draft} setDraft={setDraft} places={places} destinations={destinations} onSubmit={submit} error={error} />}
      />

      <div className="container-wide pb-20 pt-24 lg:pb-28" id="ket-qua" style={{ scrollMarginTop: 32 }}>
        {!data ? (
          <RowSkeleton />
        ) : !match ? (
          <EmptyState title="Chưa có tuyến cố định cho hai điểm này" description="Gửi yêu cầu, tư vấn viên sẽ báo giá xe riêng trong giờ làm việc." action={<Button asChild><Link to="/lien-he?chu-de=xe-dua-don">Gửi yêu cầu báo giá</Link></Button>} />
        ) : (
          <Results c={applied} route={match.route} reverse={match.reverse} vehicles={data.vehicles} />
        )}

        {data && (
          <section className="mt-20 lg:mt-28" aria-labelledby="routes-title">
            <Heading id="routes-title" title="Tuyến phổ biến" subtitle="Chọn một tuyến để xem giá từng loại xe. Giá tính theo xe, chưa gồm thuế và phí dịch vụ." />
            <div className={cn('mt-8 grid items-start gap-x-14 gap-y-8 lg:mt-10', map && 'lg:grid-cols-2')}>
              {map && (
                <figure className="min-w-0 lg:sticky lg:top-[104px]">
                  <div className="ride-map">
                    <BayCanvas key={map.name} route={null} at={map.at} pin={map} />
                  </div>
                  <figcaption className="mt-3 text-[13px] leading-normal text-muted">{BAY_SOURCE}</figcaption>
                </figure>
              )}
              <ul className="min-w-0 divide-y divide-line border-y border-line">
                {data.routes.map((r) => {
                  const min = Math.min(...Object.values(r.prices));
                  const current = r.id === match?.route.id;
                  return (
                    <li key={r.id}>
                      <button
                        type="button"
                        aria-current={current || undefined}
                        onClick={() => {
                          const next = { ...draft, from: r.from, to: r.to };
                          setDraft(next);
                          setParams(toParams({ ...applied, from: r.from, to: r.to }), { replace: true });
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                        className={cn('group flex w-full items-center justify-between gap-5 rounded-[12px] px-2 py-4 text-left transition-colors hover:bg-mist sm:px-4', current && 'bg-mist')}
                      >
                        <span className="min-w-0">
                          <span className="block text-[17px] font-bold leading-snug text-navy">
                            {placeName(r.from)} đến {placeName(r.to)}
                          </span>
                          <span className="mt-1 block text-[15px] text-muted">
                            {r.distanceKm} km, {r.durationLabel.toLowerCase()}
                          </span>
                        </span>
                        <span className="flex shrink-0 items-center gap-3">
                          <span className="tabular whitespace-nowrap text-[17px] font-bold text-navy">
                            <span className="text-[15px] font-normal text-muted">từ</span> {formatVND(min)}
                          </span>
                          <ArrowRight className="size-[18px] text-teal transition-transform group-hover:translate-x-1 max-sm:hidden" aria-hidden />
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          </section>
        )}

        <section className="mt-20 grid gap-x-14 gap-y-8 lg:mt-28 lg:grid-cols-[1fr_1.4fr]" aria-labelledby="faq-title">
          <Heading id="faq-title" title="Câu hỏi thường gặp" subtitle="Giá hiển thị là giá theo xe, không tính theo đầu người." className="content-start" />
          <FaqAccordion
            items={[
              { q: 'Giá đã gồm những gì?', a: 'Giá theo chặng đã gồm xăng xe, phí cầu đường, bến bãi và tài xế. Thuế VAT và phí dịch vụ hiển thị riêng ở bước thanh toán.' },
              { q: 'Chuyến bay của tôi bị trễ thì sao?', a: 'Nhập số hiệu chuyến bay khi đặt, tài xế sẽ theo dõi giờ hạ cánh thực tế. Xe chờ miễn phí 30 phút sau khi máy bay hạ cánh; sau đó tính phụ thu theo chính sách của từng loại xe.' },
              { q: 'Tôi có thể dừng dọc đường không?', a: 'Có thể dừng nghỉ ngắn trên cao tốc. Điểm dừng thêm ngoài lộ trình cần báo trước trong ghi chú cho tài xế và có thể phát sinh phụ thu.' },
              { q: 'Huỷ chuyến được hoàn tiền thế nào?', a: 'Theo chính sách huỷ ghi trên từng loại xe. Phần lớn xe áp dụng huỷ linh hoạt: miễn phí trước 2 ngày.' },
            ]}
          />
        </section>
      </div>
    </>
  );
}

/** Đầu Hạ Long của tuyến đang chọn, để ghim lên bản đồ vịnh. Khu vực trùng mã với điểm đón trả. */
function useDropPoint(c: Criteria) {
  const areas = useLive(() => db.areas.toArray(), []);
  return useMemo(() => {
    for (const id of [c.to, c.from]) {
      const area = areas?.find((a) => a.slug === id);
      const at = area && bayPoint(area.location);
      if (at) return { name: placeName(id), at };
    }
    return null;
  }, [areas, c.to, c.from]);
}

function RowSkeleton() {
  return (
    <div className="space-y-10" aria-busy="true" aria-label="Đang tải">
      {[0, 1, 2].map((i) => (
        <div key={i} className="grid gap-6 lg:grid-cols-[400px_1fr] lg:gap-10">
          <div className="skeleton aspect-[8/5] rounded-[18px]" />
          <div className="skeleton h-36 rounded-[18px]" />
        </div>
      ))}
    </div>
  );
}

function TransferForm({
  draft,
  setDraft,
  places,
  destinations,
  onSubmit,
  error,
}: {
  draft: Criteria;
  setDraft: (c: Criteria) => void;
  places: { id: string; name: string }[];
  destinations: { id: string; name: string }[];
  onSubmit: () => void;
  error: string;
}) {
  const [open, setOpen] = useState<'' | 'date' | 'rdate' | 'pax'>('');
  const set = (patch: Partial<Criteria>) => setDraft({ ...draft, ...patch });
  const minTime = draft.date === todayISO() ? nowHHmm() : '';
  return (
    <form
      className="dock p-2 sm:p-3"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
    >
      <div className="mb-1.5 sm:w-fit">
        <Segment label="Loại chuyến" value={draft.trip} onChange={(trip) => set({ trip })} items={[{ value: 'one_way', label: 'Một chiều' }, { value: 'round_trip', label: 'Khứ hồi' }]} />
      </div>
      <div className="flex flex-col gap-x-2 xl:flex-row xl:items-center">
        <div className="relative flex min-w-0 max-sm:flex-col sm:items-center xl:flex-[2]">
          <label className={cn(CELL, LINE)}>
            <span className={LABEL}>Điểm đón</span>
            <select
              value={draft.from}
              onChange={(e) => {
                const from = e.target.value;
                set({ from, to: from === draft.to ? draft.from : draft.to });
              }}
              className={SELECT}
            >
              {places.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
          <button type="button" onClick={() => set({ from: draft.to, to: draft.from })} aria-label="Đổi chiều điểm đón và điểm đến" className="grid size-11 shrink-0 place-items-center rounded-full border border-line bg-white text-navy hover:bg-mist max-sm:absolute max-sm:right-3 max-sm:top-1/2 max-sm:z-10 max-sm:-translate-y-1/2">
            <ArrowLeftRight className="size-[18px] max-sm:rotate-90" aria-hidden />
          </button>
          <label className={cn(CELL, LINE)}>
            <span className={LABEL}>Điểm đến</span>
            <select value={draft.to} onChange={(e) => set({ to: e.target.value })} className={SELECT}>
              {!destinations.some((d) => d.id === draft.to) && <option value={draft.to}>{placeName(draft.to)} (chưa có tuyến)</option>}
              {destinations.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </label>
        </div>
        <span className="hidden h-10 w-px shrink-0 bg-line xl:block" aria-hidden />
        <div className={cn('flex min-w-0 max-sm:flex-col sm:items-center', draft.trip === 'round_trip' ? 'xl:flex-[3.1]' : 'xl:flex-[1.9]')}>
          <DateTimeCell label="Ngày đón" date={draft.date} time={draft.time} minTime={minTime} open={open === 'date'} onOpen={(v) => setOpen(v ? 'date' : '')} onDate={(d) => set({ date: d, rdate: draft.rdate < d ? addDays(d, 1) : draft.rdate })} onTime={(t) => set({ time: t })} />
          {draft.trip === 'round_trip' && DIVIDER}
          {draft.trip === 'round_trip' && <DateTimeCell label="Ngày về" date={draft.rdate} time={draft.rtime} min={draft.date} open={open === 'rdate'} onOpen={(v) => setOpen(v ? 'rdate' : '')} onDate={(d) => set({ rdate: d })} onTime={(t) => set({ rtime: t })} />}
          {DIVIDER}
          <Popover
            open={open === 'pax'}
            onOpenChange={(v) => setOpen(v ? 'pax' : '')}
            align="end"
            className="w-[320px]"
            trigger={
              <button type="button" className={cn(CELL, 'sm:flex-[0.8]')}>
                <span className={LABEL}>Khách và hành lý</span>
                <span className="whitespace-nowrap text-[16px] font-bold text-navy">
                  {draft.pax} khách, {draft.bags} vali
                </span>
              </button>
            }
          >
            <div className="space-y-4">
              <Counter label="Hành khách" description="Gồm cả trẻ em" value={draft.pax} min={1} max={45} onChange={(v) => set({ pax: v })} />
              <Counter label="Vali cỡ lớn" value={draft.bags} min={0} max={45} onChange={(v) => set({ bags: v })} />
              <Button block onClick={() => setOpen('')}>
                Xong
              </Button>
            </div>
          </Popover>
        </div>
        <Button type="submit" variant="cta" size="lg" className="mt-2 h-[58px] text-[16px] xl:mt-0 xl:px-7">
          <Search aria-hidden />
          Tìm xe
        </Button>
      </div>
      {error && (
        <p role="alert" className="px-3 pb-2 pt-3 text-[15px] font-semibold text-danger">
          {error}
        </p>
      )}
    </form>
  );
}

const CELL = 'flex min-h-[62px] min-w-0 flex-1 flex-col justify-center rounded-[12px] px-3.5 text-left transition-colors hover:bg-mist has-[select:focus-visible]:bg-mist has-[select:focus-visible]:ring-2 has-[select:focus-visible]:ring-sail';
const LINE = 'max-sm:border-b max-sm:border-line max-sm:rounded-b-none';
const DIVIDER = <span className="mx-1 hidden h-10 w-px shrink-0 bg-line sm:block" aria-hidden />;
const LABEL = 'block text-[14px] font-medium text-muted';
const SELECT = '-ml-1 w-full cursor-pointer truncate bg-transparent text-[16px] font-bold text-navy focus:outline-none max-sm:w-[calc(100%-56px)]';

function DateTimeCell({ label, date, time, min, minTime, open, onOpen, onDate, onTime }: { label: string; date: string; time: string; min?: string; minTime?: string; open: boolean; onOpen: (v: boolean) => void; onDate: (d: string) => void; onTime: (t: string) => void }) {
  return (
    <div className={cn('flex min-w-0 flex-1 items-stretch', LINE)}>
      <Popover
        open={open}
        onOpenChange={onOpen}
        trigger={
          <button type="button" className={cn(CELL, 'sm:flex-none')}>
            <span className={LABEL}>{label}</span>
            <span className="tabular flex items-center gap-2 text-[16px] font-bold text-navy">
              <CalendarDays className="size-[17px] shrink-0 text-teal" aria-hidden />
              {formatDate(date)}
            </span>
          </button>
        }
      >
        <DateCalendar
          months={1}
          min={min}
          value={date}
          onChange={(d) => {
            onDate(d);
            onOpen(false);
          }}
        />
      </Popover>
      <label className={cn(CELL, 'flex-none px-2')}>
        <span className={LABEL}>
          Giờ<span className="sr-only"> {label.toLowerCase()}</span>
        </span>
        <select value={time} onChange={(e) => onTime(e.target.value)} className="tabular -ml-1 cursor-pointer bg-transparent text-[16px] font-bold text-navy focus:outline-none">
          {TIMES.map((t) => (
            <option key={t} value={t} disabled={!!minTime && t <= minTime}>
              {t}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}

function Results({ c, route, reverse, vehicles }: { c: Criteria; route: TransferRoute; reverse: boolean; vehicles: Vehicle[] }) {
  const navigate = useNavigate();
  const priced = vehicles.filter((v) => route.prices[v.id]);
  const rows = useLive(
    async () =>
      Promise.all(
        priced.map(async (v) => {
          const req: BookingRequest = { kind: 'transfer', vehicleId: v.id, routeId: route.id, reverse, tripType: c.trip, date: c.date, time: c.time, returnDate: c.trip === 'round_trip' ? c.rdate : null, returnTime: c.trip === 'round_trip' ? c.rtime : null, passengers: c.pax, luggage: c.bags };
          const days = c.trip === 'round_trip' ? [c.date, c.rdate] : [c.date];
          const avail = Math.min(...(await Promise.all(days.map((d) => vehicleAvailability(v.id, d)))));
          const quote = await quoteRequest(req).catch(() => null);
          return { v, req, avail, quote };
        }),
      ),
    [route.id, reverse, JSON.stringify(c), priced.map((v) => v.id).join()],
  );
  const from = placeName(reverse ? route.to : route.from);
  const to = placeName(reverse ? route.from : route.to);
  return (
    <section aria-labelledby="res-title">
      <Heading
        id="res-title"
        title={`${from} đến ${to}`}
        subtitle={`${route.distanceKm} km, ${route.durationLabel.toLowerCase()}. Đón ${formatDate(c.date)} lúc ${c.time}${c.trip === 'round_trip' ? `, về ${formatDate(c.rdate)} lúc ${c.rtime}. Giá đã tính cả hai chiều.` : '. Giá một chiều.'}`}
      />
      {rows === undefined ? (
        <div className="mt-10">
          <RowSkeleton />
        </div>
      ) : (
        <ul className="mt-4 divide-y divide-line lg:mt-6">
          {rows.map((r) => (
            <VehicleRow key={r.v.id} c={c} {...r} price={route.prices[r.v.id] * (c.trip === 'round_trip' ? 2 : 1)} onPick={() => r.quote && navigate(checkoutHref({ request: r.req, addons: [], seenTotal: r.quote.breakdown.total }))} />
          ))}
        </ul>
      )}
      <p className="flex items-start gap-2.5 border-t border-line pt-6 text-[16px] text-muted">
        <Plane className="mt-1 size-[18px] shrink-0 text-teal" aria-hidden />
        Đón sân bay: nhập số hiệu chuyến bay ở bước tiếp theo để tài xế theo dõi giờ hạ cánh.
      </p>
    </section>
  );
}

function VehicleRow({ c, v, avail, quote, price, onPick }: { c: Criteria; v: Vehicle; avail: number; quote: Quote | null; price: number; onPick: () => void }) {
  const tilt = useTilt();
  const tooSmall = c.pax > v.seats || c.bags > v.luggage;
  const soldOut = avail < (c.trip === 'round_trip' && c.rdate === c.date ? 2 : 1);
  const off = tooSmall || soldOut;
  return (
    <li className="grid gap-x-10 gap-y-5 py-8 md:grid-cols-[minmax(0,340px)_1fr] lg:grid-cols-[minmax(0,400px)_1fr_230px] lg:py-10">
      <div className={cn('card3d min-w-0 md:max-lg:row-span-2', off && 'opacity-60 grayscale')} {...tilt}>
        <div className="home-tilt" style={{ aspectRatio: '8/5' }}>
          <Img src={v.images[0]?.src} alt={v.images[0]?.alt ?? v.name} sizes="(min-width: 768px) 440px, 100vw" className="home-tilt-img" />
          {v.images[0] && isIllustrative(v.images[0].src) && <span className="absolute bottom-3 left-3 rounded-[8px] bg-navy/75 px-2.5 py-1 text-[13px] text-white">Ảnh minh hoạ</span>}
        </div>
      </div>
      <div className="min-w-0 lg:pt-1">
        <h3 className="text-[22px] font-bold leading-tight lg:text-[25px]">{v.name}</h3>
        <ul className="mt-3 flex flex-wrap gap-x-6 gap-y-2 text-[16px] font-semibold text-navy">
          <li className="inline-flex items-center gap-2">
            <Users className="size-5 text-teal" strokeWidth={1.7} aria-hidden />
            Tối đa {v.seats} khách
          </li>
          <li className="inline-flex items-center gap-2">
            <Briefcase className="size-5 text-teal" strokeWidth={1.7} aria-hidden />
            {v.luggage} vali
          </li>
          <li className="inline-flex items-center gap-2">
            <ShieldCheck className="size-5 text-teal" strokeWidth={1.7} aria-hidden />
            {CANCELLATION_LABEL[v.cancellationPolicy]}
          </li>
        </ul>
        <ul className="mt-4 flex flex-wrap gap-x-6 gap-y-1.5 text-[16px]" aria-label="Có sẵn trên xe">
          {v.amenities.map((a) => (
            <li key={a} className="inline-flex items-center gap-2">
              <Check className="size-4 text-success" aria-hidden />
              {a}
            </li>
          ))}
        </ul>
        <p className="mt-4 max-w-[38em] text-[15px] leading-relaxed text-muted">{v.policies.join('. ')}.</p>
      </div>
      <div className="flex min-w-0 flex-col gap-4 md:max-lg:col-start-2 lg:items-end lg:pt-1 lg:text-right">
        <div>
          <p className="tabular text-[28px] font-bold leading-tight text-navy">{formatVND(quote ? quote.breakdown.total : price)}</p>
          <p className="mt-1 text-[15px] leading-normal text-muted">
            {quote ? (
              <>
                Đã gồm thuế, phí
                <br />
                Giá xe {formatVND(price)}
              </>
            ) : (
              'Giá theo xe'
            )}
          </p>
          {!off && avail <= 2 && <p className="mt-1.5 text-[15px] font-semibold text-danger">Chỉ còn {avail} xe</p>}
        </div>
        {tooSmall ? (
          <p className="text-[16px] font-semibold text-navy">
            Không đủ chỗ cho {c.pax} khách, {c.bags} vali
          </p>
        ) : soldOut ? (
          <p className="text-[16px] font-semibold text-danger">Đã kín lịch</p>
        ) : (
          <Button variant="cta" size="lg" disabled={!quote} onClick={onPick} aria-label={`Chọn xe: ${v.name}`} className="w-full text-[16px] sm:max-md:w-auto lg:w-[190px]">
            Chọn xe
          </Button>
        )}
      </div>
    </li>
  );
}
