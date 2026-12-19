import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Anchor, BedDouble, CalendarClock, Maximize2, Mountain, Ship, ShieldCheck, Users } from 'lucide-react';
import { db } from '@/database/db';
import { useLive, useSettings } from '@/hooks/useData';
import { Seo, breadcrumbLd, siteUrl } from '@/components/seo/Seo';
import { Img } from '@/components/media/Img';
import { FaqAccordion, Tabs } from '@/components/ui/primitives';
import { Button } from '@/components/ui/button';
import { PageSkeleton } from '@/components/ui/PageSkeleton';
import { Gallery, Lightbox } from '@/features/detail/Gallery';
import { AmenityGrid, Checklist, DetailHeading, InfoRows, MobileBookingBar, Note, NotFoundDetail, ReadMore, Section, SectionNav, checkoutHref } from '@/features/detail/parts';
import { ReviewsBlock } from '@/features/detail/Reviews';
import { LocationBlock } from '@/features/detail/Location';
import { ItineraryTimeline } from '@/features/detail/Itinerary';
import { PackagePicker } from '@/features/detail/PackagePicker';
import { CriteriaBar, useCriteria } from '@/features/listing/CriteriaBar';
import { loadRateContext, unitsNeeded } from '@/features/listing/useStayQuotes';
import { minUnitAvailable } from '@/services/inventoryService';
import { cancellationSummary, quoteUnit } from '@/services/pricing';
import { CANCELLATION_LABEL, CRUISE_ACTIVITY_LABEL, CRUISE_ROUTE_LABEL } from '@/constants/labels';
import { absolutePhotoUrl } from '@/data/photos';
import type { Cruise, Itinerary, TicketPackage, Unit } from '@/types/models';
import { addDays, formatDate, todayISO } from '@/utils/date';
import { cn, formatVND } from '@/utils/format';

export default function CruiseDetailPage() {
  const { slug = '' } = useParams();
  const data = useLive(async () => {
    const c = await db.cruises.where('slug').equals(slug).first();
    if (!c || c.status !== 'active' || c.moderation !== 'approved') return null;
    const [units, packages] = await Promise.all([
      db.units.where('parentId').equals(c.id).filter((u) => u.status === 'active').sortBy('sortOrder'),
      db.packages.where('parentId').equals(c.id).filter((p) => p.status === 'active').sortBy('sortOrder'),
    ]);
    return { c, units, packages };
  }, [slug]);
  if (data === undefined) return <PageSkeleton />;
  if (data === null) return <NotFoundDetail what="Du thuyền" back={{ to: '/du-thuyen', label: 'Xem du thuyền khác' }} />;
  return <CruiseDetail c={data.c} units={data.units} packages={data.packages} />;
}

function CruiseDetail({ c, units, packages }: { c: Cruise; units: Unit[]; packages: TicketPackage[] }) {
  const settings = useSettings();
  const crit = useCriteria();
  const [code, setCode] = useState<Itinerary['code']>(c.itineraries[0]?.code ?? 'day');
  const it = c.itineraries.find((i) => i.code === code) ?? c.itineraries[0];
  const overnight = (it?.nights ?? 0) > 0;
  const date = crit.date;
  const tooSoon = overnight && date === todayISO();
  const fromPrice = overnight ? Math.min(...units.map((u) => u.basePrice + Math.min(0, ...u.ratePlans.map((p) => p.priceDelta)))) : packages.length ? Math.min(...packages.map((p) => p.priceAdult)) : null;
  const priceUnit = overnight ? (c.privateCharter ? '/ tàu / đêm' : '/ cabin / đêm') : '/ khách';
  const goBook = () => document.getElementById('dat-cho')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  const typeLabel = c.privateCharter ? 'Du thuyền thuê riêng' : c.type === 'overnight' ? 'Du thuyền ngủ đêm' : 'Du thuyền trong ngày';
  const cabins = units.reduce((s, u) => s + u.totalUnits, 0);

  const crumbs = [{ label: 'Trang chủ', to: '/' }, { label: 'Du thuyền', to: '/du-thuyen' }, { label: CRUISE_ROUTE_LABEL[c.route], to: `/du-thuyen?tuyen=${c.route}` }, { label: c.name }];
  const ld = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: c.name,
    description: c.shortDescription,
    image: c.images.slice(0, 4).map((i) => absolutePhotoUrl(i.src)),
    url: siteUrl(`/du-thuyen/${c.slug}`),
    category: typeLabel,
    ...(c.ratingCount ? { aggregateRating: { '@type': 'AggregateRating', ratingValue: c.ratingAvg.toFixed(1), reviewCount: c.ratingCount, bestRating: 5 } } : {}),
    ...(fromPrice ? { offers: { '@type': 'AggregateOffer', priceCurrency: 'VND', lowPrice: fromPrice, availability: 'https://schema.org/InStock' } } : {}),
  };

  const nav = [
    { id: 'tong-quan', label: 'Tổng quan' },
    { id: 'lich-trinh', label: 'Lịch trình' },
    { id: 'dat-cho', label: overnight ? 'Cabin & giá' : 'Gói vé & giờ' },
    { id: 'bao-gom', label: 'Bao gồm' },
    { id: 'danh-gia', label: 'Đánh giá' },
    { id: 'vi-tri', label: 'Bến tàu' },
    { id: 'luu-y', label: 'Lưu ý' },
    ...(c.faq.length ? [{ id: 'hoi-dap', label: 'Hỏi đáp' }] : []),
  ];

  const itineraryTabs = c.itineraries.length > 1 && <Tabs ariaLabel="Chọn hành trình" variant="pill" items={c.itineraries.map((i) => ({ value: i.code, label: i.label }))} value={code} onChange={setCode} className="mb-5" />;

  return (
    <>
      <Seo title={c.seo?.title ?? `${c.name} – ${typeLabel.toLowerCase()} ${CRUISE_ROUTE_LABEL[c.route]}`} description={c.seo?.description ?? c.shortDescription} image={absolutePhotoUrl(c.images[0]?.src)} canonical={`/du-thuyen/${c.slug}`} jsonLd={[ld, breadcrumbLd([{ name: 'Trang chủ', path: '/' }, { name: 'Du thuyền', path: '/du-thuyen' }, { name: c.name, path: `/du-thuyen/${c.slug}` }])]} />
      <div className="container-page pb-28 lg:pb-16">
        <DetailHeading crumbs={crumbs} eyebrow={`${typeLabel} · ${c.stars} sao · ${CRUISE_ROUTE_LABEL[c.route]}`} title={c.name} rating={{ value: c.ratingAvg, count: c.ratingCount }} address={c.port} fav={{ kind: 'cruise', id: c.id }} />
        <div className="mt-5 sm:mt-7">
          <Gallery images={c.images} name={c.name} />
        </div>

        <ul className="mt-6 grid grid-cols-2 gap-px overflow-hidden rounded-card border border-line bg-line sm:grid-cols-4">
          {[
            { i: CalendarClock, t: c.itineraries.map((x) => x.label).join(' · '), s: 'Hành trình' },
            { i: Anchor, t: c.port.replace('Cảng tàu khách quốc tế ', 'Cảng '), s: 'Bến khởi hành' },
            { i: Ship, t: c.type === 'overnight' ? `${cabins} cabin · ${c.capacity} khách` : `Tối đa ${c.capacity} khách`, s: c.launchedYear ? `Hạ thuỷ ${c.launchedYear}` : 'Sức chứa' },
            { i: Mountain, t: CRUISE_ROUTE_LABEL[c.route], s: 'Tuyến vịnh' },
          ].map(({ i: I, t, s }) => (
            <li key={s} className="flex items-start gap-3 bg-white p-4">
              <I className="mt-0.5 size-5 shrink-0 text-teal" aria-hidden />
              <span className="min-w-0">
                <span className="block text-[14.5px] font-semibold leading-snug text-navy">{t}</span>
                <span className="text-[12.5px] text-muted">{s}</span>
              </span>
            </li>
          ))}
        </ul>

        <div className="mt-4 lg:mt-8 lg:grid lg:grid-cols-12 lg:gap-12">
          <div className="min-w-0 lg:col-span-8">
            <SectionNav items={nav} />

            <Section id="tong-quan" title="Tổng quan">
              <p className="text-[17px] leading-relaxed text-navy">{c.shortDescription}</p>
              {c.highlights.length > 0 && <Checklist items={c.highlights} className="mt-5" />}
              <div className="mt-6">
                <ReadMore text={c.description} />
              </div>
              {c.activities.length > 0 && (
                <div className="mt-6">
                  <h3 className="font-semibold text-navy">Hoạt động trên hành trình</h3>
                  <ul className="mt-3 flex flex-wrap gap-2">
                    {c.activities.map((a) => (
                      <li key={a} className="rounded-full bg-mist px-3.5 py-1.5 text-[13.5px] font-medium text-teal">
                        {CRUISE_ACTIVITY_LABEL[a]}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </Section>

            <Section id="lich-trinh" title="Lịch trình chi tiết">
              {itineraryTabs}
              {it && (
                <>
                  <p className="mb-5 text-[15px] text-muted">{it.summary}</p>
                  <ItineraryTimeline key={it.code} days={it.days} />
                  <p className="mt-4 text-[13px] text-subtle">Thứ tự điểm tham quan có thể thay đổi theo thủy triều, thời tiết và điều phối của Ban quản lý vịnh.</p>
                </>
              )}
            </Section>

            <Section id="dat-cho" title={overnight ? 'Chọn cabin' : 'Chọn gói vé và giờ khởi hành'}>
              {itineraryTabs}
              <CriteriaBar mode="date" dateLabel="Ngày khởi hành" className="mb-5" />
              {overnight ? (
                <CabinList c={c} it={it!} units={units} date={tooSoon ? '' : date} />
              ) : (
                <PackagePicker
                  packages={packages}
                  date={date}
                  adults={crit.adults}
                  childAges={crit.childAges}
                  toRequest={(pkg, slot) => ({ kind: 'cruise', cruiseId: c.id, itineraryCode: 'day', date, packageId: pkg.id, slot, adults: crit.adults, childAges: crit.childAges })}
                />
              )}
              {tooSoon && (
                <div className="mt-4">
                  <Note tone="warn">Du thuyền ngủ đêm cần đặt trước ít nhất 1 ngày. Vui lòng chọn ngày khởi hành từ ngày mai.</Note>
                </div>
              )}
            </Section>

            <Section id="bao-gom" title="Giá bao gồm">
              <div className="grid gap-8 md:grid-cols-2">
                <div>
                  <h3 className="mb-3 font-semibold text-navy">Đã bao gồm</h3>
                  <Checklist items={c.includes} />
                </div>
                <div>
                  <h3 className="mb-3 font-semibold text-navy">Chưa bao gồm</h3>
                  <Checklist items={c.excludes} tone="no" />
                </div>
              </div>
              {c.amenityCodes.length > 0 && (
                <div className="mt-8">
                  <h3 className="mb-4 font-semibold text-navy">Tiện ích trên tàu</h3>
                  <AmenityGrid codes={c.amenityCodes} />
                </div>
              )}
            </Section>

            <Section id="danh-gia" title="Đánh giá của khách">
              <ReviewsBlock serviceId={c.id} />
            </Section>

            <Section id="vi-tri" title="Bến tàu">
              <LocationBlock location={c.location} address={c.address} label={c.port} />
            </Section>

            <Section id="luu-y" title="Thông tin cần biết">
              <InfoRows
                rows={[
                  { label: 'Đón khách', value: c.info.pickup },
                  { label: 'Làm thủ tục', value: c.info.checkIn },
                  { label: 'Trẻ em', value: c.info.children },
                  { label: 'Phụ thu', value: c.info.surcharge },
                  { label: 'Thời tiết', value: c.info.weather },
                  { label: 'Huỷ chuyến', value: `${CANCELLATION_LABEL[c.cancellationPolicy]}: ${cancellationSummary(c.cancellationPolicy, settings).toLowerCase()} ngày khởi hành.` },
                  ...(c.info.notes.length ? [{ label: 'Lưu ý', value: <Checklist items={c.info.notes} /> }] : []),
                ]}
              />
            </Section>

            {c.faq.length > 0 && (
              <Section id="hoi-dap" title="Câu hỏi thường gặp">
                <FaqAccordion items={c.faq} />
              </Section>
            )}
          </div>

          <aside className="hidden lg:col-span-4 lg:block">
            <div className="sticky top-28 rounded-card border border-line bg-white p-6 shadow-soft">
              <p className="text-[13px] text-muted">Giá từ</p>
              <p className="text-[26px] font-bold text-navy tabular-nums">
                {fromPrice ? formatVND(fromPrice) : 'Liên hệ'}
                <span className="ml-1 text-[14px] font-normal text-muted">{priceUnit}</span>
              </p>
              <p className="text-[12.5px] text-subtle">Chưa gồm thuế, phí · giá thay đổi theo ngày</p>
              {c.itineraries.length > 1 && (
                <div className="mt-5 grid grid-cols-2 gap-2" role="radiogroup" aria-label="Hành trình">
                  {c.itineraries.map((i) => (
                    <button key={i.code} type="button" role="radio" aria-checked={code === i.code} onClick={() => setCode(i.code)} className={cn('h-11 rounded-button border text-[14px] font-semibold', code === i.code ? 'border-teal bg-mist text-teal' : 'border-line text-navy hover:border-line-strong')}>
                      {i.label}
                    </button>
                  ))}
                </div>
              )}
              <CriteriaBar mode="date" dateLabel="Ngày khởi hành" stacked className="mt-3" />
              <Button block size="lg" className="mt-4" onClick={goBook}>
                {overnight ? 'Chọn cabin' : 'Chọn gói & giờ'}
              </Button>
              <ul className="mt-5 space-y-2.5 text-[14px]">
                <li className="flex gap-2.5">
                  <ShieldCheck className="size-4.5 shrink-0 text-success" aria-hidden />
                  {cancellationSummary(c.cancellationPolicy, settings)}
                </li>
                <li className="flex gap-2.5">
                  <ShieldCheck className="size-4.5 shrink-0 text-success" aria-hidden />
                  Đổi ngày hoặc hoàn tiền khi có lệnh cấm tàu do thời tiết
                </li>
                {overnight && (
                  <li className="flex gap-2.5">
                    <ShieldCheck className="size-4.5 shrink-0 text-success" aria-hidden />
                    Đặt cọc {Math.round((c.depositRate ?? settings.defaultDepositRate) * 100)}% để giữ cabin
                  </li>
                )}
              </ul>
              <p className="mt-5 border-t border-line pt-4 text-[13.5px] text-muted">
                Đi nhóm đông hoặc cần thuê nguyên tàu?{' '}
                <Link to="/lien-he?chu-de=du-thuyen" className="font-semibold text-teal hover:underline">
                  Gửi yêu cầu tư vấn
                </Link>
              </p>
            </div>
          </aside>
        </div>
      </div>
      <MobileBookingBar price={fromPrice ? `Từ ${formatVND(fromPrice)}` : 'Liên hệ'} sub={`${priceUnit} · chưa gồm thuế, phí`} cta={overnight ? 'Chọn cabin' : 'Đặt vé'} onClick={goBook} />
    </>
  );
}

interface CabinState {
  unit: Unit;
  available: number;
  needed: number;
  total: number;
  planId: string;
}

function CabinList({ c, it, units, date }: { c: Cruise; it: Itinerary; units: Unit[]; date: string }) {
  const settings = useSettings();
  const crit = useCriteria();
  const navigate = useNavigate();
  const [lb, setLb] = useState<{ unit: Unit; i: number } | null>(null);
  const [qtyFor, setQtyFor] = useState<Record<string, number>>({});
  const guests = useMemo(() => ({ adults: crit.adults, childAges: crit.childAges }), [crit.adults, crit.childAges]);
  const end = date ? addDays(date, it.nights) : '';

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
      {!date && <Note>Chọn ngày khởi hành để xem cabin còn trống và tổng giá cho {it.label.toLowerCase()} (đã gồm thuế, phí).</Note>}
      <ul className="mt-5 space-y-4">
        {units.map((u) => {
          const s = states?.find((x) => x.unit.id === u.id);
          const fits = !s || Number.isFinite(s.needed);
          const needed = s && fits ? s.needed : 1;
          const qty = Math.max(needed, qtyFor[u.id] ?? needed);
          const enough = !s || (fits && s.available >= qty);
          const total = s ? Math.round((s.total / needed) * qty) : null;
          const word = c.privateCharter ? 'tàu' : 'cabin';
          return (
            <li key={u.id} className={cn('overflow-hidden rounded-card border border-line bg-white', s && !enough && 'opacity-80')}>
              <div className="grid gap-4 p-4 sm:grid-cols-[200px_1fr_auto] sm:p-5">
                <button type="button" onClick={() => setLb({ unit: u, i: 0 })} className="relative block aspect-[4/3] overflow-hidden rounded-[12px] bg-mist" aria-label={`Xem ảnh ${u.name}`}>
                  <Img src={u.images[0]?.src} alt={u.images[0]?.alt ?? u.name} sizes="200px" className="size-full" />
                </button>
                <div className="min-w-0">
                  <h3 className="text-[17px] font-semibold text-navy">{u.name}</h3>
                  <ul className="mt-2 space-y-1.5 text-[13.5px] text-muted">
                    <li className="flex items-center gap-2">
                      <Maximize2 className="size-4 shrink-0" aria-hidden />
                      {u.areaM2} m² · {u.view}
                      {u.balcony ? ' · ban công riêng' : ''}
                    </li>
                    <li className="flex items-center gap-2">
                      <BedDouble className="size-4 shrink-0" aria-hidden />
                      {u.bedType}
                    </li>
                    <li className="flex items-center gap-2">
                      <Users className="size-4 shrink-0" aria-hidden />
                      Tối đa {u.maxAdults} người lớn{u.maxChildren ? `, ${u.maxChildren} trẻ em` : ''}
                    </li>
                  </ul>
                  <p className="mt-2 text-[14px] text-ink">{u.description}</p>
                  {s && (
                    <p className={cn('mt-2 text-[13.5px] font-medium', !fits || !enough ? 'text-danger' : s.available <= 3 ? 'text-promo' : 'text-success')}>
                      {!fits ? `Hạng ${word} này không nhận trẻ em` : s.available === 0 ? `Hết ${word} ngày ${formatDate(date)}` : s.available < qty ? `Chỉ còn ${s.available} ${word}` : s.available <= 3 ? `Chỉ còn ${s.available} ${word} trống` : `Còn ${word} trống`}
                    </p>
                  )}
                </div>
                <div className="flex items-end justify-between gap-4 sm:min-w-[170px] sm:flex-col sm:items-end sm:text-right">
                  {total !== null ? (
                    <div>
                      <p className="text-[20px] font-bold text-navy tabular-nums">{formatVND(total)}</p>
                      <p className="text-[12.5px] text-muted">
                        {qty} {word} · {it.label} · đã gồm thuế, phí
                      </p>
                    </div>
                  ) : (
                    <div>
                      <p className="text-[18px] font-bold text-navy tabular-nums">{formatVND(u.basePrice)}</p>
                      <p className="text-[12.5px] text-muted">/ {word} / đêm ngày thường</p>
                    </div>
                  )}
                  <div className="flex items-center gap-2">
                    {s && enough && s.available > needed && !c.privateCharter && (
                      <select aria-label={`Số cabin ${u.name}`} value={qty} onChange={(e) => setQtyFor((m) => ({ ...m, [u.id]: Number(e.target.value) }))} className="h-11 rounded-input border border-line bg-white px-2 text-navy">
                        {Array.from({ length: Math.min(s.available, needed + 4) - needed + 1 }, (_, k) => needed + k).map((n) => (
                          <option key={n} value={n}>
                            {n} cabin
                          </option>
                        ))}
                      </select>
                    )}
                    <Button
                      variant={date ? 'primary' : 'outline'}
                      disabled={!!s && !enough}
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
            </li>
          );
        })}
      </ul>
      {lb && <Lightbox images={lb.unit.images} index={lb.i} onIndex={(i) => setLb(i === null ? null : { unit: lb.unit, i })} name={lb.unit.name} />}
    </>
  );
}
