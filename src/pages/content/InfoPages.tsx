import { Suspense, lazy, useMemo, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ArrowRight, Clock, Mail, MapPin, MessageCircle, Phone, Search, Ticket } from 'lucide-react';
import { db } from '@/database/db';
import { useCms, useLive } from '@/hooks/useData';
import { useCatalog } from '@/hooks/useCatalog';
import { Seo, breadcrumbLd } from '@/components/seo/Seo';
import { Img } from '@/components/media/Img';
import { Markdown } from '@/components/content/Markdown';
import { OfferCard, CouponCode } from '@/components/content/OfferCard';
import { LeadForm, LEAD_TOPICS } from '@/components/forms/LeadForm';
import { ProductCard, type CardItem } from '@/components/product/ProductCard';
import { Breadcrumb, EmptyState, FaqAccordion } from '@/components/ui/primitives';
import { Button } from '@/components/ui/button';
import { PageSkeleton } from '@/components/ui/PageSkeleton';
import { NotFoundDetail } from '@/features/detail/parts';
import type { CmsShape } from '@/data/defaults';
import { formatDate, todayISO } from '@/utils/date';
import { cn, slugify } from '@/utils/format';

const MultiMapView = lazy(() => import('@/features/detail/MapView').then((m) => ({ default: m.MultiMapView })));

function LazyMap({ points }: { points: { lat: number; lng: number; label: string }[] }) {
  return (
    <Suspense fallback={<div className="skeleton size-full" />}>
      <MultiMapView points={points} />
    </Suspense>
  );
}

/* ============================== LIÊN HỆ ============================== */
const TOPIC_SLUG: Record<string, string> = {
  'lich-trinh': LEAD_TOPICS[0],
  'du-thuyen': 'Du thuyền',
  'khach-san': 'Khách sạn / villa',
  tour: 'Tour & vé',
  'xe-dua-don': 'Xe đưa đón',
  doan: 'Đoàn công ty / sự kiện',
  'don-hang': 'Hỗ trợ đơn hàng',
  'hop-tac': 'Hợp tác',
};

export function ContactPage() {
  const contact = useCms('contact');
  const [params] = useSearchParams();
  const topic = TOPIC_SLUG[params.get('chu-de') ?? ''];
  const channels = [
    { icon: Phone, label: 'Hotline', value: contact.hotlineDisplay, href: `tel:${contact.hotline}` },
    { icon: MessageCircle, label: 'Zalo', value: contact.zalo, href: contact.zalo ? `https://zalo.me/${contact.zalo}` : '' },
    { icon: Mail, label: 'Email', value: contact.email, href: `mailto:${contact.email}` },
  ].filter((c) => c.value);
  return (
    <>
      <Seo
        title="Liên hệ Booking Hạ Long"
        description={`Hotline ${contact.hotlineDisplay} · ${contact.workingHours}. Gửi yêu cầu tư vấn du thuyền, khách sạn, tour Hạ Long.`}
        jsonLd={[
          breadcrumbLd([{ name: 'Trang chủ', path: '/' }, { name: 'Liên hệ', path: '/lien-he' }]),
          { '@context': 'https://schema.org', '@type': 'TravelAgency', name: 'Booking Hạ Long', telephone: contact.hotline, email: contact.email, address: { '@type': 'PostalAddress', streetAddress: contact.address, addressCountry: 'VN' }, geo: { '@type': 'GeoCoordinates', latitude: contact.mapLat, longitude: contact.mapLng } },
        ]}
      />
      <div className="container-page pb-20 pt-6 sm:pt-10">
        <Breadcrumb items={[{ label: 'Trang chủ', to: '/' }, { label: 'Liên hệ' }]} />
        <div className="mt-4 grid gap-10 lg:grid-cols-[1fr_1.15fr] lg:gap-16">
          <div>
            <h1 className="text-h1">Chúng tôi luôn sẵn lòng</h1>
            <p className="mt-3 max-w-md text-[16px] leading-relaxed text-muted">Hỏi về lịch trình, đặt đoàn hay cần hỗ trợ đơn hàng – để lại lời nhắn hoặc gọi trực tiếp cho tư vấn viên.</p>
            <ul className="mt-8 space-y-3">
              {channels.map((c) => (
                <li key={c.label}>
                  <a href={c.href} target={c.href.startsWith('http') ? '_blank' : undefined} rel="noopener noreferrer" className="flex items-center gap-4 rounded-card border border-line bg-white p-4 transition hover:border-line-strong hover:shadow-soft">
                    <span className="grid size-11 shrink-0 place-items-center rounded-full bg-mist text-teal">
                      <c.icon className="size-5" aria-hidden />
                    </span>
                    <span>
                      <span className="block text-[13px] text-muted">{c.label}</span>
                      <span className="block text-[16px] font-semibold text-navy">{c.value}</span>
                    </span>
                  </a>
                </li>
              ))}
            </ul>
            <dl className="mt-6 space-y-3 text-[15px]">
              <div className="flex gap-3">
                <dt>
                  <Clock className="mt-0.5 size-5 text-muted" aria-label="Giờ làm việc" />
                </dt>
                <dd>{contact.workingHours}</dd>
              </div>
              <div className="flex gap-3">
                <dt>
                  <MapPin className="mt-0.5 size-5 text-muted" aria-label="Địa chỉ" />
                </dt>
                <dd>{contact.address}</dd>
              </div>
            </dl>
            <p className="mt-6 text-[14px] text-muted">
              Cần tra cứu đơn?{' '}
              <Link to="/tra-cuu-don-hang" className="font-semibold text-teal hover:underline">
                Tra cứu bằng mã đơn
              </Link>
            </p>
          </div>
          <div className="rounded-banner border border-line bg-white p-5 shadow-soft sm:p-8">
            <h2 className="text-h3">Gửi lời nhắn</h2>
            <p className="mt-1 text-[14.5px] text-muted">Tư vấn viên phản hồi trong giờ làm việc, thường trong vòng 2 giờ.</p>
            <div className="mt-6">
              <LeadForm key={topic ?? ''} source="contact" defaultTopic={topic} />
            </div>
          </div>
        </div>
        <div className="mt-14 h-[360px] overflow-hidden rounded-banner border border-line">
          <LazyMap points={[{ lat: contact.mapLat, lng: contact.mapLng, label: 'Booking Hạ Long' }]} />
        </div>
      </div>
    </>
  );
}

/* ============================== CHÍNH SÁCH ============================== */
const POLICY_SLUG: Record<string, keyof CmsShape['policies']> = { 'bao-mat': 'privacy', 'dieu-khoan': 'terms', 'thanh-toan': 'payment', 'huy-doi': 'cancellation' };

export function PolicyPage() {
  const { slug = '' } = useParams();
  const policies = useCms('policies');
  const key = POLICY_SLUG[slug];
  if (!key) return <NotFoundDetail what="Chính sách" back={{ to: '/ho-tro', label: 'Về trung tâm hỗ trợ' }} />;
  const doc = policies[key];
  return (
    <>
      <Seo title={doc.title} description={`${doc.title} của Booking Hạ Long, cập nhật ${formatDate(doc.updated)}.`} jsonLd={breadcrumbLd([{ name: 'Trang chủ', path: '/' }, { name: doc.title, path: `/chinh-sach/${slug}` }])} />
      <div className="container-page pb-20 pt-6 sm:pt-10">
        <Breadcrumb items={[{ label: 'Trang chủ', to: '/' }, { label: 'Hỗ trợ', to: '/ho-tro' }, { label: doc.title }]} />
        <div className="mt-6 grid gap-10 lg:grid-cols-[240px_minmax(0,760px)] lg:gap-16">
          <nav aria-label="Các chính sách" className="lg:sticky lg:top-28 lg:self-start">
            <ul className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 lg:mx-0 lg:flex-col lg:gap-1 lg:px-0">
              {Object.entries(POLICY_SLUG).map(([s, k]) => (
                <li key={s} className="shrink-0">
                  <Link to={`/chinh-sach/${s}`} aria-current={s === slug ? 'page' : undefined} className={cn('block rounded-button px-4 py-2.5 text-[14.5px] font-medium', s === slug ? 'bg-mist text-teal' : 'text-navy hover:bg-ivory')}>
                    {policies[k].title}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <article>
            <h1 className="text-h1">{doc.title}</h1>
            <p className="mt-2 text-[14px] text-muted">Cập nhật {formatDate(doc.updated)}</p>
            <Markdown source={doc.body} className="prose-hl mt-8" />
            <p className="mt-10 rounded-card bg-ivory p-5 text-[14.5px] text-muted">
              Có thắc mắc về chính sách?{' '}
              <Link to="/lien-he?chu-de=don-hang" className="font-semibold text-teal hover:underline">
                Liên hệ chúng tôi
              </Link>
            </p>
          </article>
        </div>
      </div>
    </>
  );
}

/* ============================== KHUYẾN MÃI ============================== */
function usePromotions() {
  return useLive(async () => (await db.promotions.toArray()).filter((p) => p.active).sort((a, b) => a.sortOrder - b.sortOrder), []);
}

export function PromotionsPage() {
  const promos = usePromotions();
  const coupons = useLive(async () => (await db.coupons.toArray()).filter((c) => c.active && c.public), []);
  if (!promos) return <PageSkeleton />;
  const today = todayISO();
  const live = promos.filter((p) => p.startDate <= today && p.endDate >= today);
  const upcoming = promos.filter((p) => p.startDate > today);
  const codes = (coupons ?? []).filter((c) => c.startDate <= today && c.endDate >= today && c.usedCount < c.usageLimit && !live.some((p) => p.couponCode === c.code));
  return (
    <>
      <Seo title="Ưu đãi du thuyền, khách sạn Hạ Long" description="Chương trình ưu đãi và mã giảm giá đang áp dụng cho du thuyền, khách sạn, combo và tour Hạ Long." jsonLd={breadcrumbLd([{ name: 'Trang chủ', path: '/' }, { name: 'Khuyến mãi', path: '/khuyen-mai' }])} />
      <div className="container-wide pb-20 pt-6 sm:pt-10">
        <Breadcrumb items={[{ label: 'Trang chủ', to: '/' }, { label: 'Khuyến mãi' }]} />
        <h1 className="text-h1 mt-3">Ưu đãi đang áp dụng</h1>
        <p className="mt-2 max-w-2xl text-[15.5px] text-muted">Nhập mã ở bước thanh toán. Điều kiện cụ thể ghi trong từng chương trình, giá giảm được tính lại trước khi bạn xác nhận.</p>
        {live.length === 0 ? (
          <EmptyState className="mt-8" title="Hiện chưa có chương trình nào" description="Quay lại sau hoặc đăng ký nhận tin để không bỏ lỡ ưu đãi theo mùa." />
        ) : (
          <div className="mt-8 grid gap-4 lg:grid-cols-12 lg:gap-6">
            {live.map((p, i) => (
              <OfferCard key={p.id} p={p} featured={i === 0} />
            ))}
          </div>
        )}
        {codes.length > 0 && (
          <section className="mt-14" aria-labelledby="codes-title">
            <h2 id="codes-title" className="text-h3">
              Mã giảm giá khác
            </h2>
            <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {codes.map((c) => (
                <li key={c.id} className="flex flex-col rounded-card border border-line bg-white p-5">
                  <Ticket className="size-6 text-gold-700" aria-hidden />
                  <p className="mt-3 text-[16.5px] font-semibold text-navy">{c.name}</p>
                  <p className="mt-1 flex-1 text-[14px] text-muted">{c.description}</p>
                  <div className="mt-4 flex items-center justify-between gap-3">
                    <CouponCode code={c.code} />
                    <span className="text-[12.5px] text-muted">HSD {formatDate(c.endDate)}</span>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}
        {upcoming.length > 0 && (
          <section className="mt-14" aria-labelledby="up-title">
            <h2 id="up-title" className="text-h3">
              Sắp diễn ra
            </h2>
            <ul className="mt-5 space-y-2 text-[15px]">
              {upcoming.map((p) => (
                <li key={p.id}>
                  {p.title} · từ {formatDate(p.startDate)}
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </>
  );
}

export function PromotionDetailPage() {
  const { slug = '' } = useParams();
  const promos = usePromotions();
  const cat = useCatalog();
  if (!promos) return <PageSkeleton />;
  const p = promos.find((x) => x.slug === slug);
  if (!p) return <NotFoundDetail what="Chương trình ưu đãi" back={{ to: '/khuyen-mai', label: 'Xem ưu đãi khác' }} />;
  const today = todayISO();
  const ended = p.endDate < today;
  const notYet = p.startDate > today;
  // Ưu đãi chỉ cho một loại du thuyền (vd. ngủ đêm) – lấy theo bộ lọc trong đường dẫn CTA
  const cruiseType = new URLSearchParams(p.ctaLink.split('?')[1] ?? '').get('loai');
  const items: CardItem[] = [
    ...(p.verticals.includes('cruise') ? cat.cruises.filter((c) => !cruiseType || c.type === cruiseType).map((item) => ({ kind: 'cruise' as const, item })) : []),
    ...(p.verticals.includes('hotel') || p.verticals.includes('villa') ? cat.properties.filter((x) => p.verticals.includes(x.vertical)).map((item) => ({ kind: 'stay' as const, item })) : []),
    ...(p.verticals.includes('combo') ? cat.combos.map((item) => ({ kind: 'combo' as const, item })) : []),
    ...(p.verticals.includes('tour') ? cat.activities.map((item) => ({ kind: 'activity' as const, item })) : []),
  ]
    .sort((a, b) => Number(b.item.featured) - Number(a.item.featured) || b.item.ratingAvg - a.item.ratingAvg)
    .slice(0, 8);
  return (
    <>
      <Seo title={p.title} description={p.subtitle} jsonLd={breadcrumbLd([{ name: 'Trang chủ', path: '/' }, { name: 'Khuyến mãi', path: '/khuyen-mai' }, { name: p.title, path: `/khuyen-mai/${p.slug}` }])} />
      <div className="container-wide pb-20 pt-6 sm:pt-10">
        <Breadcrumb items={[{ label: 'Trang chủ', to: '/' }, { label: 'Khuyến mãi', to: '/khuyen-mai' }, { label: p.title }]} />
        <section className="relative isolate mt-5 overflow-hidden rounded-banner bg-navy">
          <Img src={p.image.src} alt="" priority sizes="100vw" className="absolute inset-0 -z-10 size-full opacity-60" />
          <div className="absolute inset-0 -z-10 bg-gradient-to-r from-navy via-navy/80 to-navy/20" />
          <div className="max-w-2xl p-6 sm:p-12">
            <p className="text-[12.5px] font-semibold uppercase tracking-[0.14em] text-gold">
              {formatDate(p.startDate)} – {formatDate(p.endDate)}
            </p>
            <h1 className="mt-3 font-serif font-medium text-[32px] leading-tight text-white sm:text-[44px]">{p.title}</h1>
            <p className="mt-3 text-[16.5px] text-white/85">{p.subtitle}</p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              {p.couponCode && !ended && <CouponCode code={p.couponCode} light />}
              {!ended && (
                <Button asChild variant="light">
                  <Link to={p.ctaLink}>{p.ctaLabel}</Link>
                </Button>
              )}
            </div>
            {(ended || notYet) && <p className="mt-4 inline-block rounded-full bg-white/15 px-3 py-1 text-[13.5px] text-white">{ended ? 'Chương trình đã kết thúc' : `Bắt đầu từ ${formatDate(p.startDate)}`}</p>}
          </div>
        </section>
        <div className="mt-10 grid gap-10 lg:grid-cols-[1.3fr_1fr]">
          <div>
            <h2 className="text-h3">Chi tiết chương trình</h2>
            <p className="mt-3 text-[16px] leading-relaxed">{p.description}</p>
          </div>
          <div className="rounded-card bg-ivory p-6">
            <h2 className="text-[17px] font-semibold text-navy">Điều kiện áp dụng</h2>
            <ul className="mt-3 list-disc space-y-2 pl-5 text-[15px] marker:text-gold">
              {p.terms.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          </div>
        </div>
        {items.length > 0 && !ended && (
          <section className="mt-14" aria-labelledby="pm-items">
            <h2 id="pm-items" className="text-h3">
              Gợi ý áp dụng ưu đãi
            </h2>
            <ul className="mt-6 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
              {items.map((r) => (
                <li key={r.item.id}>
                  <ProductCard data={r} cat={cat} />
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </>
  );
}

/* ============================== HỖ TRỢ ============================== */
export function HelpPage() {
  const faq = useCms('faq');
  const contact = useCms('contact');
  const [q, setQ] = useState('');
  const groups = useMemo(() => {
    const needle = slugify(q);
    const rows = faq.filter((f) => !needle || slugify(`${f.q} ${f.a}`).includes(needle));
    const map = new Map<string, typeof rows>();
    for (const r of rows) map.set(r.group, [...(map.get(r.group) ?? []), r]);
    return [...map.entries()];
  }, [faq, q]);
  const quick = [
    { to: '/tra-cuu-don-hang', title: 'Tra cứu đơn hàng', text: 'Xem trạng thái, voucher, thanh toán' },
    { to: '/chinh-sach/huy-doi', title: 'Huỷ & đổi lịch', text: 'Mức hoàn tiền theo từng chính sách' },
    { to: '/chinh-sach/thanh-toan', title: 'Thanh toán', text: 'Phương thức, đặt cọc, hoá đơn' },
    { to: '/lien-he?chu-de=don-hang', title: 'Gửi yêu cầu hỗ trợ', text: `Hoặc gọi ${contact.hotlineDisplay}` },
  ];
  return (
    <>
      <Seo
        title="Trung tâm hỗ trợ"
        description="Câu hỏi thường gặp về đặt du thuyền, khách sạn, thanh toán, huỷ đổi tại Booking Hạ Long."
        jsonLd={[breadcrumbLd([{ name: 'Trang chủ', path: '/' }, { name: 'Hỗ trợ', path: '/ho-tro' }]), { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) }]}
      />
      <section className="bg-mist">
        <div className="container-page pb-12 pt-6 sm:pb-16 sm:pt-10">
          <Breadcrumb items={[{ label: 'Trang chủ', to: '/' }, { label: 'Hỗ trợ' }]} />
          <h1 className="text-h1 mt-4">Chúng tôi có thể giúp gì?</h1>
          <label className="relative mt-6 block max-w-xl">
            <span className="sr-only">Tìm câu hỏi</span>
            <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted" aria-hidden />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Ví dụ: huỷ đơn, trẻ em, thanh toán…" className="h-14 w-full rounded-input border border-line bg-white pl-12 pr-4 text-[16px] shadow-soft focus:border-teal focus:outline-none focus:ring-2 focus:ring-teal/20" />
          </label>
        </div>
      </section>
      <div className="container-page pb-20 pt-10">
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {quick.map((x) => (
            <li key={x.to}>
              <Link to={x.to} className="group flex h-full flex-col rounded-card border border-line bg-white p-5 transition hover:border-line-strong hover:shadow-soft">
                <span className="text-[16px] font-semibold text-navy">{x.title}</span>
                <span className="mt-1 flex-1 text-[14px] text-muted">{x.text}</span>
                <ArrowRight className="mt-3 size-4 text-teal transition-transform group-hover:translate-x-0.5" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
        <div className="mt-12 space-y-10">
          {groups.length === 0 ? (
            <EmptyState title="Không tìm thấy câu hỏi phù hợp" description="Thử từ khoá khác hoặc gửi câu hỏi cho chúng tôi." action={<Button asChild variant="outline"><Link to="/lien-he?chu-de=don-hang">Gửi câu hỏi</Link></Button>} />
          ) : (
            groups.map(([g, rows]) => (
              <section key={g} className="grid gap-4 lg:grid-cols-[240px_1fr] lg:gap-12">
                <h2 className="text-h3">{g}</h2>
                <FaqAccordion items={rows.map((r) => ({ q: r.q, a: r.a }))} />
              </section>
            ))
          )}
        </div>
      </div>
    </>
  );
}
