import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { BedDouble, Bus, CalendarRange, Ship, ShieldCheck, Sparkles, Ticket, Users } from 'lucide-react';
import { db } from '@/database/db';
import { useLive, useSettings } from '@/hooks/useData';
import { useCatalog } from '@/hooks/useCatalog';
import { Seo, breadcrumbLd, siteUrl } from '@/components/seo/Seo';
import { Checkbox } from '@/components/ui/form';
import { FaqAccordion } from '@/components/ui/primitives';
import { Button } from '@/components/ui/button';
import { PageSkeleton } from '@/components/ui/PageSkeleton';
import { Gallery } from '@/features/detail/Gallery';
import { Checklist, DetailHeading, MobileBookingBar, Note, NotFoundDetail, PriceLines, ReadMore, Section, SectionNav, checkoutHref } from '@/features/detail/parts';
import { ReviewsBlock } from '@/features/detail/Reviews';
import { ItineraryTimeline } from '@/features/detail/Itinerary';
import { useQuote } from '@/features/detail/useQuote';
import { CriteriaBar, useCriteria } from '@/features/listing/CriteriaBar';
import { comboAvailability } from '@/services/inventoryService';
import { comboRetail } from '@/services/comboService';
import { cancellationSummary, comboSurchargeApplies } from '@/services/pricing';
import { COMBO_AUDIENCE_LABEL } from '@/constants/labels';
import { absolutePhotoUrl } from '@/data/photos';
import type { Combo, ComboComponent } from '@/types/models';
import { addDays, formatDate, todayISO } from '@/utils/date';
import { cn, formatVND } from '@/utils/format';

const KIND_ICON: Record<ComboComponent['kind'], typeof Ship> = { stay: BedDouble, cruise: Ship, activity: Ticket, transfer: Bus };
const KIND_LABEL: Record<ComboComponent['kind'], string> = { stay: 'Lưu trú', cruise: 'Du thuyền', activity: 'Vé & tour', transfer: 'Xe đưa đón' };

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

  const link = (comp: ComboComponent): string | null => {
    if (comp.kind === 'stay' || comp.kind === 'cruise') {
      const u = cat.units.find((x) => x.id === comp.refId);
      const p = u && cat.properties.find((x) => x.id === u.parentId);
      if (p) return `${p.vertical === 'villa' ? '/villa' : '/khach-san'}/${p.slug}`;
      const cr = cat.cruises.find((x) => x.id === (u?.parentId ?? cat.packages.find((k) => k.id === comp.refId)?.parentId));
      if (cr) return `/du-thuyen/${cr.slug}`;
    }
    const pkg = cat.packages.find((k) => k.id === comp.refId);
    if (pkg) {
      const a = cat.activities.find((x) => x.id === pkg.parentId);
      if (a) return `/tour/${a.slug}`;
      const cr = cat.cruises.find((x) => x.id === pkg.parentId);
      if (cr) return `/du-thuyen/${cr.slug}`;
    }
    if (comp.kind === 'transfer') return '/xe-dua-don';
    return null;
  };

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
  const nav = [
    { id: 'tong-quan', label: 'Tổng quan' },
    { id: 'dich-vu', label: 'Dịch vụ & giá lẻ' },
    { id: 'lich-trinh', label: 'Lịch trình' },
    { id: 'dat-combo', label: 'Đặt combo' },
    { id: 'dieu-kien', label: 'Điều kiện' },
    { id: 'danh-gia', label: 'Đánh giá' },
    ...(c.faq.length ? [{ id: 'hoi-dap', label: 'Hỏi đáp' }] : []),
  ];

  return (
    <>
      <Seo title={c.seo?.title ?? c.name} description={c.seo?.description ?? c.shortDescription} image={absolutePhotoUrl(c.images[0]?.src)} canonical={`/combo/${c.slug}`} jsonLd={[ld, breadcrumbLd([{ name: 'Trang chủ', path: '/' }, { name: 'Combo', path: '/combo' }, { name: c.name, path: `/combo/${c.slug}` }])]} />
      <div className="container-page pb-28 lg:pb-16">
        <DetailHeading
          crumbs={[{ label: 'Trang chủ', to: '/' }, { label: 'Combo', to: '/combo' }, { label: c.name }]}
          eyebrow={`Combo ${c.days} ngày ${c.nights} đêm · ${c.audiences.map((x) => COMBO_AUDIENCE_LABEL[x]).join(', ')}`}
          title={c.name}
          rating={{ value: c.ratingAvg, count: c.ratingCount }}
          address={c.address}
          fav={{ kind: 'combo', id: c.id }}
        />
        <div className="mt-5 sm:mt-7">
          <Gallery images={c.images} name={c.name} />
        </div>

        <div className="mt-4 lg:mt-8 lg:grid lg:grid-cols-12 lg:gap-12">
          <div className="min-w-0 lg:col-span-8">
            <SectionNav items={nav} />
            <Section id="tong-quan" title="Tổng quan">
              <p className="text-[17px] leading-relaxed text-navy">{c.shortDescription}</p>
              {c.highlights.length > 0 && <Checklist items={c.highlights} className="mt-5" />}
              <div className="mt-6">
                <ReadMore text={c.description} />
              </div>
            </Section>

            <Section id="dich-vu" title="Dịch vụ trong combo">
              <ul className="divide-y divide-line rounded-card border border-line">
                {c.components.map((comp, i) => {
                  const I = KIND_ICON[comp.kind];
                  const href = link(comp);
                  const line = retail?.lines[i];
                  return (
                    <li key={comp.refId + i} className="flex gap-4 p-4 sm:p-5">
                      <span className="grid size-11 shrink-0 place-items-center rounded-full bg-mist text-teal">
                        <I className="size-5" aria-hidden />
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-[12px] font-medium uppercase tracking-[0.08em] text-teal">{KIND_LABEL[comp.kind]}</p>
                        <p className="font-semibold text-navy">
                          {href ? (
                            <Link to={href} className="hover:underline">
                              {comp.label}
                            </Link>
                          ) : (
                            comp.label
                          )}
                        </p>
                        <p className="text-[14px] text-muted">{comp.detail}</p>
                      </div>
                      {line && line.amount > 0 && (
                        <div className="hidden shrink-0 text-right sm:block">
                          <p className="text-[14.5px] tabular-nums text-ink">{formatVND(line.amount)}</p>
                          <p className="max-w-[200px] text-[12px] text-subtle">{line.detail}</p>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
              {retail && retail.complete && (
                <div className="mt-5 grid gap-4 rounded-card bg-ivory p-5 sm:grid-cols-3 sm:items-center">
                  <div>
                    <p className="text-[13px] text-muted">Đặt lẻ cho {retail.party} người lớn</p>
                    <p className={cn('text-[18px] tabular-nums', retail.saving > 0 ? 'text-muted line-through' : 'font-semibold text-navy')}>{formatVND(retail.retail)}</p>
                  </div>
                  <div>
                    <p className="text-[13px] text-muted">Giá combo cho {retail.party} người lớn</p>
                    <p className="text-[18px] font-bold tabular-nums text-navy">{formatVND(retail.comboTotal)}</p>
                  </div>
                  {retail.saving > 0 ? (
                    <div className="rounded-[12px] bg-success-50 px-4 py-3">
                      <p className="text-[13px] font-medium text-success">Tiết kiệm {retail.percent}%</p>
                      <p className="text-[18px] font-bold tabular-nums text-success">{formatVND(retail.saving)}</p>
                    </div>
                  ) : (
                    <p className="text-[13.5px] text-muted">Giá combo tương đương đặt lẻ, đổi lại được giữ chỗ trọn gói và một đầu mối hỗ trợ.</p>
                  )}
                  <p className="text-[12.5px] text-subtle sm:col-span-3">So sánh theo giá ngày thường hiện đang mở bán của từng dịch vụ trên Booking Hạ Long, chưa gồm thuế và phí ở cả hai bên. Giá lẻ thực tế thay đổi theo ngày.</p>
                </div>
              )}
            </Section>

            <Section id="lich-trinh" title="Lịch trình gợi ý">
              <ItineraryTimeline days={c.itinerary} />
            </Section>

            <Section id="dat-combo" title="Đặt combo">
              <CriteriaBar mode="date" dateLabel="Ngày khởi hành" className="mb-5" dayMeta={dayMeta} />
              {!date && <Note>Chọn ngày khởi hành để kiểm tra suất còn lại và xem tổng giá.</Note>}
              {dateError && <Note tone="warn">{dateError}</Note>}
              {date && !dateError && left != null && (
                <p className={cn('mb-4 text-[14px] font-medium', !enough ? 'text-danger' : left <= 6 ? 'text-promo' : 'text-success')}>
                  {left === 0 ? 'Đã hết suất cho ngày này' : !enough ? `Chỉ còn ${left} suất, không đủ cho ${seats} khách` : left <= 6 ? `Chỉ còn ${left} suất cho ngày ${formatDate(date)}` : `Còn suất cho ngày ${formatDate(date)}`}
                </p>
              )}
              {c.upgrades.length > 0 && (
                <fieldset className="mt-2">
                  <legend className="mb-3 flex items-center gap-2 font-semibold text-navy">
                    <Sparkles className="size-4 text-gold-700" aria-hidden />
                    Nâng cấp tuỳ chọn
                  </legend>
                  <div className="grid gap-3 sm:grid-cols-2">
                    {c.upgrades.map((u) => (
                      <Checkbox
                        key={u.id}
                        checked={upgrades.includes(u.id)}
                        onChange={(v) => setUpgrades((s) => (v ? [...s, u.id] : s.filter((x) => x !== u.id)))}
                        label={`${u.label} · +${formatVND(u.pricePerPerson)}/khách`}
                        description={u.description}
                        className="rounded-card border border-line p-4"
                      />
                    ))}
                  </div>
                </fieldset>
              )}
              {quote && (
                <div className="mt-5 rounded-card border border-line p-5">
                  <PriceLines breakdown={quote.breakdown} />
                  <Button block size="lg" className="mt-4" onClick={() => req && navigate(checkoutHref({ request: req, addons: [], seenTotal: quote.breakdown.total }))}>
                    Đặt combo · {formatVND(quote.breakdown.total)}
                  </Button>
                  <p className="mt-2 text-center text-[12.5px] text-muted">Đặt cọc {Math.round(quote.depositRate * 100)}% hoặc thanh toán toàn bộ ở bước sau</p>
                </div>
              )}
              {error && <p className="mt-4 text-[14px] text-danger">{error}</p>}
            </Section>

            <Section id="dieu-kien" title="Bao gồm và điều kiện">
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
              <div className="mt-8">
                <h3 className="mb-3 font-semibold text-navy">Phụ thu và lưu ý</h3>
                <Checklist items={[`Khởi hành thứ 6, thứ 7 hoặc ngày lễ: phụ thu ${formatVND(c.weekendSurcharge)} mỗi người lớn`, ...c.surchargeNotes, `${cancellationSummary(c.cancellationPolicy, settings)} ngày khởi hành`]} />
              </div>
            </Section>

            <Section id="danh-gia" title="Đánh giá của khách">
              <ReviewsBlock serviceId={c.id} />
            </Section>

            {c.faq.length > 0 && (
              <Section id="hoi-dap" title="Câu hỏi thường gặp">
                <FaqAccordion items={c.faq} />
              </Section>
            )}
          </div>

          <aside className="hidden lg:col-span-4 lg:block">
            <div className="sticky top-28 rounded-card border border-line bg-white p-6 shadow-soft">
              {retail && retail.saving > 0 && <p className="mb-2 inline-flex rounded-full bg-success-50 px-3 py-1 text-[13px] font-semibold text-success">Tiết kiệm {retail.percent}% so với đặt lẻ</p>}
              <p className="text-[13px] text-muted">Giá từ</p>
              <p className="text-[26px] font-bold text-navy tabular-nums">
                {formatVND(c.pricePerAdult)}
                <span className="ml-1 text-[14px] font-normal text-muted">/ người lớn</span>
              </p>
              <p className="text-[12.5px] text-subtle">Trẻ 5–11 tuổi {formatVND(c.pricePerChild)} · chưa gồm thuế, phí</p>
              <CriteriaBar mode="date" dateLabel="Ngày khởi hành" stacked className="mt-5" dayMeta={dayMeta} />
              <Button block size="lg" className="mt-4" onClick={goBook}>
                Đặt combo
              </Button>
              <ul className="mt-5 space-y-2.5 text-[14px]">
                <li className="flex gap-2.5">
                  <CalendarRange className="size-4.5 shrink-0 text-teal" aria-hidden />
                  Khởi hành {formatDate(c.validFrom)} – {formatDate(c.validTo)}
                </li>
                <li className="flex gap-2.5">
                  <Users className="size-4.5 shrink-0 text-teal" aria-hidden />
                  {c.dailyCapacity} suất mỗi ngày khởi hành
                </li>
                <li className="flex gap-2.5">
                  <ShieldCheck className="size-4.5 shrink-0 text-success" aria-hidden />
                  {cancellationSummary(c.cancellationPolicy, settings)}
                </li>
              </ul>
            </div>
          </aside>
        </div>
      </div>
      <MobileBookingBar price={`Từ ${formatVND(c.pricePerAdult)}`} sub="/ người lớn · chưa gồm thuế, phí" cta="Đặt combo" onClick={goBook} />
    </>
  );
}
