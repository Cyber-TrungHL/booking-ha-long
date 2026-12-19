import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { BedDouble, Clock, Coffee, CreditCard, Maximize2, Mountain, ShieldCheck, Users } from 'lucide-react';
import { db } from '@/database/db';
import { useLive, useSettings } from '@/hooks/useData';
import { Seo, breadcrumbLd, siteUrl } from '@/components/seo/Seo';
import { Img } from '@/components/media/Img';
import { FaqAccordion } from '@/components/ui/primitives';
import { Button } from '@/components/ui/button';
import { PageSkeleton } from '@/components/ui/PageSkeleton';
import { Gallery, Lightbox } from '@/features/detail/Gallery';
import { AmenityGrid, Checklist, DetailHeading, InfoRows, MobileBookingBar, Note, NotFoundDetail, ReadMore, Section, SectionNav, checkoutHref } from '@/features/detail/parts';
import { ReviewsBlock } from '@/features/detail/Reviews';
import { LocationBlock } from '@/features/detail/Location';
import { CriteriaBar, useCriteria } from '@/features/listing/CriteriaBar';
import { loadRateContext, unitsNeeded } from '@/features/listing/useStayQuotes';
import { minUnitAvailable } from '@/services/inventoryService';
import { cancellationSummary, quoteUnit, unitFromPrice } from '@/services/pricing';
import { CANCELLATION_LABEL, PROPERTY_TYPE_LABEL } from '@/constants/labels';
import { absolutePhotoUrl } from '@/data/photos';
import type { Property, RatePlan, Unit } from '@/types/models';
import { diffDays, formatDate } from '@/utils/date';
import { cn, formatVND } from '@/utils/format';

interface PlanQuote {
  plan: RatePlan;
  total: number;
  perNight: number;
}
interface UnitState {
  unit: Unit;
  available: number;
  needed: number;
  plans: PlanQuote[];
}

export default function StayDetailPage({ vertical }: { vertical: 'hotel' | 'villa' }) {
  const { slug = '' } = useParams();
  const data = useLive(async () => {
    const p = await db.properties.where('slug').equals(slug).first();
    if (!p || p.vertical !== vertical || p.status !== 'active' || p.moderation !== 'approved') return null;
    const [units, area] = await Promise.all([db.units.where('parentId').equals(p.id).filter((u) => u.status === 'active').sortBy('sortOrder'), db.areas.get(p.areaId)]);
    return { p, units, area };
  }, [slug, vertical]);
  if (data === undefined) return <PageSkeleton />;
  const listPath = vertical === 'villa' ? '/villa' : '/khach-san';
  if (data === null) return <NotFoundDetail what={vertical === 'villa' ? 'Villa' : 'Khách sạn'} back={{ to: listPath, label: vertical === 'villa' ? 'Xem villa khác' : 'Xem khách sạn khác' }} />;
  return <StayDetail p={data.p} units={data.units} areaName={data.area?.name ?? ''} areaSlug={data.area?.slug} listPath={listPath} />;
}

function StayDetail({ p, units, areaName, areaSlug, listPath }: { p: Property; units: Unit[]; areaName: string; areaSlug?: string; listPath: string }) {
  const settings = useSettings();
  const crit = useCriteria();
  const villa = p.vertical === 'villa';
  const unitWord = villa ? 'căn' : 'phòng';
  const nights = crit.checkIn && crit.checkOut ? diffDays(crit.checkIn, crit.checkOut) : 0;
  const guests = useMemo(() => ({ adults: crit.adults, childAges: crit.childAges }), [crit.adults, crit.childAges]);

  const states = useLive(async (): Promise<UnitState[] | null> => {
    if (!nights) return null;
    const ctx = await loadRateContext(units, crit.checkIn, crit.checkOut, settings);
    return Promise.all(
      units.map(async (u) => {
        const needed = unitsNeeded(u, guests, villa ? 1 : crit.rooms);
        const available = await minUnitAvailable(u.id, crit.checkIn, crit.checkOut);
        const qty = Number.isFinite(needed) ? needed : 1;
        const plans = u.ratePlans.map((plan) => {
          const total = quoteUnit({ unit: u, plan, checkIn: crit.checkIn, checkOut: crit.checkOut, quantity: qty, guests, ctx, settings, unitWord }).total;
          return { plan, total, perNight: Math.round(total / nights / qty) };
        });
        return { unit: u, available, needed, plans };
      }),
    );
  }, [units, crit.checkIn, crit.checkOut, guests, crit.rooms, nights, settings]);

  const fromNight = units.length ? Math.min(...units.map(unitFromPrice)) : null;
  const cheapest = states?.flatMap((s) => (s.available >= s.needed ? s.plans.map((q) => q.total) : [])).sort((a, b) => a - b)[0];
  const soldOut = !!states && cheapest === undefined;
  const policy = cancellationSummary(p.cancellationPolicy, settings);
  const goRooms = () => document.getElementById('phong')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  const crumbs = [{ label: 'Trang chủ', to: '/' }, { label: villa ? 'Villa' : 'Khách sạn', to: listPath }, ...(areaSlug ? [{ label: areaName, to: `${listPath}?khu-vuc=${areaSlug}` }] : []), { label: p.name }];

  const ld = {
    '@context': 'https://schema.org',
    '@type': villa ? 'LodgingBusiness' : p.type === 'resort' ? 'Resort' : 'Hotel',
    name: p.name,
    description: p.shortDescription,
    image: p.images.slice(0, 4).map((i) => absolutePhotoUrl(i.src)),
    url: siteUrl(`${listPath}/${p.slug}`),
    address: { '@type': 'PostalAddress', streetAddress: p.address, addressLocality: 'Hạ Long', addressRegion: 'Quảng Ninh', addressCountry: 'VN' },
    geo: { '@type': 'GeoCoordinates', latitude: p.location.lat, longitude: p.location.lng },
    ...(p.stars ? { starRating: { '@type': 'Rating', ratingValue: p.stars } } : {}),
    ...(p.ratingCount ? { aggregateRating: { '@type': 'AggregateRating', ratingValue: p.ratingAvg.toFixed(1), reviewCount: p.ratingCount, bestRating: 5 } } : {}),
    ...(fromNight ? { priceRange: `Từ ${formatVND(fromNight)}` } : {}),
    checkinTime: p.checkInTime,
    checkoutTime: p.checkOutTime,
  };

  const nav = [
    { id: 'tong-quan', label: 'Tổng quan' },
    { id: 'phong', label: villa ? 'Căn villa' : 'Phòng & giá' },
    { id: 'tien-ich', label: 'Tiện ích' },
    { id: 'danh-gia', label: 'Đánh giá' },
    { id: 'vi-tri', label: 'Vị trí' },
    { id: 'chinh-sach', label: 'Chính sách' },
    ...(p.faq.length ? [{ id: 'hoi-dap', label: 'Hỏi đáp' }] : []),
  ];

  return (
    <>
      <Seo title={p.seo?.title ?? `${p.name} – ${areaName}`} description={p.seo?.description ?? p.shortDescription} image={absolutePhotoUrl(p.images[0]?.src)} canonical={`${listPath}/${p.slug}`} jsonLd={[ld, breadcrumbLd(crumbs.filter((c) => c.to).map((c) => ({ name: c.label, path: c.to! })).concat({ name: p.name, path: `${listPath}/${p.slug}` }))]} />
      <div className="container-page pb-28 lg:pb-16">
        <DetailHeading
          crumbs={crumbs}
          eyebrow={`${PROPERTY_TYPE_LABEL[p.type]}${p.stars ? ` · ${p.stars} sao` : ''} · ${areaName}`}
          title={p.name}
          rating={{ value: p.ratingAvg, count: p.ratingCount }}
          address={p.address}
          fav={{ kind: 'stay', id: p.id }}
        />
        <div className="mt-5 sm:mt-7">
          <Gallery images={p.images} name={p.name} />
        </div>

        <div className="mt-4 lg:mt-8 lg:grid lg:grid-cols-12 lg:gap-12">
          <div className="min-w-0 lg:col-span-8">
            <SectionNav items={nav} />

            <Section id="tong-quan" title="Tổng quan">
              {villa && (
                <ul className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {[
                    { i: BedDouble, t: `${p.bedrooms} phòng ngủ`, s: `${p.beds} giường` },
                    { i: Users, t: `${p.stdGuests}–${p.maxGuests} khách`, s: 'Tiêu chuẩn – tối đa' },
                    { i: Maximize2, t: `${p.areaM2} m²`, s: `${p.bathrooms} phòng tắm` },
                    { i: Clock, t: `${p.checkInTime} / ${p.checkOutTime}`, s: 'Nhận / trả phòng' },
                  ].map(({ i: I, t, s }) => (
                    <li key={s} className="rounded-card border border-line p-4">
                      <I className="size-5 text-teal" aria-hidden />
                      <p className="mt-2 font-semibold text-navy">{t}</p>
                      <p className="text-[13px] text-muted">{s}</p>
                    </li>
                  ))}
                </ul>
              )}
              <p className="text-[17px] leading-relaxed text-navy">{p.shortDescription}</p>
              {p.highlights.length > 0 && <Checklist items={p.highlights} className="mt-5 sm:columns-2 sm:gap-8 [&>li]:break-inside-avoid [&>li]:mb-2.5" />}
              <div className="mt-6">
                <ReadMore text={p.description} />
              </div>
              {villa && p.layout?.length ? (
                <div className="mt-6">
                  <h3 className="font-semibold text-navy">Bố trí không gian</h3>
                  <Checklist items={p.layout} className="mt-3" />
                </div>
              ) : null}
            </Section>

            <Section id="phong" title={villa ? 'Chọn căn và gói giá' : 'Chọn phòng và gói giá'}>
              <CriteriaBar mode="range" roomsLabel={villa ? undefined : 'Phòng'} className="mb-6" />
              {!nights && <Note>Chọn ngày nhận – trả phòng để xem phòng trống và tổng giá chính xác (đã gồm thuế, phí). Giá bên dưới là giá tham khảo mỗi đêm.</Note>}
              {soldOut && (
                <Note tone="warn">
                  Hết {unitWord} phù hợp cho {nights} đêm từ {formatDate(crit.checkIn)}. Hãy thử ngày khác hoặc giảm số khách.
                </Note>
              )}
              <ul className="mt-5 space-y-5">
                {units.map((u) => (
                  <li key={u.id}>
                    <UnitCard p={p} unit={u} state={states?.find((s) => s.unit.id === u.id)} nights={nights} unitWord={unitWord} crit={crit} />
                  </li>
                ))}
              </ul>
            </Section>

            <Section id="tien-ich" title="Tiện ích">
              <AmenityGrid codes={p.amenityCodes} limit={12} />
            </Section>

            <Section id="danh-gia" title="Đánh giá của khách">
              <ReviewsBlock serviceId={p.id} />
            </Section>

            <Section id="vi-tri" title="Vị trí">
              <LocationBlock location={p.location} address={p.address} label={p.name} nearby={p.nearby} />
            </Section>

            <Section id="chinh-sach" title="Chính sách">
              <InfoRows
                rows={[
                  { label: 'Nhận / trả phòng', value: `Nhận phòng từ ${p.checkInTime} · Trả phòng trước ${p.checkOutTime}` },
                  { label: 'Huỷ phòng', value: `${CANCELLATION_LABEL[p.cancellationPolicy]}: ${policy.toLowerCase()} ngày nhận phòng. Một số gói giá có chính sách riêng, ghi rõ ở từng gói.` },
                  { label: 'Trẻ em', value: p.policies.children },
                  { label: 'Giường phụ', value: p.policies.extraBed },
                  ...(p.policies.deposit ? [{ label: 'Đặt cọc', value: p.policies.deposit }] : []),
                  { label: 'Thú cưng', value: p.policies.pets },
                  { label: 'Hút thuốc', value: p.policies.smoking },
                  ...(p.policies.quietHours ? [{ label: 'Giờ yên tĩnh', value: p.policies.quietHours }] : []),
                  ...(p.policies.rules.length ? [{ label: 'Nội quy', value: <Checklist items={p.policies.rules} /> }] : []),
                ]}
              />
            </Section>

            {p.faq.length > 0 && (
              <Section id="hoi-dap" title="Câu hỏi thường gặp">
                <FaqAccordion items={p.faq} />
              </Section>
            )}
          </div>

          <aside className="hidden lg:col-span-4 lg:block">
            <div className="sticky top-28 rounded-card border border-line bg-white p-6 shadow-soft">
              {nights && cheapest !== undefined ? (
                <>
                  <p className="text-[13px] text-muted">
                    Tổng {nights} đêm, từ
                  </p>
                  <p className="text-[26px] font-bold text-navy tabular-nums">{formatVND(cheapest)}</p>
                  <p className="text-[12.5px] text-subtle">Đã gồm thuế, phí · {crit.adults + crit.childAges.length} khách</p>
                </>
              ) : (
                <>
                  <p className="text-[13px] text-muted">Giá từ</p>
                  <p className="text-[26px] font-bold text-navy tabular-nums">
                    {fromNight ? formatVND(fromNight) : 'Liên hệ'}
                    <span className="ml-1 text-[14px] font-normal text-muted">/ {unitWord} / đêm</span>
                  </p>
                  <p className="text-[12.5px] text-subtle">Chưa gồm thuế, phí</p>
                </>
              )}
              <CriteriaBar mode="range" roomsLabel={villa ? undefined : 'Phòng'} stacked className="mt-5" />
              <Button block size="lg" className="mt-4" onClick={goRooms} disabled={soldOut}>
                {soldOut ? `Hết ${unitWord} ngày này` : villa ? 'Xem căn & đặt' : 'Chọn phòng'}
              </Button>
              <ul className="mt-5 space-y-2.5 text-[14px]">
                <li className="flex gap-2.5">
                  <ShieldCheck className="size-4.5 shrink-0 text-success" aria-hidden />
                  {policy}
                </li>
                {units.some((u) => u.ratePlans.some((r) => r.payment === 'pay_later')) && (
                  <li className="flex gap-2.5">
                    <CreditCard className="size-4.5 shrink-0 text-success" aria-hidden />
                    Có gói thanh toán tại nơi ở
                  </li>
                )}
                {villa && (
                  <li className="flex gap-2.5">
                    <CreditCard className="size-4.5 shrink-0 text-success" aria-hidden />
                    Đặt cọc {Math.round((p.depositRate ?? settings.defaultDepositRate) * 100)}%, phần còn lại trả trước ngày nhận
                  </li>
                )}
              </ul>
              <p className="mt-5 border-t border-line pt-4 text-[13.5px] text-muted">
                Cần tư vấn?{' '}
                <Link to="/lien-he" className="font-semibold text-teal hover:underline">
                  Gửi yêu cầu
                </Link>{' '}
                hoặc gọi hotline, chúng tôi phản hồi trong giờ làm việc.
              </p>
            </div>
          </aside>
        </div>
      </div>
      <MobileBookingBar
        price={nights && cheapest !== undefined ? formatVND(cheapest) : fromNight ? `Từ ${formatVND(fromNight)}` : 'Liên hệ'}
        sub={nights && cheapest !== undefined ? `${nights} đêm · đã gồm thuế, phí` : `/ ${unitWord} / đêm · chưa gồm thuế, phí`}
        cta={villa ? 'Xem căn' : 'Chọn phòng'}
        onClick={goRooms}
      />
    </>
  );
}

function UnitCard({ p, unit, state, nights, unitWord, crit }: { p: Property; unit: Unit; state?: UnitState; nights: number; unitWord: string; crit: ReturnType<typeof useCriteria> }) {
  const navigate = useNavigate();
  const settings = useSettings();
  const [lb, setLb] = useState<number | null>(null);
  const [qty, setQty] = useState<number | null>(null);
  const needed = state && Number.isFinite(state.needed) ? state.needed : 1;
  const fits = !state || Number.isFinite(state.needed);
  const enough = !state || (fits && state.available >= needed);
  const quantity = Math.max(needed, qty ?? needed);
  const maxQty = state ? Math.min(state.available, needed + 4) : needed;
  const book = (plan: RatePlan, seenTotal: number) =>
    navigate(
      checkoutHref({
        request: { kind: 'stay', propertyId: p.id, unitId: unit.id, ratePlanId: plan.id, checkIn: crit.checkIn, checkOut: crit.checkOut, quantity, adults: crit.adults, childAges: crit.childAges },
        addons: [],
        seenTotal: quantity === needed ? seenTotal : undefined,
      }),
    );
  return (
    <article className={cn('overflow-hidden rounded-card border border-line bg-white', !enough && 'opacity-80')}>
      <div className="grid md:grid-cols-[260px_1fr]">
        <div className="border-b border-line p-4 md:border-b-0 md:border-r">
          <button type="button" onClick={() => setLb(0)} className="relative block aspect-[4/3] w-full overflow-hidden rounded-[12px] bg-mist" aria-label={`Xem ${unit.images.length} ảnh ${unit.name}`}>
            <Img src={unit.images[0]?.src} alt={unit.images[0]?.alt ?? unit.name} sizes="260px" className="size-full" />
            {unit.images.length > 1 && <span className="absolute bottom-2 right-2 rounded-md bg-navy/75 px-2 py-0.5 text-[12px] text-white">{unit.images.length} ảnh</span>}
          </button>
          <h3 className="mt-3 text-[17px] font-semibold text-navy">{unit.name}</h3>
          <ul className="mt-2 space-y-1.5 text-[13.5px] text-muted">
            <li className="flex items-center gap-2">
              <Maximize2 className="size-4 shrink-0" aria-hidden />
              {unit.areaM2} m² · {unit.bedType}
            </li>
            <li className="flex items-center gap-2">
              <Mountain className="size-4 shrink-0" aria-hidden />
              {unit.view}
              {unit.balcony ? ' · có ban công' : ''}
            </li>
            <li className="flex items-center gap-2">
              <Users className="size-4 shrink-0" aria-hidden />
              Tối đa {unit.maxAdults} người lớn{unit.maxChildren ? `, ${unit.maxChildren} trẻ em` : ''}
            </li>
          </ul>
          <p className="mt-2 line-clamp-3 text-[13.5px] text-ink">{unit.description}</p>
          {(unit.extraAdultFee > 0 || unit.extraChildFee > 0) && (
            <p className="mt-2 text-[12.5px] text-subtle">
              Phụ thu/đêm: {unit.extraAdultFee > 0 && `người lớn thêm ${formatVND(unit.extraAdultFee)}`}
              {unit.extraAdultFee > 0 && unit.extraChildFee > 0 && ' · '}
              {unit.extraChildFee > 0 && `trẻ 5–11 tuổi ${formatVND(unit.extraChildFee)}`}
            </p>
          )}
        </div>
        <div className="min-w-0">
          {state && (
            <div className={cn('flex flex-wrap items-center justify-between gap-3 border-b border-line px-4 py-3 text-[13.5px]', enough ? 'bg-ivory' : 'bg-danger-50')}>
              {!fits ? (
                <span className="font-medium text-danger">Loại {unitWord} này không nhận trẻ em</span>
              ) : enough ? (
                <span className={cn('font-medium', state.available <= 3 ? 'text-promo' : 'text-success')}>
                  {state.available <= 3 ? `Chỉ còn ${state.available} ${unitWord} trống` : `Còn ${unitWord} trống`} · cần {needed} {unitWord} cho {crit.adults + crit.childAges.length} khách
                </span>
              ) : (
                <span className="font-medium text-danger">{state.available ? `Chỉ còn ${state.available} ${unitWord}, không đủ cho ${crit.adults + crit.childAges.length} khách` : `Hết ${unitWord} trong ngày đã chọn`}</span>
              )}
              {enough && maxQty > needed && (
                <label className="flex items-center gap-2 text-muted">
                  Số {unitWord}
                  <select value={quantity} onChange={(e) => setQty(Number(e.target.value))} className="h-9 rounded-input border border-line bg-white px-2 text-navy">
                    {Array.from({ length: maxQty - needed + 1 }, (_, i) => needed + i).map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>
                </label>
              )}
            </div>
          )}
          <ul className="divide-y divide-line">
            {unit.ratePlans.map((plan) => {
              const q = state?.plans.find((x) => x.plan.id === plan.id);
              const total = q ? Math.round((q.total / needed) * quantity) : null;
              const pol = plan.cancellationPolicy ?? p.cancellationPolicy;
              return (
                <li key={plan.id} className="grid gap-4 p-4 sm:grid-cols-[1fr_auto] sm:items-center">
                  <div className="min-w-0">
                    <p className="font-semibold text-navy">{plan.name}</p>
                    <ul className="mt-1.5 space-y-1 text-[13.5px]">
                      <li className={cn('flex items-center gap-2', plan.breakfast ? 'text-success' : 'text-muted')}>
                        <Coffee className="size-4 shrink-0" aria-hidden />
                        {plan.breakfast ? 'Gồm bữa sáng' : 'Không gồm bữa sáng'}
                      </li>
                      <li className={cn('flex items-center gap-2', pol === 'non_refundable' ? 'text-muted' : 'text-success')}>
                        <ShieldCheck className="size-4 shrink-0" aria-hidden />
                        {cancellationSummary(pol, settings)}
                      </li>
                      <li className="flex items-center gap-2 text-muted">
                        <CreditCard className="size-4 shrink-0" aria-hidden />
                        {plan.payment === 'pay_later' ? 'Thanh toán tại nơi ở' : p.vertical === 'villa' ? 'Đặt cọc trước, trả phần còn lại sau' : 'Thanh toán trước khi xác nhận'}
                      </li>
                    </ul>
                  </div>
                  <div className="flex items-end justify-between gap-4 sm:flex-col sm:items-end sm:text-right">
                    {total !== null ? (
                      <div>
                        <p className="text-[20px] font-bold text-navy tabular-nums">{formatVND(total)}</p>
                        <p className="text-[12.5px] text-muted">
                          {quantity} {unitWord} · {nights} đêm · đã gồm thuế, phí
                        </p>
                      </div>
                    ) : (
                      <div>
                        <p className="text-[18px] font-bold text-navy tabular-nums">{formatVND(Math.max(0, unit.basePrice + plan.priceDelta))}</p>
                        <p className="text-[12.5px] text-muted">/ {unitWord} / đêm ngày thường</p>
                      </div>
                    )}
                    {nights ? (
                      <Button onClick={() => q && book(plan, q.total)} disabled={!enough || !q} className="min-w-[120px]">
                        Đặt ngay
                      </Button>
                    ) : (
                      <Button variant="outline" onClick={() => document.getElementById('phong')?.scrollIntoView({ behavior: 'smooth' })} className="min-w-[120px]">
                        Chọn ngày
                      </Button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
      {state && state.plans.length > 0 && nights > 0 && (
        <p className="border-t border-line px-4 py-2.5 text-[12.5px] text-subtle">
          {formatDate(crit.checkIn)} → {formatDate(crit.checkOut)} · giá cuối tuần, lễ và cao điểm đã được tính theo từng đêm
        </p>
      )}
      <Lightbox images={unit.images} index={lb} onIndex={setLb} name={unit.name} />
    </article>
  );
}

