import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { BedDouble, Clock, Coffee, CreditCard, MapPin, Maximize2, Mountain, ShieldCheck, Users } from 'lucide-react';
import { db } from '@/database/db';
import { useLive, useSettings } from '@/hooks/useData';
import { Seo, breadcrumbLd, siteUrl } from '@/components/seo/Seo';
import { Img } from '@/components/media/Img';
import { FaqAccordion } from '@/components/ui/primitives';
import { Button } from '@/components/ui/button';
import { PageSkeleton } from '@/components/ui/PageSkeleton';
import { DetailHero } from '@/features/detail/DetailHero';
import { Lightbox, isIllustrative } from '@/features/detail/Gallery';
import { AmenityGrid, Checklist, MobileBookingBar, Note, NotFoundDetail, ReadMore, Section, SectionNav, checkoutHref } from '@/features/detail/parts';
import { FactRow, Highlights, Terms } from '@/features/detail/TripParts';
import { distance } from '@/features/detail/distance';
import { StayPhotos } from '@/features/detail/StayPhotos';
import { ReviewsBlock } from '@/features/detail/Reviews';
import { LocationBlock } from '@/features/detail/Location';
import { CriteriaBar, useCriteria } from '@/features/listing/CriteriaBar';
import { loadRateContext, unitsNeeded } from '@/features/listing/useStayQuotes';
import { useTilt } from '@/features/scene/useTilt';
import { minUnitAvailable } from '@/services/inventoryService';
import { cancellationSummary, quoteUnit, unitFromPrice } from '@/services/pricing';
import { CANCELLATION_LABEL, PROPERTY_TYPE_LABEL } from '@/constants/labels';
import { absolutePhotoUrl } from '@/data/photos';
import type { Property, RatePlan, Unit } from '@/types/models';
import { diffDays, formatDate } from '@/utils/date';
import { cn, formatVND } from '@/utils/format';
import '@/styles/stay.css';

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

  const sizes = units.map((u) => u.areaM2);
  const near = [...p.nearby].sort((a, b) => a.distanceKm - b.distanceKm)[0];
  const times = { icon: Clock, value: `${p.checkInTime} / ${p.checkOutTime}`, label: 'Nhận / trả phòng' };
  const facts = villa
    ? [
        { icon: BedDouble, value: `${p.bedrooms} phòng ngủ, ${p.beds} giường`, label: 'Chỗ ngủ' },
        { icon: Users, value: `${p.stdGuests}–${p.maxGuests} khách`, label: 'Tiêu chuẩn – tối đa' },
        { icon: Maximize2, value: `${p.areaM2} m², ${p.bathrooms} phòng tắm`, label: 'Diện tích' },
        times,
      ]
    : [
        ...(units.length
          ? [
              { icon: BedDouble, value: `${units.length} hạng, ${[...new Set([Math.min(...sizes), Math.max(...sizes)])].join('–')} m²`, label: 'Phòng' },
              { icon: Users, value: `Tối đa ${Math.max(...units.map((u) => u.maxAdults))} người lớn`, label: 'Mỗi phòng' },
            ]
          : []),
        ...(near ? [{ icon: MapPin, value: `${near.name}, ${distance(near.distanceKm)}`, label: 'Gần nhất' }] : []),
        times,
      ];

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
      <DetailHero crumbs={crumbs} meta={[PROPERTY_TYPE_LABEL[p.type], ...(p.stars ? [`${p.stars} sao`] : []), areaName].filter(Boolean).join(', ')} title={p.name} rating={{ value: p.ratingAvg, count: p.ratingCount }} address={p.address} fav={{ kind: 'stay', id: p.id }} images={p.images} />
      <div className="container-wide pb-28 lg:pb-16">
        <div className="lg:grid lg:grid-cols-12 lg:gap-12">
          <div className="min-w-0 lg:col-span-8">
            <FactRow items={facts} />
            <SectionNav items={nav} />

            <Section id="tong-quan" title="Tổng quan">
              <p className="max-w-[34em] font-serif text-[21px] leading-[1.5] text-navy lg:text-[24px]">{p.shortDescription}</p>
              <div className="mt-6 max-w-[46em]">
                <ReadMore text={p.description} />
              </div>
              <Highlights items={p.highlights} />
              {villa && p.layout?.length ? (
                <div className="mt-8">
                  <h3 className="mb-4 text-[18px] font-bold">Bố trí không gian</h3>
                  <ul className="space-y-3 text-[16px] leading-relaxed">
                    {p.layout.map((t) => (
                      <li key={t}>{t}</li>
                    ))}
                  </ul>
                </div>
              ) : null}
              <StayPhotos images={p.images} name={p.name} />
            </Section>

            <Section id="phong" title={villa ? 'Chọn căn và gói giá' : 'Chọn phòng và gói giá'}>
              <CriteriaBar mode="range" dock roomsLabel={villa ? undefined : 'Phòng'} className="mb-6 max-w-[760px]" />
              {!nights && <Note>Chọn ngày nhận – trả phòng để xem phòng trống và tổng giá chính xác (đã gồm thuế, phí). Giá bên dưới là giá tham khảo mỗi đêm.</Note>}
              {soldOut && (
                <Note tone="warn">
                  Hết {unitWord} phù hợp cho {nights} đêm từ {formatDate(crit.checkIn)}. Hãy thử ngày khác hoặc giảm số khách.
                </Note>
              )}
              <ul className="mt-9 space-y-14 lg:space-y-[72px]">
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
              <LocationBlock location={p.location} address={p.address} label={p.name} nearby={p.nearby} bay />
            </Section>

            <Section id="chinh-sach" title="Chính sách">
              <Terms
                rows={[
                  { label: 'Nhận / trả phòng', value: `Nhận phòng từ ${p.checkInTime}, trả phòng trước ${p.checkOutTime}` },
                  { label: 'Huỷ phòng', value: `${CANCELLATION_LABEL[p.cancellationPolicy]}: ${policy.toLowerCase()}${p.cancellationPolicy === 'non_refundable' ? '' : ', tính đến ngày nhận phòng'}. Một số gói giá có chính sách riêng, ghi rõ ở từng gói.` },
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

          <aside className="detail-aside hidden lg:col-span-4 lg:block">
            <div className="detail-book">
              {nights && cheapest !== undefined ? (
                <>
                  <p className="text-[14px] text-muted">Tổng {nights} đêm, từ</p>
                  <p className="text-[28px] font-bold leading-tight text-navy tabular-nums">{formatVND(cheapest)}</p>
                  <p className="mt-0.5 text-[14px] text-muted">Đã gồm thuế, phí cho {crit.adults + crit.childAges.length} khách</p>
                </>
              ) : (
                <>
                  <p className="text-[14px] text-muted">Giá từ</p>
                  <p className="text-[28px] font-bold leading-tight text-navy tabular-nums">
                    {fromNight ? formatVND(fromNight) : 'Liên hệ'}
                    <span className="ml-1.5 text-[15px] font-normal text-muted">/ {unitWord} / đêm</span>
                  </p>
                  <p className="mt-0.5 text-[14px] text-muted">Chưa gồm thuế, phí</p>
                </>
              )}
              <CriteriaBar mode="range" roomsLabel={villa ? undefined : 'Phòng'} stacked className="mt-5" />
              <Button variant="cta" block size="lg" className="mt-4" onClick={goRooms} disabled={soldOut}>
                {soldOut ? `Hết ${unitWord} ngày này` : villa ? 'Xem căn & đặt' : 'Chọn phòng'}
              </Button>
              <ul className="mt-5 space-y-2.5 text-[15px]">
                <li className="flex gap-2.5">
                  <ShieldCheck className="mt-0.5 size-4.5 shrink-0 text-success" aria-hidden />
                  {policy}
                </li>
                {units.some((u) => u.ratePlans.some((r) => r.payment === 'pay_later')) && (
                  <li className="flex gap-2.5">
                    <CreditCard className="mt-0.5 size-4.5 shrink-0 text-success" aria-hidden />
                    Có gói thanh toán tại nơi ở
                  </li>
                )}
                {villa && (
                  <li className="flex gap-2.5">
                    <CreditCard className="mt-0.5 size-4.5 shrink-0 text-success" aria-hidden />
                    Đặt cọc {Math.round((p.depositRate ?? settings.defaultDepositRate) * 100)}%, phần còn lại trả trước ngày nhận
                  </li>
                )}
              </ul>
              <p className="mt-5 border-t border-line pt-4 text-[14px] text-muted">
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
        sub={nights && cheapest !== undefined ? `${nights} đêm, đã gồm thuế, phí` : `/ ${unitWord} / đêm, chưa gồm thuế, phí`}
        cta={villa ? 'Xem căn' : 'Chọn phòng'}
        onClick={goRooms}
      />
    </>
  );
}

function UnitCard({ p, unit, state, nights, unitWord, crit }: { p: Property; unit: Unit; state?: UnitState; nights: number; unitWord: string; crit: ReturnType<typeof useCriteria> }) {
  const navigate = useNavigate();
  const settings = useSettings();
  const tilt = useTilt();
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
  const guestsN = crit.adults + crit.childAges.length;
  const view = unit.images[1];
  const fee = [unit.extraAdultFee > 0 && `người lớn thêm ${formatVND(unit.extraAdultFee)}`, unit.extraChildFee > 0 && `trẻ 5–\u206011 tuổi ${formatVND(unit.extraChildFee)}`].filter(Boolean).join(', ');

  return (
    <article className="stay-unit" data-out={!enough}>
      <div className="grid gap-x-9 gap-y-7 md:grid-cols-[1.12fr_1fr] md:items-center">
        <button type="button" onClick={() => setLb(0)} className={cn('stay-photo card3d', view && 'max-md:mb-2')} aria-label={`Xem ${unit.images.length} ảnh ${unit.name}`} {...tilt}>
          <span className="home-tilt block">
            <Img src={unit.images[0]?.src} alt={unit.images[0]?.alt ?? unit.name} sizes="(min-width: 1440px) 470px, (min-width: 768px) 52vw, 100vw" className="home-tilt-img" />
            {unit.images[0] && isIllustrative(unit.images[0].src) && <span className="stay-photo-tag">Ảnh minh hoạ</span>}
          </span>
          {view && (
            <span className="stay-photo-view">
              <Img src={view.src} alt="" sizes="180px" className="size-full" />
            </span>
          )}
        </button>
        <div className="min-w-0">
          <h3 className="font-serif text-[24px] font-medium leading-[1.2] text-navy lg:text-[28px]">{unit.name}</h3>
          <p className="mt-2.5 text-[16px] leading-relaxed text-ink">{unit.description}</p>
          <ul className="mt-4 space-y-2.5 text-[15px] text-navy">
            {[
              { i: Maximize2, t: `${unit.areaM2} m²` },
              { i: BedDouble, t: unit.bedType },
              { i: Mountain, t: `${unit.view}${unit.balcony ? ', có ban công' : ''}` },
              { i: Users, t: `Tối đa ${unit.maxAdults} người lớn${unit.maxChildren ? `, ${unit.maxChildren} trẻ em` : ''}` },
            ].map(({ i: I, t }, k) => (
              <li key={k} className="flex items-start gap-3">
                <I className="mt-0.5 size-5 shrink-0 text-teal" strokeWidth={1.7} aria-hidden />
                {t}
              </li>
            ))}
          </ul>
          {fee && <p className="mt-4 text-[14px] text-muted">Phụ thu mỗi đêm: {fee}</p>}
        </div>
      </div>

      {state && (
        <div className="mt-7 flex min-h-11 flex-wrap items-center justify-between gap-x-6 gap-y-3 text-[16px]">
          {!fits ? (
            <p className="font-bold text-danger">Loại {unitWord} này không nhận trẻ em</p>
          ) : enough ? (
            <p className="text-ink">
              <span className={cn('font-bold', state.available <= 3 ? 'text-warning' : 'text-success')}>{state.available <= 3 ? `Chỉ còn ${state.available} ${unitWord} trống` : `Còn ${unitWord} trống`}</span>, cần {needed} {unitWord} cho {guestsN} khách
            </p>
          ) : (
            <p className="font-bold text-danger">{state.available ? `Chỉ còn ${state.available} ${unitWord}, không đủ cho ${guestsN} khách` : `Hết ${unitWord} trong ngày đã chọn`}</p>
          )}
          {enough && maxQty > needed && (
            <label className="flex items-center gap-3 text-[15px] text-ink">
              Số {unitWord}
              <select value={quantity} onChange={(e) => setQty(Number(e.target.value))} className="h-11 rounded-input border border-line-strong bg-white px-3 text-[16px] text-navy">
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

      <ul className={cn('divide-y divide-line border-y border-line', state ? 'mt-3' : 'mt-7')}>
        {unit.ratePlans.map((plan) => {
          const q = state?.plans.find((x) => x.plan.id === plan.id);
          const total = q ? Math.round((q.total / needed) * quantity) : null;
          const pol = plan.cancellationPolicy ?? p.cancellationPolicy;
          return (
            <li key={plan.id} className="grid gap-x-8 gap-y-4 py-5 sm:grid-cols-[1fr_auto] sm:items-center">
              <div className="min-w-0">
                <p className="text-[17px] font-bold text-navy">{plan.name}</p>
                <ul className="mt-1.5 flex flex-wrap gap-x-5 gap-y-1.5 text-[15px]">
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
              <div className="flex items-center justify-between gap-6 sm:justify-end">
                <div className="sm:text-right">
                  <p className="text-[21px] font-bold leading-tight text-navy tabular-nums lg:text-[23px]">{formatVND(total ?? Math.max(0, unit.basePrice + plan.priceDelta))}</p>
                  <p className="mt-0.5 text-[14px] text-muted">{total !== null ? `${quantity} ${unitWord}, ${nights} đêm` : `/ ${unitWord} / đêm ngày thường`}</p>
                </div>
                {nights ? (
                  <Button variant="cta" onClick={() => q && book(plan, q.total)} disabled={!enough || !q} className="h-12 min-w-[118px] text-[15px]">
                    Đặt ngay
                  </Button>
                ) : (
                  <Button variant="outline" onClick={() => document.getElementById('phong')?.scrollIntoView({ behavior: 'smooth' })} className="h-12 min-w-[118px] text-[15px]">
                    Chọn ngày
                  </Button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      {state && state.plans.length > 0 && nights > 0 && (
        <p className="mt-3 text-[14px] text-muted">
          {formatDate(crit.checkIn)} – {formatDate(crit.checkOut)}. Giá đã gồm thuế, phí; giá cuối tuần, lễ và cao điểm được tính theo từng đêm.
        </p>
      )}
      <Lightbox images={unit.images} index={lb} onIndex={setLb} name={unit.name} />
    </article>
  );
}
