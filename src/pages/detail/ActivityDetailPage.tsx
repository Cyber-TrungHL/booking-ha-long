import { Link, useParams } from 'react-router-dom';
import { CalendarCheck, Clock, Info, MapPin, ShieldCheck, Ticket, Zap } from 'lucide-react';
import { db } from '@/database/db';
import { useLive, useSettings } from '@/hooks/useData';
import { Seo, breadcrumbLd, siteUrl } from '@/components/seo/Seo';
import { FaqAccordion } from '@/components/ui/primitives';
import { Button } from '@/components/ui/button';
import { PageSkeleton } from '@/components/ui/PageSkeleton';
import { DetailHero } from '@/features/detail/DetailHero';
import { FactRow, Highlights, Includes, Lines, Terms } from '@/features/detail/TripParts';
import { cancelTerms } from '@/features/detail/tripText';
import { ReliefPhoto } from '@/features/scene/ReliefPhoto';
import { MobileBookingBar, NotFoundDetail, ReadMore, Section, SectionNav } from '@/features/detail/parts';
import { ReviewsBlock } from '@/features/detail/Reviews';
import { LocationBlock } from '@/features/detail/Location';
import { PackagePicker } from '@/features/detail/PackagePicker';
import { CriteriaBar, useCriteria } from '@/features/listing/CriteriaBar';
import { operatesOn } from '@/services/inventoryService';
import { cancellationSummary } from '@/services/pricing';
import { ACTIVITY_CATEGORY_LABEL } from '@/constants/labels';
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
  return <ActivityDetail key={data.a.id} a={data.a} packages={data.packages} areaName={data.areaName} />;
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
  const category = ACTIVITY_CATEGORY_LABEL[a.category];
  const typeWord = ticket ? 'Vé' : 'Tour';
  const kind = category.startsWith(typeWord) ? category : `${typeWord} ${category.toLowerCase()}`;
  const wide = a.images[1];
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
      <DetailHero crumbs={crumbs} meta={areaName ? `${kind}, ${areaName}` : kind} title={a.name} rating={{ value: a.ratingAvg, count: a.ratingCount }} address={a.meetingPoint || a.address} fav={{ kind: 'activity', id: a.id }} images={a.images} />
      <div className="container-wide pb-28 lg:pb-16">
        <div className="lg:grid lg:grid-cols-12 lg:gap-12">
          <div className="min-w-0 lg:col-span-8">
            <FactRow
              items={[
                { icon: Clock, value: a.durationLabel, label: 'Thời lượng' },
                { icon: CalendarCheck, value: a.operatingDays.length ? a.operatingDays.map((d) => WEEKDAY[d].replace('Thứ ', 'T').replace('Chủ nhật', 'CN')).join(', ') : 'Hằng ngày', label: 'Lịch hoạt động' },
                { icon: a.instantConfirm ? Zap : Ticket, value: a.instantConfirm ? 'Xác nhận ngay' : 'Xác nhận trong 24 giờ', label: 'Xác nhận' },
                { icon: MapPin, value: a.meetingPoint || areaName, label: ticket ? 'Địa điểm' : 'Điểm hẹn' },
              ]}
            />
            <SectionNav items={nav} />
            <Section id="tong-quan" title="Tổng quan">
              <p className="max-w-[34em] font-serif text-[21px] leading-[1.5] text-navy lg:text-[24px]">{a.shortDescription}</p>
              <div className="mt-6 max-w-[46em]">
                <ReadMore text={a.description} />
              </div>
              <Highlights items={a.highlights} />
              {wide && (
                <div className="relative mt-10 aspect-[3/2] overflow-hidden rounded-[22px] bg-mist sm:aspect-[2/1]">
                  <ReliefPhoto src={wide.src} alt={wide.alt} sizes="(min-width: 1024px) 920px, 100vw" />
                </div>
              )}
            </Section>

            <Section id="dat-ve" title={ticket ? 'Chọn loại vé và khung giờ' : 'Chọn gói và giờ khởi hành'}>
              <CriteriaBar mode="date" dock className="mb-6 max-w-[640px]" dayMeta={dayMeta} />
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
              <Includes yes={a.includes} no={a.excludes} />
            </Section>

            <Section id="su-dung" title="Cách sử dụng và điều kiện">
              <Terms
                rows={[
                  { label: 'Sử dụng voucher', value: a.redemption },
                  { label: 'Hiệu lực', value: a.validity },
                  { label: 'Điểm hẹn', value: a.meetingPoint || a.address },
                  { label: 'Huỷ / đổi', value: cancelTerms(a.cancellationPolicy, settings, 'ngày sử dụng') },
                  ...(a.conditions.length ? [{ label: 'Điều kiện', value: <Lines items={a.conditions} /> }] : []),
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

          <aside className="detail-aside hidden lg:col-span-4 lg:block">
            <div className="detail-book">
              <p className="text-[14px] text-muted">Giá từ</p>
              <p className="text-[28px] font-bold leading-tight text-navy tabular-nums">
                {fromPrice ? formatVND(fromPrice) : 'Liên hệ'}
                <span className="ml-1 text-[14px] font-normal text-muted">/ người lớn</span>
              </p>
              <p className="text-[14px] text-muted">Chưa gồm thuế, phí. Trẻ em có giá riêng.</p>
              <CriteriaBar mode="date" stacked className="mt-5" dayMeta={dayMeta} />
              <Button variant="cta" block size="lg" className="mt-4" onClick={goBook}>
                {ticket ? 'Chọn vé' : 'Chọn gói'}
              </Button>
              <ul className="mt-5 space-y-2.5 text-[15px]">
                <li className="flex gap-2.5">
                  {a.cancellationPolicy === 'non_refundable' ? <Info className="mt-0.5 size-4.5 shrink-0 text-muted" aria-hidden /> : <ShieldCheck className="mt-0.5 size-4.5 shrink-0 text-success" aria-hidden />}
                  {cancellationSummary(a.cancellationPolicy, settings)}
                </li>
                <li className="flex gap-2.5">
                  <ShieldCheck className="mt-0.5 size-4.5 shrink-0 text-success" aria-hidden />
                  Voucher điện tử gửi qua email sau khi thanh toán
                </li>
              </ul>
              <p className="mt-5 border-t border-line pt-4 text-[15px] text-muted">
                Đặt cho đoàn trên 20 khách?{' '}
                <Link to="/lien-he?chu-de=doan" className="font-semibold text-teal hover:underline">
                  Nhận báo giá đoàn
                </Link>
              </p>
            </div>
          </aside>
        </div>
      </div>
      <MobileBookingBar price={fromPrice ? `Từ ${formatVND(fromPrice)}` : 'Liên hệ'} sub="/ người lớn, chưa gồm thuế, phí" cta={ticket ? 'Chọn vé' : 'Chọn gói'} onClick={goBook} />
    </>
  );
}
