import { Link, useParams } from 'react-router-dom';
import { CalendarCheck, Clock, MapPin, ShieldCheck, Ticket, Zap } from 'lucide-react';
import { db } from '@/database/db';
import { useLive, useSettings } from '@/hooks/useData';
import { Seo, breadcrumbLd, siteUrl } from '@/components/seo/Seo';
import { FaqAccordion } from '@/components/ui/primitives';
import { Button } from '@/components/ui/button';
import { PageSkeleton } from '@/components/ui/PageSkeleton';
import { Gallery } from '@/features/detail/Gallery';
import { Checklist, DetailHeading, InfoRows, MobileBookingBar, NotFoundDetail, ReadMore, Section, SectionNav } from '@/features/detail/parts';
import { ReviewsBlock } from '@/features/detail/Reviews';
import { LocationBlock } from '@/features/detail/Location';
import { PackagePicker } from '@/features/detail/PackagePicker';
import { CriteriaBar, useCriteria } from '@/features/listing/CriteriaBar';
import { operatesOn } from '@/services/inventoryService';
import { cancellationSummary } from '@/services/pricing';
import { ACTIVITY_CATEGORY_LABEL, CANCELLATION_LABEL } from '@/constants/labels';
import { absolutePhotoUrl } from '@/data/photos';
import type { Activity, TicketPackage } from '@/types/models';
import { dayOfWeek, formatDate } from '@/utils/date';
import { formatVND } from '@/utils/format';

const WEEKDAY = ['Chủ nhật', 'Thứ 2', 'Thứ 3', 'Thứ 4', 'Thứ 5', 'Thứ 6', 'Thứ 7'];

export default function ActivityDetailPage() {
  const { slug = '' } = useParams();
  const data = useLive(async () => {
    const a = await db.activities.where('slug').equals(slug).first();
    if (!a || a.status !== 'active' || a.moderation !== 'approved') return null;
    const [packages, area] = await Promise.all([db.packages.where('parentId').equals(a.id).filter((p) => p.status === 'active').sortBy('sortOrder'), db.areas.get(a.areaId)]);
    return { a, packages, areaName: area?.name ?? '' };
  }, [slug]);
  if (data === undefined) return <PageSkeleton />;
  if (data === null) return <NotFoundDetail what="Tour hoặc vé" back={{ to: '/tour', label: 'Xem trải nghiệm khác' }} />;
  return <ActivityDetail a={data.a} packages={data.packages} areaName={data.areaName} />;
}

function ActivityDetail({ a, packages, areaName }: { a: Activity; packages: TicketPackage[]; areaName: string }) {
  const settings = useSettings();
  const crit = useCriteria();
  const date = crit.date;
  const ticket = a.type === 'ticket';
  const listPath = ticket ? '/ve-vui-choi' : '/tour';
  const fromPrice = packages.length ? Math.min(...packages.map((p) => p.priceAdult)) : null;
  const closed = date && !operatesOn(a, date) ? `Dịch vụ không hoạt động vào ${WEEKDAY[dayOfWeek(date)].toLowerCase()} (${formatDate(date)}). Lịch hoạt động: ${a.operatingDays.map((d) => WEEKDAY[d]).join(', ')}.` : null;
  const dayMeta = a.operatingDays.length ? (d: string) => (operatesOn(a, d) ? undefined : { disabled: true }) : undefined;
  const goBook = () => document.getElementById('dat-ve')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  const crumbs = [{ label: 'Trang chủ', to: '/' }, { label: ticket ? 'Vé vui chơi' : 'Tour & vé', to: listPath }, { label: ACTIVITY_CATEGORY_LABEL[a.category], to: `${listPath}?loai=${a.category}` }, { label: a.name }];
  const ld = {
    '@context': 'https://schema.org',
    '@type': ticket ? 'Product' : 'TouristTrip',
    name: a.name,
    description: a.shortDescription,
    image: a.images.slice(0, 4).map((i) => absolutePhotoUrl(i.src)),
    url: siteUrl(`/tour/${a.slug}`),
    ...(a.ratingCount ? { aggregateRating: { '@type': 'AggregateRating', ratingValue: a.ratingAvg.toFixed(1), reviewCount: a.ratingCount, bestRating: 5 } } : {}),
    ...(fromPrice ? { offers: { '@type': 'AggregateOffer', priceCurrency: 'VND', lowPrice: fromPrice, availability: 'https://schema.org/InStock' } } : {}),
  };
  const nav = [
    { id: 'tong-quan', label: 'Tổng quan' },
    { id: 'dat-ve', label: ticket ? 'Chọn vé' : 'Chọn gói' },
    { id: 'bao-gom', label: 'Bao gồm' },
    { id: 'su-dung', label: 'Cách sử dụng' },
    { id: 'danh-gia', label: 'Đánh giá' },
    { id: 'vi-tri', label: 'Điểm hẹn' },
    ...(a.faq.length ? [{ id: 'hoi-dap', label: 'Hỏi đáp' }] : []),
  ];

  return (
    <>
      <Seo title={a.seo?.title ?? `${a.name} – ${areaName}`} description={a.seo?.description ?? a.shortDescription} image={absolutePhotoUrl(a.images[0]?.src)} canonical={`/tour/${a.slug}`} jsonLd={[ld, breadcrumbLd([{ name: 'Trang chủ', path: '/' }, { name: ticket ? 'Vé vui chơi' : 'Tour & vé', path: listPath }, { name: a.name, path: `/tour/${a.slug}` }])]} />
      <div className="container-page pb-28 lg:pb-16">
        <DetailHeading crumbs={crumbs} eyebrow={`${ticket ? 'Vé' : 'Tour'} · ${ACTIVITY_CATEGORY_LABEL[a.category]} · ${areaName}`} title={a.name} rating={{ value: a.ratingAvg, count: a.ratingCount }} address={a.meetingPoint || a.address} fav={{ kind: 'activity', id: a.id }} />
        <div className="mt-5 sm:mt-7">
          <Gallery images={a.images} name={a.name} />
        </div>

        <ul className="mt-6 grid grid-cols-2 gap-px overflow-hidden rounded-card border border-line bg-line sm:grid-cols-4">
          {[
            { i: Clock, t: a.durationLabel, s: 'Thời lượng' },
            { i: CalendarCheck, t: a.operatingDays.length ? a.operatingDays.map((d) => WEEKDAY[d].replace('Thứ ', 'T').replace('Chủ nhật', 'CN')).join(', ') : 'Hằng ngày', s: 'Lịch hoạt động' },
            { i: a.instantConfirm ? Zap : Ticket, t: a.instantConfirm ? 'Xác nhận ngay' : 'Xác nhận trong 24 giờ', s: 'Xác nhận' },
            { i: MapPin, t: a.meetingPoint || areaName, s: ticket ? 'Địa điểm' : 'Điểm hẹn' },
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
              <p className="text-[17px] leading-relaxed text-navy">{a.shortDescription}</p>
              {a.highlights.length > 0 && <Checklist items={a.highlights} className="mt-5" />}
              <div className="mt-6">
                <ReadMore text={a.description} />
              </div>
            </Section>

            <Section id="dat-ve" title={ticket ? 'Chọn loại vé và khung giờ' : 'Chọn gói và giờ khởi hành'}>
              <CriteriaBar mode="date" className="mb-5" dayMeta={dayMeta} />
              <PackagePicker
                packages={packages}
                date={date}
                adults={crit.adults}
                childAges={crit.childAges}
                closed={closed}
                toRequest={(pkg, slot) => ({ kind: 'activity', activityId: a.id, packageId: pkg.id, date, slot, adults: crit.adults, childAges: crit.childAges })}
              />
            </Section>

            <Section id="bao-gom" title="Giá bao gồm">
              <div className="grid gap-8 md:grid-cols-2">
                <div>
                  <h3 className="mb-3 font-semibold text-navy">Đã bao gồm</h3>
                  <Checklist items={a.includes} />
                </div>
                <div>
                  <h3 className="mb-3 font-semibold text-navy">Chưa bao gồm</h3>
                  <Checklist items={a.excludes} tone="no" />
                </div>
              </div>
            </Section>

            <Section id="su-dung" title="Cách sử dụng và điều kiện">
              <InfoRows
                rows={[
                  { label: 'Sử dụng voucher', value: a.redemption },
                  { label: 'Hiệu lực', value: a.validity },
                  { label: 'Điểm hẹn', value: a.meetingPoint || a.address },
                  { label: 'Huỷ / đổi', value: `${CANCELLATION_LABEL[a.cancellationPolicy]}: ${cancellationSummary(a.cancellationPolicy, settings).toLowerCase()} ngày sử dụng.` },
                  ...(a.conditions.length ? [{ label: 'Điều kiện', value: <Checklist items={a.conditions} /> }] : []),
                ]}
              />
            </Section>

            <Section id="danh-gia" title="Đánh giá của khách">
              <ReviewsBlock serviceId={a.id} />
            </Section>

            <Section id="vi-tri" title={ticket ? 'Địa điểm' : 'Điểm hẹn'}>
              <LocationBlock location={a.location} address={a.address} label={a.meetingPoint || a.name} />
            </Section>

            {a.faq.length > 0 && (
              <Section id="hoi-dap" title="Câu hỏi thường gặp">
                <FaqAccordion items={a.faq} />
              </Section>
            )}
          </div>

          <aside className="hidden lg:col-span-4 lg:block">
            <div className="sticky top-28 rounded-card border border-line bg-white p-6 shadow-soft">
              <p className="text-[13px] text-muted">Giá từ</p>
              <p className="text-[26px] font-bold text-navy tabular-nums">
                {fromPrice ? formatVND(fromPrice) : 'Liên hệ'}
                <span className="ml-1 text-[14px] font-normal text-muted">/ người lớn</span>
              </p>
              <p className="text-[12.5px] text-subtle">Chưa gồm thuế, phí · trẻ em có giá riêng</p>
              <CriteriaBar mode="date" stacked className="mt-5" dayMeta={dayMeta} />
              <Button block size="lg" className="mt-4" onClick={goBook}>
                {ticket ? 'Chọn vé' : 'Chọn gói'}
              </Button>
              <ul className="mt-5 space-y-2.5 text-[14px]">
                <li className="flex gap-2.5">
                  <ShieldCheck className="size-4.5 shrink-0 text-success" aria-hidden />
                  {cancellationSummary(a.cancellationPolicy, settings)}
                </li>
                <li className="flex gap-2.5">
                  <ShieldCheck className="size-4.5 shrink-0 text-success" aria-hidden />
                  Voucher điện tử gửi qua email sau khi thanh toán
                </li>
              </ul>
              <p className="mt-5 border-t border-line pt-4 text-[13.5px] text-muted">
                Đặt cho đoàn trên 20 khách?{' '}
                <Link to="/lien-he?chu-de=doan" className="font-semibold text-teal hover:underline">
                  Nhận báo giá đoàn
                </Link>
              </p>
            </div>
          </aside>
        </div>
      </div>
      <MobileBookingBar price={fromPrice ? `Từ ${formatVND(fromPrice)}` : 'Liên hệ'} sub="/ người lớn · chưa gồm thuế, phí" cta={ticket ? 'Chọn vé' : 'Chọn gói'} onClick={goBook} />
    </>
  );
}
