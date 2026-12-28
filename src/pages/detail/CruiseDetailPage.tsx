import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Anchor, CalendarClock, Mountain, Ship, ShieldCheck } from 'lucide-react';
import { db } from '@/database/db';
import { useLive, useSettings } from '@/hooks/useData';
import { Seo, breadcrumbLd, siteUrl } from '@/components/seo/Seo';
import { FaqAccordion } from '@/components/ui/primitives';
import { Button } from '@/components/ui/button';
import { PageSkeleton } from '@/components/ui/PageSkeleton';
import { DetailHero } from '@/features/detail/DetailHero';
import { AmenityGrid, MobileBookingBar, Note, NotFoundDetail, ReadMore, Section, SectionNav } from '@/features/detail/parts';
import { FactRow, Highlights, Includes, Lines, Terms } from '@/features/detail/TripParts';
import { CabinList } from '@/features/detail/CabinList';
import { RouteMap } from '@/features/detail/RouteMap';
import { cancelTerms, comma } from '@/features/detail/tripText';
import { ReliefPhoto } from '@/features/scene/ReliefPhoto';
import { ReviewsBlock } from '@/features/detail/Reviews';
import { LocationBlock } from '@/features/detail/Location';
import { ItineraryTimeline } from '@/features/detail/Itinerary';
import { PackagePicker } from '@/features/detail/PackagePicker';
import { CriteriaBar, useCriteria } from '@/features/listing/CriteriaBar';
import { Segment } from '@/features/home/parts';
import { cancellationSummary } from '@/services/pricing';
import { CRUISE_ACTIVITY_LABEL, CRUISE_ROUTE_LABEL } from '@/constants/labels';
import { absolutePhotoUrl } from '@/data/photos';
import type { Cruise, Itinerary, TicketPackage, Unit } from '@/types/models';
import { todayISO } from '@/utils/date';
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
  return <CruiseDetail key={data.c.id} c={data.c} units={data.units} packages={data.packages} />;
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
  const word = c.privateCharter ? 'tàu' : 'cabin';
  const chooseLabel = c.privateCharter ? 'Thuê nguyên tàu' : 'Chọn cabin';
  const port = c.port.replace('Cảng tàu khách quốc tế ', 'Cảng ');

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
    { id: 'dat-cho', label: overnight ? (c.privateCharter ? 'Giá thuê tàu' : 'Cabin & giá') : 'Gói vé & giờ' },
    { id: 'bao-gom', label: 'Bao gồm' },
    { id: 'danh-gia', label: 'Đánh giá' },
    { id: 'vi-tri', label: 'Bến tàu' },
    { id: 'luu-y', label: 'Lưu ý' },
    ...(c.faq.length ? [{ id: 'hoi-dap', label: 'Hỏi đáp' }] : []),
  ];

  // Ảnh lớn ngắt nhịp trang: không lặp lại ảnh cabin và ảnh trong lịch trình
  const wide = c.images.slice(1).find((i) => i.tag === 'exterior' || i.tag === 'view');

  const itineraryTabs = c.itineraries.length > 1 && (
    <div className="mb-7 sm:w-fit">
      <Segment label="Chọn hành trình" items={c.itineraries.map((i) => ({ value: i.code, label: comma(i.label) }))} value={code} onChange={setCode} />
    </div>
  );

  return (
    <>
      <Seo title={c.seo?.title ?? `${c.name} – ${typeLabel.toLowerCase()} ${CRUISE_ROUTE_LABEL[c.route]}`} description={c.seo?.description ?? c.shortDescription} image={absolutePhotoUrl(c.images[0]?.src)} canonical={`/du-thuyen/${c.slug}`} jsonLd={[ld, breadcrumbLd([{ name: 'Trang chủ', path: '/' }, { name: 'Du thuyền', path: '/du-thuyen' }, { name: c.name, path: `/du-thuyen/${c.slug}` }])]} />
      <DetailHero crumbs={crumbs} meta={`${typeLabel}, ${c.stars} sao, ${CRUISE_ROUTE_LABEL[c.route]}`} title={c.name} rating={{ value: c.ratingAvg, count: c.ratingCount }} address={c.port} fav={{ kind: 'cruise', id: c.id }} images={c.images} />
      <div className="container-wide pb-28 lg:pb-16">
        <div className="lg:grid lg:grid-cols-12 lg:gap-12">
          <div className="min-w-0 lg:col-span-8">
            <FactRow
              items={[
                { icon: CalendarClock, value: c.itineraries.map((x) => comma(x.label)).join(' hoặc '), label: 'Hành trình' },
                { icon: Anchor, value: port, label: 'Bến khởi hành' },
                { icon: Ship, value: c.type === 'overnight' && !c.privateCharter ? `${cabins} cabin, ${c.capacity} khách` : `Tối đa ${c.capacity} khách`, label: c.launchedYear ? `Hạ thuỷ ${c.launchedYear}` : 'Sức chứa' },
                { icon: Mountain, value: CRUISE_ROUTE_LABEL[c.route], label: 'Tuyến vịnh' },
              ]}
            />
            <SectionNav items={nav} />

            <Section id="tong-quan" title="Tổng quan">
              <p className="max-w-[34em] font-serif text-[21px] leading-[1.5] text-navy lg:text-[24px]">{c.shortDescription}</p>
              <div className="mt-6 max-w-[46em]">
                <ReadMore text={c.description} />
              </div>
              <Highlights items={c.highlights} extra={{ title: 'Hoạt động trên hành trình', items: c.activities.map((a) => CRUISE_ACTIVITY_LABEL[a]) }} />
            </Section>

            <Section id="lich-trinh" title="Lịch trình chi tiết">
              {itineraryTabs}
              {it && (
                <>
                  <p className="mb-7 text-[17px] text-ink">{comma(it.summary)}</p>
                  <RouteMap c={c} it={it} port={port} />
                  <ItineraryTimeline key={it.code} days={it.days} photos={c.images.filter((i) => i.tag === 'activity')} />
                  <p className="mt-9 text-[15px] text-muted">Thứ tự điểm tham quan có thể thay đổi theo thủy triều, thời tiết và điều phối của Ban quản lý vịnh.</p>
                </>
              )}
            </Section>

            <Section id="dat-cho" title={overnight ? chooseLabel : 'Chọn gói vé và giờ khởi hành'}>
              {itineraryTabs}
              <CriteriaBar mode="date" dock dateLabel="Ngày khởi hành" className="mb-6 max-w-[640px]" />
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
              {wide && (
                <div className="relative mb-10 aspect-[3/2] overflow-hidden rounded-[22px] bg-mist sm:aspect-[2/1]">
                  <ReliefPhoto src={wide.src} alt={wide.alt} sizes="(min-width: 1024px) 920px, 100vw" />
                </div>
              )}
              <Includes yes={c.includes} no={c.excludes} />
              {c.amenityCodes.length > 0 && (
                <div className="mt-11">
                  <h3 className="mb-5 text-[18px] font-bold">Tiện ích trên tàu</h3>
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
              <Terms
                rows={[
                  { label: 'Đón khách', value: c.info.pickup },
                  { label: 'Làm thủ tục', value: c.info.checkIn },
                  { label: 'Trẻ em', value: c.info.children },
                  { label: 'Phụ thu', value: c.info.surcharge },
                  { label: 'Thời tiết', value: c.info.weather },
                  { label: 'Huỷ chuyến', value: cancelTerms(c.cancellationPolicy, settings, 'ngày khởi hành') },
                  ...(c.info.notes.length ? [{ label: 'Lưu ý', value: <Lines items={c.info.notes} /> }] : []),
                ]}
              />
            </Section>

            {c.faq.length > 0 && (
              <Section id="hoi-dap" title="Câu hỏi thường gặp">
                <FaqAccordion items={c.faq} />
              </Section>
            )}
          </div>

          <aside className="detail-aside hidden lg:col-span-4 lg:block">
            <div className="detail-book">
              <p className="text-[14px] text-muted">Giá từ</p>
              <p className="text-[28px] font-bold leading-tight text-navy tabular-nums">
                {fromPrice ? formatVND(fromPrice) : 'Liên hệ'}
                <span className="ml-1 text-[14px] font-normal text-muted">{priceUnit}</span>
              </p>
              <p className="text-[14px] text-muted">Chưa gồm thuế, phí. Giá thay đổi theo ngày.</p>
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
              <Button variant="cta" block size="lg" className="mt-4" onClick={goBook}>
                {overnight ? chooseLabel : 'Chọn gói và giờ'}
              </Button>
              <ul className="mt-5 space-y-2.5 text-[15px]">
                <li className="flex gap-2.5">
                  <ShieldCheck className="mt-0.5 size-4.5 shrink-0 text-success" aria-hidden />
                  {cancellationSummary(c.cancellationPolicy, settings)}
                </li>
                <li className="flex gap-2.5">
                  <ShieldCheck className="mt-0.5 size-4.5 shrink-0 text-success" aria-hidden />
                  Đổi ngày hoặc hoàn tiền khi có lệnh cấm tàu do thời tiết
                </li>
                {overnight && (
                  <li className="flex gap-2.5">
                    <ShieldCheck className="mt-0.5 size-4.5 shrink-0 text-success" aria-hidden />
                    Đặt cọc {Math.round((c.depositRate ?? settings.defaultDepositRate) * 100)}% để giữ {word}
                  </li>
                )}
              </ul>
              <p className="mt-5 border-t border-line pt-4 text-[15px] text-muted">
                Đi nhóm đông hoặc cần thuê nguyên tàu?{' '}
                <Link to="/lien-he?chu-de=du-thuyen" className="font-semibold text-teal hover:underline">
                  Gửi yêu cầu tư vấn
                </Link>
              </p>
            </div>
          </aside>
        </div>
      </div>
      <MobileBookingBar price={fromPrice ? `Từ ${formatVND(fromPrice)}` : 'Liên hệ'} sub={`${priceUnit}, chưa gồm thuế, phí`} cta={overnight ? (c.privateCharter ? 'Thuê tàu' : 'Chọn cabin') : 'Đặt vé'} onClick={goBook} />
    </>
  );
}
