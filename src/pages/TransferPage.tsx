import { useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeftRight, Briefcase, CalendarDays, Check, Clock, MapPin, Plane, ShieldCheck, Users } from 'lucide-react';
import { db } from '@/database/db';
import { useLive } from '@/hooks/useData';
import { Seo, breadcrumbLd } from '@/components/seo/Seo';
import { Img } from '@/components/media/Img';
import { Breadcrumb, Badge, EmptyState, FaqAccordion } from '@/components/ui/primitives';
import { Button } from '@/components/ui/button';
import { Popover } from '@/components/ui/overlay';
import { Counter } from '@/components/ui/form';
import { DateCalendar } from '@/components/search/DatePicker';
import { checkoutHref } from '@/features/detail/parts';
import { quoteRequest } from '@/services/bookingService';
import { vehicleAvailability } from '@/services/inventoryService';
import { TRANSFER_PLACES } from '@/data/defaults';
import { CANCELLATION_LABEL } from '@/constants/labels';
import type { BookingRequest } from '@/types/booking';
import type { TransferRoute, Vehicle } from '@/types/models';
import { addDays, formatDate, nowHHmm, todayISO } from '@/utils/date';
import { cn, formatVND } from '@/utils/format';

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

  return (
    <>
      <Seo title="Xe đưa đón Hà Nội, Nội Bài, Vân Đồn – Hạ Long" description="Đặt xe riêng 4–16 chỗ đưa đón sân bay, Hà Nội, Hải Phòng đi Bãi Cháy, Tuần Châu. Giá trọn gói theo chặng, tài xế đón tận nơi." jsonLd={breadcrumbLd([{ name: 'Trang chủ', path: '/' }, { name: 'Xe đưa đón', path: '/xe-dua-don' }])} />
      <section className="relative isolate overflow-hidden bg-navy">
        <Img src="bai-chay-bridge" alt="" priority sizes="100vw" className="absolute inset-0 -z-10 size-full opacity-40" />
        <div className="absolute inset-0 -z-10 bg-gradient-to-b from-navy/70 via-navy/60 to-navy" />
        <div className="container-page pb-10 pt-6 sm:pb-14 sm:pt-10">
          <Breadcrumb light items={[{ label: 'Trang chủ', to: '/' }, { label: 'Xe đưa đón' }]} />
          <h1 className="mt-4 max-w-2xl font-serif font-medium text-[34px] leading-tight text-white sm:text-[46px]">Xe riêng đưa đón tới Hạ Long</h1>
          <p className="mt-3 max-w-xl text-[16px] leading-relaxed text-white/80">Giá trọn gói theo chặng đã gồm cầu đường, xăng xe và tài xế. Đón tận nơi tại sân bay, khách sạn hoặc bến tàu.</p>
          <TransferForm draft={draft} setDraft={setDraft} places={places} destinations={destinations} onSubmit={submit} error={error} />
        </div>
      </section>

      <div className="container-page pb-20 pt-10" id="ket-qua" style={{ scrollMarginTop: 96 }}>
        {!data ? (
          <div className="space-y-4">
            {[0, 1, 2].map((i) => (
              <div key={i} className="skeleton h-40 rounded-card" />
            ))}
          </div>
        ) : !match ? (
          <EmptyState title="Chưa có tuyến cố định cho hai điểm này" description="Gửi yêu cầu, tư vấn viên sẽ báo giá xe riêng trong giờ làm việc." action={<Button asChild><Link to="/lien-he?chu-de=xe-dua-don">Gửi yêu cầu báo giá</Link></Button>} />
        ) : (
          <Results c={applied} route={match.route} reverse={match.reverse} vehicles={data.vehicles} />
        )}

        {data && (
          <section className="mt-16" aria-labelledby="routes-title">
            <h2 id="routes-title" className="text-h3">
              Tuyến phổ biến
            </h2>
            <ul className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {data.routes.map((r) => {
                const min = Math.min(...Object.values(r.prices));
                return (
                  <li key={r.id}>
                    <button
                      type="button"
                      onClick={() => {
                        const next = { ...draft, from: r.from, to: r.to };
                        setDraft(next);
                        setParams(toParams({ ...applied, from: r.from, to: r.to }), { replace: true });
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }}
                      className="flex w-full items-center justify-between gap-4 rounded-card border border-line bg-white p-4 text-left transition hover:border-line-strong hover:shadow-soft"
                    >
                      <span className="min-w-0">
                        <span className="block truncate text-[15px] font-semibold text-navy">
                          {placeName(r.from)} → {placeName(r.to)}
                        </span>
                        <span className="mt-0.5 block text-[13px] text-muted">
                          {r.distanceKm} km · {r.durationLabel.replace('Khoảng ', '~')}
                        </span>
                      </span>
                      <span className="shrink-0 text-right">
                        <span className="block text-[12px] text-muted">từ</span>
                        <span className="tabular text-[15px] font-semibold text-navy">{formatVND(min)}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        <section className="mt-16 grid gap-10 lg:grid-cols-[1fr_1.2fr]" aria-labelledby="faq-title">
          <div>
            <h2 id="faq-title" className="text-h3">
              Câu hỏi thường gặp
            </h2>
            <p className="mt-2 text-[15px] text-muted">Giá hiển thị là giá theo xe, không tính theo đầu người.</p>
          </div>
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
  const cell = 'flex min-h-[64px] w-full flex-col justify-center rounded-input border border-line bg-white px-4 text-left';
  return (
    <form
      className="mt-8 rounded-banner bg-white p-4 shadow-float sm:p-5"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit();
      }}
    >
      <div className="mb-4 flex gap-2" role="radiogroup" aria-label="Loại chuyến">
        {(
          [
            ['one_way', 'Một chiều'],
            ['round_trip', 'Khứ hồi'],
          ] as const
        ).map(([v, l]) => (
          <button key={v} type="button" role="radio" aria-checked={draft.trip === v} onClick={() => set({ trip: v })} className={cn('h-10 rounded-full px-4 text-[14px] font-medium', draft.trip === v ? 'bg-navy text-white' : 'bg-ivory text-navy hover:bg-sand')}>
            {l}
          </button>
        ))}
      </div>
      <div className="grid gap-3 lg:grid-cols-[1fr_auto_1fr_1.3fr_1fr_auto]">
        <label className={cell}>
          <span className="text-[12px] font-semibold uppercase tracking-wide text-muted">Điểm đón</span>
          <select
            value={draft.from}
            onChange={(e) => {
              const from = e.target.value;
              set({ from, to: from === draft.to ? draft.from : draft.to });
            }}
            className="-ml-1 mt-0.5 w-full bg-transparent text-[15.5px] font-semibold text-navy focus:outline-none"
          >
            {places.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
        <button type="button" onClick={() => set({ from: draft.to, to: draft.from })} aria-label="Đổi chiều điểm đón và điểm đến" className="mx-auto grid size-11 place-items-center self-center rounded-full border border-line bg-white text-navy hover:bg-mist">
          <ArrowLeftRight className="size-[18px] max-lg:rotate-90" aria-hidden />
        </button>
        <label className={cell}>
          <span className="text-[12px] font-semibold uppercase tracking-wide text-muted">Điểm đến</span>
          <select value={draft.to} onChange={(e) => set({ to: e.target.value })} className="-ml-1 mt-0.5 w-full bg-transparent text-[15.5px] font-semibold text-navy focus:outline-none">
            {!destinations.some((d) => d.id === draft.to) && <option value={draft.to}>{placeName(draft.to)} (chưa có tuyến)</option>}
            {destinations.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
        </label>
        <div className={cn('grid gap-3', draft.trip === 'round_trip' ? 'grid-cols-2' : 'grid-cols-1')}>
          <DateTimeCell label="Ngày giờ đón" date={draft.date} time={draft.time} minTime={minTime} open={open === 'date'} onOpen={(v) => setOpen(v ? 'date' : '')} onDate={(d) => set({ date: d, rdate: draft.rdate < d ? addDays(d, 1) : draft.rdate })} onTime={(t) => set({ time: t })} />
          {draft.trip === 'round_trip' && <DateTimeCell label="Chiều về" date={draft.rdate} time={draft.rtime} min={draft.date} open={open === 'rdate'} onOpen={(v) => setOpen(v ? 'rdate' : '')} onDate={(d) => set({ rdate: d })} onTime={(t) => set({ rtime: t })} />}
        </div>
        <Popover
          open={open === 'pax'}
          onOpenChange={(v) => setOpen(v ? 'pax' : '')}
          align="end"
          className="w-[300px]"
          trigger={
            <button type="button" className={cell}>
              <span className="text-[12px] font-semibold uppercase tracking-wide text-muted">Khách & hành lý</span>
              <span className="mt-0.5 text-[15.5px] font-semibold text-navy">
                {draft.pax} khách · {draft.bags} vali
              </span>
            </button>
          }
        >
          <div className="space-y-4">
            <Counter label="Hành khách" description="Gồm cả trẻ em" value={draft.pax} min={1} max={45} onChange={(v) => set({ pax: v })} />
            <Counter label="Vali cỡ lớn" value={draft.bags} min={0} max={45} onChange={(v) => set({ bags: v })} />
            <Button size="sm" block onClick={() => setOpen('')}>
              Xong
            </Button>
          </div>
        </Popover>
        <Button type="submit" size="lg" className="h-16 lg:px-8">
          Tìm xe
        </Button>
      </div>
      {error && (
        <p role="alert" className="mt-3 text-[14px] text-danger">
          {error}
        </p>
      )}
    </form>
  );
}

function DateTimeCell({ label, date, time, min, minTime, open, onOpen, onDate, onTime }: { label: string; date: string; time: string; min?: string; minTime?: string; open: boolean; onOpen: (v: boolean) => void; onDate: (d: string) => void; onTime: (t: string) => void }) {
  return (
    <div className="flex min-h-[64px] items-stretch rounded-input border border-line bg-white">
      <Popover
        open={open}
        onOpenChange={onOpen}
        trigger={
          <button type="button" className="flex min-w-0 flex-1 flex-col justify-center px-4 text-left">
            <span className="text-[12px] font-semibold uppercase tracking-wide text-muted">{label}</span>
            <span className="mt-0.5 flex items-center gap-1.5 text-[15.5px] font-semibold text-navy">
              <CalendarDays className="size-4 shrink-0 text-teal" aria-hidden />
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
      <label className="flex items-center border-l border-line px-2">
        <span className="sr-only">Giờ – {label}</span>
        <select value={time} onChange={(e) => onTime(e.target.value)} className="h-full bg-transparent px-1 text-[15px] font-semibold text-navy tabular focus:outline-none">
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
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="res-title" className="text-h3">
            {from} → {to}
          </h2>
          <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-[14.5px] text-muted">
            <span className="inline-flex items-center gap-1.5">
              <MapPin className="size-4" aria-hidden />
              {route.distanceKm} km · {route.durationLabel}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Clock className="size-4" aria-hidden />
              Đón {formatDate(c.date)} lúc {c.time}
              {c.trip === 'round_trip' && ` · về ${formatDate(c.rdate)} lúc ${c.rtime}`}
            </span>
          </p>
        </div>
        <Badge tone="info">{c.trip === 'round_trip' ? 'Khứ hồi · giá 2 chiều' : 'Một chiều'}</Badge>
      </div>
      <ul className="mt-6 space-y-4">
        {(rows ?? []).map(({ v, req, avail, quote }) => {
          const tooSmall = c.pax > v.seats || c.bags > v.luggage;
          const soldOut = avail < (c.trip === 'round_trip' && c.rdate === c.date ? 2 : 1);
          const disabled = tooSmall || soldOut || !quote;
          return (
            <li key={v.id} className={cn('grid gap-4 rounded-card border bg-white p-4 sm:grid-cols-[220px_1fr_auto] sm:gap-6 sm:p-5', disabled ? 'border-line opacity-80' : 'border-line hover:shadow-soft')}>
              <div className="relative aspect-[16/10] overflow-hidden rounded-[12px] bg-mist">
                <Img src={v.images[0]?.src} alt={v.images[0]?.alt ?? v.name} sizes="220px" className="absolute inset-0 size-full" />
                <span className="absolute left-2 top-2 rounded-full bg-white/90 px-2 py-0.5 text-[11.5px] font-medium text-muted">Ảnh minh hoạ</span>
              </div>
              <div className="min-w-0">
                <h3 className="text-[18px] font-semibold text-navy">{v.name}</h3>
                <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-[14px] text-muted">
                  <span className="inline-flex items-center gap-1.5">
                    <Users className="size-4" aria-hidden />
                    Tối đa {v.seats} khách
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Briefcase className="size-4" aria-hidden />
                    {v.luggage} vali
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <ShieldCheck className="size-4" aria-hidden />
                    {CANCELLATION_LABEL[v.cancellationPolicy]}
                  </span>
                </p>
                <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-[13.5px] text-ink">
                  {v.amenities.map((a) => (
                    <li key={a} className="inline-flex items-center gap-1.5">
                      <Check className="size-3.5 text-success" aria-hidden />
                      {a}
                    </li>
                  ))}
                </ul>
                <p className="mt-2 text-[13px] text-muted">{v.policies.join(' · ')}</p>
              </div>
              <div className="flex flex-row items-end justify-between gap-3 border-t border-line pt-4 sm:min-w-[190px] sm:flex-col sm:items-end sm:border-0 sm:pt-0">
                <div className="sm:text-right">
                  <p className="tabular text-[22px] font-semibold text-navy">{formatVND(route.prices[v.id] * (c.trip === 'round_trip' ? 2 : 1))}</p>
                  <p className="text-[12.5px] text-muted">{quote ? `Tổng ${formatVND(quote.breakdown.total)} gồm thuế phí` : 'Giá theo xe'}</p>
                  {!tooSmall && !soldOut && avail <= 2 && <p className="mt-1 text-[12.5px] font-medium text-promo">Chỉ còn {avail} xe</p>}
                </div>
                {tooSmall ? (
                  <p className="max-w-[180px] text-right text-[13px] text-muted">Không đủ chỗ cho {c.pax} khách, {c.bags} vali</p>
                ) : soldOut ? (
                  <p className="text-[13px] font-medium text-danger">Đã kín lịch</p>
                ) : (
                  <Button disabled={disabled} onClick={() => quote && navigate(checkoutHref({ request: req, addons: [], seenTotal: quote.breakdown.total }))}>
                    Chọn xe
                  </Button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      <p className="mt-4 flex items-center gap-2 text-[13.5px] text-muted">
        <Plane className="size-4" aria-hidden />
        Đón sân bay: nhập số hiệu chuyến bay ở bước tiếp theo để tài xế theo dõi giờ hạ cánh.
      </p>
    </section>
  );
}
