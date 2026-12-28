import { useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { CalendarDays, CalendarRange, Layers, ShieldCheck, Users } from 'lucide-react';
import { db } from '@/database/db';
import { useLive, useSettings } from '@/hooks/useData';
import { useCatalog } from '@/hooks/useCatalog';
import { Seo, breadcrumbLd, siteUrl } from '@/components/seo/Seo';
import { Checkbox } from '@/components/ui/form';
import { FaqAccordion } from '@/components/ui/primitives';
import { Button } from '@/components/ui/button';
import { PageSkeleton } from '@/components/ui/PageSkeleton';
import { DetailHero } from '@/features/detail/DetailHero';
import { ComboPrices } from '@/features/detail/ComboPrices';
import { ComboStory } from '@/features/detail/ComboStory';
import { comboPart, dayShots } from '@/features/detail/comboParts';
import { FactRow, Highlights, Includes } from '@/features/detail/TripParts';
import { visits } from '@/features/detail/tripText';
import { LocationBlock } from '@/features/detail/Location';
import { Checklist, MobileBookingBar, Note, NotFoundDetail, PriceLines, ReadMore, Section, SectionNav, checkoutHref } from '@/features/detail/parts';
import { ReviewsBlock } from '@/features/detail/Reviews';
import { useQuote } from '@/features/detail/useQuote';
import { CriteriaBar, useCriteria } from '@/features/listing/CriteriaBar';
import { BAY_ROUTES } from '@/features/scene/BayCanvas';
import { comboAvailability } from '@/services/inventoryService';
import { comboRetail } from '@/services/comboService';
import { cancellationSummary, comboSurchargeApplies } from '@/services/pricing';
import { COMBO_AUDIENCE_LABEL } from '@/constants/labels';
import { absolutePhotoUrl } from '@/data/photos';
import type { Combo } from '@/types/models';
import { addDays, formatDate, todayISO } from '@/utils/date';
import { cn, formatNumber, formatVND } from '@/utils/format';
import '@/styles/stay.css';

export default function ComboDetailPage() {
  const { slug = '' } = useParams();
  const combo = useLive(async () => {
    const c = await db.combos.where('slug').equals(slug).first();
    return c && c.status === 'active' && c.moderation === 'approved' ? c : null;
  }, [slug]);
  if (combo === undefined) return <PageSkeleton />;
  if (combo === null) return <NotFoundDetail what="Combo" back={{ to: '/combo', label: 'Xem combo khác' }} />;
  return <ComboDetail c={combo} />;
}

function ComboDetail({ c }: { c: Combo }) {
  const settings = useSettings();
  const cat = useCatalog();
  const crit = useCriteria();
  const navigate = useNavigate();
  const [upgrades, setUpgrades] = useState<string[]>([]);
  const date = crit.date;
  const minDate = addDays(todayISO(), 1) > c.validFrom ? addDays(todayISO(), 1) : c.validFrom;
  const dateError = date && (date < minDate || date > c.validTo) ? `Combo áp dụng cho ngày khởi hành từ ${formatDate(minDate)} đến ${formatDate(c.validTo)}.` : null;
  const seats = crit.adults + crit.childAges.length;
  const left = useLive(async () => (date && !dateError ? comboAvailability(c, date) : null), [c, date, dateError]);
  const enough = left == null || left >= seats;
  const req = date && !dateError && enough ? { kind: 'combo' as const, comboId: c.id, date, adults: crit.adults, childAges: crit.childAges, upgradeIds: upgrades } : null;
  const { quote, error } = useQuote(req);

  const retail = useMemo(() => (cat.ready ? comboRetail(c, cat) : null), [c, cat]);
  const dayMeta = (d: string) => (d < minDate || d > c.validTo ? { disabled: true } : comboSurchargeApplies(d, settings) && c.weekendSurcharge > 0 ? { label: `+${Math.round(c.weekendSurcharge / 1000)}k` } : undefined);
  const goBook = () => document.getElementById('dat-combo')?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  const parts = useMemo(() => c.components.map((comp) => comboPart(comp, cat)), [c, cat]);
  const shots = useMemo(() => dayShots(c, parts), [c, parts]);
  // Chỉ vẽ tuyến du thuyền khi lịch trình combo thật sự ghé các điểm của tuyến đó
  const route = parts.find((p) => p.route)?.route;
  const stops = BAY_ROUTES.find((r) => r.value === route)?.stops.slice(1);
  const drawn = route && stops && visits(c.itinerary, stops) ? route : null;

  const ld = {
    '@context': 'https://schema.org',
    '@type': 'TouristTrip',
    name: c.name,
    description: c.shortDescription,
    image: c.images.slice(0, 4).map((i) => absolutePhotoUrl(i.src)),
    url: siteUrl(`/combo/${c.slug}`),
    offers: { '@type': 'Offer', priceCurrency: 'VND', price: c.pricePerAdult, validFrom: c.validFrom, priceValidUntil: c.validTo },
    ...(c.ratingCount ? { aggregateRating: { '@type': 'AggregateRating', ratingValue: c.ratingAvg.toFixed(1), reviewCount: c.ratingCount, bestRating: 5 } } : {}),
  };
  const surcharge = formatVND(c.weekendSurcharge);
  const cancel = cancellationSummary(c.cancellationPolicy, settings);
  const terms = [
    ...(c.surchargeNotes.some((t) => t.includes(formatNumber(c.weekendSurcharge))) ? [] : [`Khởi hành thứ 6, thứ 7 hoặc ngày lễ: phụ thu ${surcharge} mỗi người lớn`]),
    ...c.surchargeNotes,
    c.cancellationPolicy === 'non_refundable' ? cancel : `${cancel}, tính đến ngày khởi hành`,
  ];
  const nav = [
    { id: 'tong-quan', label: 'Tổng quan' },
    { id: 'lich-trinh', label: 'Lịch trình' },
    { id: 'dich-vu', label: 'Dịch vụ & giá lẻ' },
    { id: 'dat-combo', label: 'Đặt combo' },
    { id: 'dieu-kien', label: 'Điều kiện' },
    { id: 'danh-gia', label: 'Đánh giá' },
    { id: 'vi-tri', label: 'Vị trí' },
    ...(c.faq.length ? [{ id: 'hoi-dap', label: 'Hỏi đáp' }] : []),
  ];

  return (
    <>
      <Seo title={c.seo?.title ?? c.name} description={c.seo?.description ?? c.shortDescription} image={absolutePhotoUrl(c.images[0]?.src)} canonical={`/combo/${c.slug}`} jsonLd={[ld, breadcrumbLd([{ name: 'Trang chủ', path: '/' }, { name: 'Combo', path: '/combo' }, { name: c.name, path: `/combo/${c.slug}` }])]} />
      <DetailHero
        crumbs={[{ label: 'Trang chủ', to: '/' }, { label: 'Combo', to: '/combo' }, { label: c.name }]}
        meta={`Combo ${c.days} ngày ${c.nights} đêm${c.audiences.length ? `, dành cho ${c.audiences.map((x) => COMBO_AUDIENCE_LABEL[x].toLowerCase()).join(', ')}` : ''}`}
        title={c.name}
        rating={{ value: c.ratingAvg, count: c.ratingCount }}
        address={c.address}
        fav={{ kind: 'combo', id: c.id }}
        images={c.images}
      />
      <div className="combo-page container-wide pb-28 lg:pb-16">
        <div className="lg:grid lg:grid-cols-12 lg:gap-12">
          <div className="min-w-0 lg:col-span-8">
            <FactRow
              items={[
                { icon: CalendarDays, value: `${c.days} ngày ${c.nights} đêm`, label: 'Thời lượng' },
                { icon: Layers, value: `${c.components.length} dịch vụ, một giá`, label: 'Trọn gói' },
                { icon: Users, value: `${c.dailyCapacity} suất`, label: 'Mỗi ngày khởi hành' },
                { icon: CalendarRange, value: formatDate(c.validTo), label: 'Áp dụng đến' },
              ]}
            />
            <SectionNav items={nav} />
            <Section id="tong-quan" title="Tổng quan">
              <p className="max-w-[34em] font-serif text-[21px] leading-[1.5] text-navy lg:text-[24px]">{c.shortDescription}</p>
              <div className="mt-6 max-w-[46em]">
                <ReadMore text={c.description} />
              </div>
              <Highlights items={c.highlights} />
            </Section>

            <Section id="lich-trinh" title="Lịch trình từng ngày">
              <ComboStory days={c.itinerary} shots={shots} />
            </Section>

            <Section id="dich-vu" title="Dịch vụ trong combo và giá đặt lẻ">
              <ComboPrices parts={parts} retail={retail} />
            </Section>

            <Section id="dat-combo" title="Đặt combo">
              <CriteriaBar mode="date" dock dateLabel="Ngày khởi hành" className="mb-6 max-w-[640px]" dayMeta={dayMeta} />
              {!date && <Note>Chọn ngày khởi hành để kiểm tra suất còn lại và xem tổng giá.</Note>}
              {dateError && <Note tone="warn">{dateError}</Note>}
              {date && !dateError && left != null && (
                <p className={cn('text-[16px] font-bold', !enough ? 'text-danger' : left <= 6 ? 'text-warning' : 'text-success')}>
                  {left === 0 ? 'Đã hết suất cho ngày này' : !enough ? `Chỉ còn ${left} suất, không đủ cho ${seats} khách` : left <= 6 ? `Chỉ còn ${left} suất cho ngày ${formatDate(date)}` : `Còn suất cho ngày ${formatDate(date)}`}
                </p>
              )}
              {c.upgrades.length > 0 && (
                <fieldset className="mt-8">
                  <legend className="mb-1 text-[18px] font-bold text-navy">Nâng cấp tuỳ chọn</legend>
                  <div className="divide-y divide-line">
                    {c.upgrades.map((u) => (
                      <Checkbox
                        key={u.id}
                        checked={upgrades.includes(u.id)}
                        onChange={(v) => setUpgrades((s) => (v ? [...s, u.id] : s.filter((x) => x !== u.id)))}
                        label={
                          <span className="flex flex-wrap items-baseline justify-between gap-x-6">
                            <span className="text-[16px] font-bold text-navy">{u.label}</span>
                            <span className="text-[16px] tabular-nums text-ink">+{formatVND(u.pricePerPerson)} mỗi khách</span>
                          </span>
                        }
                        description={<span className="text-[15px]">{u.description}</span>}
                        className="py-4 [&>span:last-child]:flex-1"
                      />
                    ))}
                  </div>
                </fieldset>
              )}
              {quote && (
                <div className="mt-8 rounded-[20px] bg-white p-6 shadow-lift ring-1 ring-line sm:p-8">
                  <PriceLines breakdown={quote.breakdown} />
                  <Button variant="cta" block size="lg" className="mt-6" onClick={() => req && navigate(checkoutHref({ request: req, addons: [], seenTotal: quote.breakdown.total }))}>
                    Đặt combo {formatVND(quote.breakdown.total)}
                  </Button>
                  <p className="mt-3 text-center text-[14px] text-muted">Đặt cọc {Math.round(quote.depositRate * 100)}% hoặc thanh toán toàn bộ ở bước sau</p>
                </div>
              )}
              {error && <p className="mt-4 text-[15px] font-bold text-danger">{error}</p>}
            </Section>

            <Section id="dieu-kien" title="Bao gồm và điều kiện">
              <Includes yes={c.includes} no={c.excludes} />
              <div className="mt-11">
                <h3 className="mb-4 text-[18px] font-bold">Phụ thu và lưu ý</h3>
                <Checklist className="space-y-3 [&_li]:text-[16px] [&_svg]:mt-[5px]" items={terms} />
              </div>
            </Section>

            <Section id="danh-gia" title="Đánh giá của khách">
              <ReviewsBlock serviceId={c.id} />
            </Section>

            <Section id="vi-tri" title="Vị trí">
              <LocationBlock location={c.location} address={c.address} label={c.address.split(',')[0].replace('Cảng tàu khách quốc tế ', 'Cảng ')} bay route={drawn} />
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
                {formatVND(c.pricePerAdult)}
                <span className="ml-1.5 text-[15px] font-normal text-muted">/ người lớn</span>
              </p>
              <p className="mt-0.5 text-[14px] text-muted">Trẻ 5–11 tuổi {formatVND(c.pricePerChild)}. Chưa gồm thuế, phí.</p>
              {retail && retail.saving > 0 && <p className="mt-2 text-[15px] font-bold text-success">Tiết kiệm {retail.percent}% so với đặt lẻ</p>}
              <CriteriaBar mode="date" dateLabel="Ngày khởi hành" stacked className="mt-5" dayMeta={dayMeta} />
              <Button variant="cta" block size="lg" className="mt-4" onClick={goBook}>
                Đặt combo
              </Button>
              <ul className="mt-5 space-y-2.5 text-[15px]">
                <li className="flex gap-2.5">
                  <CalendarRange className="mt-0.5 size-4.5 shrink-0 text-teal" aria-hidden />
                  Khởi hành {formatDate(c.validFrom)} – {formatDate(c.validTo)}
                </li>
                <li className="flex gap-2.5">
                  <Users className="mt-0.5 size-4.5 shrink-0 text-teal" aria-hidden />
                  {c.dailyCapacity} suất mỗi ngày khởi hành
                </li>
                <li className="flex gap-2.5">
                  <ShieldCheck className="mt-0.5 size-4.5 shrink-0 text-success" aria-hidden />
                  {cancellationSummary(c.cancellationPolicy, settings)}
                </li>
              </ul>
            </div>
          </aside>
        </div>
      </div>
      <MobileBookingBar price={`Từ ${formatVND(c.pricePerAdult)}`} sub="/ người lớn, chưa gồm thuế, phí" cta="Đặt combo" onClick={goBook} />
    </>
  );
}
