import { Suspense, lazy, useMemo, useRef, useState, type FormEvent } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { ArrowRight, CalendarSync, ClipboardList, Clock, CreditCard, ExternalLink, Mail, MapPin, MessageCircle, MessageSquareText, Phone, Search, X } from 'lucide-react';
import '@/styles/info.css';
import { db } from '@/database/db';
import { useCms, useLive } from '@/hooks/useData';
import { useCatalog } from '@/hooks/useCatalog';
import { Seo, breadcrumbLd } from '@/components/seo/Seo';
import { Markdown } from '@/components/content/Markdown';
import { OfferCard, OfferTitle, CouponCode } from '@/components/content/OfferCard';
import { LeadForm, LEAD_TOPICS } from '@/components/forms/LeadForm';
import { ProductCard, type CardItem } from '@/components/product/ProductCard';
import { Breadcrumb, EmptyState, FaqAccordion } from '@/components/ui/primitives';
import { Button } from '@/components/ui/button';
import { PageSkeleton } from '@/components/ui/PageSkeleton';
import { NotFoundDetail } from '@/features/detail/parts';
import { Heading, MoreLink } from '@/features/home/parts';
import { BAY_SOURCE, BayCanvas } from '@/features/scene/BayCanvas';
import { PageHero } from '@/features/scene/PageHero';
import { bayPoint } from '@/features/scene/bayGeo';
import { useScene3D } from '@/features/scene/scene3d';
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

/** Vị trí văn phòng trên bản đồ vịnh 3D; ngoài vùng bản đồ hoặc máy không chạy 3D thì dùng bản đồ đường phố. */
function OfficeMap({ lat, lng }: { lat: number; lng: number }) {
  const { on } = useScene3D();
  const pin = useMemo(() => {
    const at = bayPoint({ lat, lng });
    return at && { name: 'Booking Hạ Long', at };
  }, [lat, lng]);
  const bay = on && pin;
  return (
    <div className="contact-map home-map">
      <div className="home-map-view">{bay ? <BayCanvas route={null} at={bay.at} pin={bay} /> : <LazyMap points={[{ lat, lng, label: 'Booking Hạ Long' }]} />}</div>
      {bay && <p className="home-map-source">{BAY_SOURCE}</p>}
    </div>
  );
}

export function ContactPage() {
  const contact = useCms('contact');
  const [params] = useSearchParams();
  const topic = TOPIC_SLUG[params.get('chu-de') ?? ''];
  const ways = [
    { icon: Phone, label: 'Gọi hotline', value: contact.hotlineDisplay, href: `tel:${contact.hotline}` },
    { icon: MessageCircle, label: 'Nhắn Zalo', value: contact.zalo === contact.hotline ? contact.hotlineDisplay : contact.zalo, href: `https://zalo.me/${contact.zalo}` },
  ].filter((c) => c.value);
  const info = [
    { icon: Mail, label: 'Email', value: contact.email, href: `mailto:${contact.email}` },
    { icon: Clock, label: 'Giờ làm việc', value: contact.workingHours },
    { icon: MapPin, label: 'Địa chỉ', value: contact.address },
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
      <div className="contact-open">
        <PageHero
          className="contact-hero"
          photo="cable-car-view"
          crumbs={[{ label: 'Trang chủ', to: '/' }, { label: 'Liên hệ' }]}
          title="Chúng tôi luôn sẵn lòng"
          intro="Hỏi về lịch trình, đặt đoàn hay cần hỗ trợ đơn hàng: để lại lời nhắn hoặc gọi trực tiếp cho tư vấn viên."
        >
          <ul className="mt-7 grid gap-3 sm:flex sm:flex-wrap">
            {ways.map((c, i) => (
              <li key={c.label}>
                <a href={c.href} target={c.href.startsWith('http') ? '_blank' : undefined} rel="noopener noreferrer" className="contact-way" data-main={i === 0}>
                  <span className="grid size-12 shrink-0 place-items-center rounded-full bg-white/15">
                    <c.icon className="size-6" aria-hidden />
                  </span>
                  <span>
                    <span className="block text-[15px] text-white/90">{c.label}</span>
                    <span className="block text-[22px] font-bold leading-tight tabular">{c.value}</span>
                  </span>
                </a>
              </li>
            ))}
          </ul>
        </PageHero>
        <div className="contact-body container-wide">
          <section className="contact-form dock" aria-labelledby="contact-form-title">
            <h2 id="contact-form-title" className="font-serif text-[28px] font-medium">
              Gửi lời nhắn
            </h2>
            <p className="mt-2 text-[15px] text-muted">Tư vấn viên phản hồi trong giờ làm việc, thường trong vòng 2 giờ.</p>
            <div className="mt-6">
              <LeadForm key={topic ?? ''} source="contact" defaultTopic={topic} />
            </div>
          </section>
          <div className="contact-info pt-10 lg:pt-12">
            <dl className="grid gap-x-10 gap-y-6 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
              {info.map((c) => (
                <div key={c.label} className="flex gap-3.5 last:sm:col-span-full">
                  <c.icon className="mt-0.5 size-6 shrink-0 text-teal" strokeWidth={1.7} aria-hidden />
                  <div className="min-w-0">
                    <dt className="text-[15px] text-muted">{c.label}</dt>
                    <dd className="mt-0.5 break-words text-[17px] font-semibold text-navy">
                      {c.href ? (
                        <a href={c.href} className="hover:text-teal hover:underline">
                          {c.value}
                        </a>
                      ) : (
                        c.value
                      )}
                    </dd>
                  </div>
                </div>
              ))}
            </dl>
            <p className="mt-7 text-[16px] text-muted">
              Cần tra cứu đơn?{' '}
              <Link to="/tra-cuu-don-hang" className="inline-block py-2.5 font-semibold text-teal hover:underline">
                Tra cứu bằng mã đơn
              </Link>
            </p>
          </div>
        </div>
      </div>
      <section className="mt-16 lg:mt-24" aria-labelledby="office-title">
        <div className="container-wide mb-8">
          <Heading
            id="office-title"
            title="Đường đến Booking Hạ Long"
            subtitle={contact.address}
            action={
              <Button asChild variant="secondary" size="lg">
                <a href={`https://www.google.com/maps/dir/?api=1&destination=${contact.mapLat},${contact.mapLng}`} target="_blank" rel="noopener noreferrer">
                  Chỉ đường trên Google Maps <ExternalLink aria-hidden />
                </a>
              </Button>
            }
          />
        </div>
        <OfficeMap lat={contact.mapLat} lng={contact.mapLng} />
      </section>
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
      <div className="container-page pb-20 pt-6 sm:pt-10 lg:pb-28">
        <Breadcrumb items={[{ label: 'Trang chủ', to: '/' }, { label: 'Hỗ trợ', to: '/ho-tro' }, { label: doc.title }]} />
        <div className="mt-6 grid gap-9 lg:mt-10 lg:grid-cols-[250px_minmax(0,720px)] lg:gap-20">
          <nav aria-label="Các chính sách" className="lg:sticky lg:top-28 lg:self-start">
            <ul className="-mx-2 grid grid-cols-2 gap-1 lg:-mx-4 lg:grid-cols-1">
              {Object.entries(POLICY_SLUG).map(([s, k]) => (
                <li key={s}>
                  <Link to={`/chinh-sach/${s}`} aria-current={s === slug ? 'page' : undefined} className={cn('flex min-h-12 items-center rounded-button px-2 text-[15px] font-semibold sm:px-4 lg:text-[16px]', s === slug ? 'bg-mist text-teal' : 'text-navy hover:bg-mist/60')}>
                    {policies[k].title}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          <article>
            <h1 className="text-h1">{doc.title}</h1>
            <p className="mt-3 text-[15px] text-muted">Cập nhật {formatDate(doc.updated)}</p>
            <Markdown source={doc.body} className="prose-hl mt-9" />
            <p className="mt-12 border-t border-line pt-6 text-[16px] text-muted">
              Có thắc mắc về chính sách?{' '}
              <Link to="/lien-he?chu-de=don-hang" className="inline-block py-2.5 font-semibold text-teal hover:underline">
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
      <PageHero
        photo="bay-sunset-boat"
        position="50% 34%"
        crumbs={[{ label: 'Trang chủ', to: '/' }, { label: 'Khuyến mãi' }]}
        title="Ưu đãi đang áp dụng"
        intro="Nhập mã ở bước thanh toán. Điều kiện cụ thể ghi trong từng chương trình, giá giảm được tính lại trước khi bạn xác nhận."
      />
      <div className="container-wide pb-20 pt-8 sm:pt-12 lg:pb-28">
        {live.length === 0 ? (
          <EmptyState title="Hiện chưa có chương trình nào" description="Quay lại sau hoặc đăng ký nhận tin để không bỏ lỡ ưu đãi theo mùa." />
        ) : (
          <div className="offer-grid">
            {live.map((p, i) => (
              // Ô đầu tràn hàng, các ô sau đi theo cặp; dư một ô thì ô cuối cũng tràn hàng
              <OfferCard key={p.id} p={p} wide={i === 0 || (i === live.length - 1 && i % 2 === 1)} />
            ))}
          </div>
        )}
        {codes.length > 0 && (
          <section className="mt-16 lg:mt-24" aria-labelledby="codes-title">
            <h2 id="codes-title" className="text-h2">
              Mã giảm giá khác
            </h2>
            <ul className="mt-6 divide-y divide-line border-y border-line">
              {codes.map((c) => (
                <li key={c.id} className="flex flex-col gap-x-10 gap-y-4 py-6 sm:flex-row sm:items-center">
                  <div className="min-w-0 flex-1">
                    <p className="text-[18px] font-bold text-navy">{c.name}</p>
                    <p className="mt-1 text-[16px] text-muted">{c.description}</p>
                  </div>
                  <p className="text-[15px] text-muted">Áp dụng đến {formatDate(c.endDate)}</p>
                  <div className="shrink-0 sm:min-w-48 sm:text-right">
                    <CouponCode code={c.code} />
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}
        {upcoming.length > 0 && (
          <section className="mt-16 lg:mt-24" aria-labelledby="up-title">
            <h2 id="up-title" className="text-h2">
              Sắp diễn ra
            </h2>
            <ul className="mt-6 divide-y divide-line border-y border-line">
              {upcoming.map((p) => (
                <li key={p.id} className="flex flex-wrap items-baseline justify-between gap-x-10 gap-y-1 py-5">
                  <span className="text-[18px] font-bold text-navy">{p.title}</span>
                  <span className="text-[15px] text-muted">Từ {formatDate(p.startDate)}</span>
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
      <PageHero
        className="offer-hero"
        size="tall"
        photo={p.image.src}
        crumbs={[{ label: 'Trang chủ', to: '/' }, { label: 'Khuyến mãi', to: '/khuyen-mai' }, { label: p.title }]}
        title={<OfferTitle title={p.title} />}
        intro={p.subtitle}
        dock={
          <div className="dock offer-dock">
            {ended ? (
              <>
                <p className="text-[17px] font-bold text-navy">
                  Chương trình đã kết thúc <span className="block text-[15px] font-normal text-muted">Áp dụng đến {formatDate(p.endDate)}</span>
                </p>
                <Button asChild variant="secondary" size="lg">
                  <Link to="/khuyen-mai">Xem ưu đãi khác</Link>
                </Button>
              </>
            ) : (
              <>
                <dl className="grid gap-x-10 gap-y-4 sm:flex sm:items-center">
                  {p.couponCode && (
                    <div>
                      <dt>Mã ưu đãi</dt>
                      <dd>
                        <CouponCode code={p.couponCode} />
                      </dd>
                    </div>
                  )}
                  <div>
                    <dt>{notYet ? 'Chưa bắt đầu, áp dụng từ' : 'Thời gian áp dụng'}</dt>
                    <dd className="sm:flex sm:min-h-11 sm:items-center">
                      {formatDate(p.startDate)} – {formatDate(p.endDate)}
                    </dd>
                  </div>
                </dl>
                <Button asChild variant="cta" size="lg" className="text-[16px]">
                  <Link to={p.ctaLink}>
                    {p.ctaLabel} <ArrowRight aria-hidden />
                  </Link>
                </Button>
              </>
            )}
          </div>
        }
      />
      <div className="container-wide pb-20 pt-20 lg:pb-28 lg:pt-28">
        <div className="grid gap-x-20 gap-y-12 lg:grid-cols-2">
          <section aria-labelledby="pm-about">
            <h2 id="pm-about" className="text-h2">
              Chi tiết chương trình
            </h2>
            <p className="mt-5 max-w-[36em] text-[18px] leading-relaxed">{p.description}</p>
          </section>
          <section aria-labelledby="pm-terms">
            <h2 id="pm-terms" className="text-h2">
              Điều kiện áp dụng
            </h2>
            <ul className="mt-5 max-w-[36em] list-disc space-y-3 pl-5 text-[18px] leading-relaxed marker:text-teal">
              {p.terms.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          </section>
        </div>
        {items.length > 0 && !ended && (
          <section className="mt-20 lg:mt-28" aria-labelledby="pm-items">
            <Heading id="pm-items" title="Gợi ý áp dụng ưu đãi" action={<MoreLink to={p.ctaLink} label={p.ctaLabel} />} />
            <ul className="mt-8 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:mt-10 lg:grid-cols-4">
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
  const input = useRef<HTMLInputElement>(null);
  const results = useRef<HTMLDivElement>(null);
  const needle = slugify(q);
  const rows = useMemo(() => faq.filter((f) => !needle || slugify(`${f.q} ${f.a}`).includes(needle)), [faq, needle]);
  const groups = useMemo(() => {
    const map = new Map<string, typeof rows>();
    for (const r of rows) map.set(r.group, [...(map.get(r.group) ?? []), r]);
    return [...map.entries()];
  }, [rows]);
  const quick = [
    { to: '/tra-cuu-don-hang', icon: ClipboardList, title: 'Tra cứu đơn hàng', text: 'Xem trạng thái, voucher, thanh toán' },
    { to: '/chinh-sach/huy-doi', icon: CalendarSync, title: 'Huỷ & đổi lịch', text: 'Mức hoàn tiền theo từng chính sách' },
    { to: '/chinh-sach/thanh-toan', icon: CreditCard, title: 'Thanh toán', text: 'Phương thức, đặt cọc, hoá đơn' },
    { to: '/lien-he?chu-de=don-hang', icon: MessageSquareText, title: 'Gửi yêu cầu hỗ trợ', text: `Hoặc gọi ${contact.hotlineDisplay}` },
  ];
  const onSearch = (e: FormEvent) => {
    e.preventDefault();
    input.current?.blur();
    results.current?.scrollIntoView({ block: 'start' });
  };
  return (
    <>
      <Seo
        title="Trung tâm hỗ trợ"
        description="Câu hỏi thường gặp về đặt du thuyền, khách sạn, thanh toán, huỷ đổi tại Booking Hạ Long."
        jsonLd={[breadcrumbLd([{ name: 'Trang chủ', path: '/' }, { name: 'Hỗ trợ', path: '/ho-tro' }]), { '@context': 'https://schema.org', '@type': 'FAQPage', mainEntity: faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })) }]}
      />
      <PageHero
        size="short"
        photo="bay-golden"
        crumbs={[{ label: 'Trang chủ', to: '/' }, { label: 'Hỗ trợ' }]}
        title="Chúng tôi có thể giúp gì?"
        dock={
          <form role="search" onSubmit={onSearch} className="dock help-search">
            <label>
              <span className="sr-only">Tìm câu hỏi</span>
              <Search className="pointer-events-none absolute left-5 top-1/2 size-6 -translate-y-1/2 text-teal" aria-hidden />
              <input ref={input} value={q} onChange={(e) => setQ(e.target.value)} enterKeyHint="search" placeholder="Ví dụ: huỷ đơn, trẻ em, thanh toán…" />
            </label>
            {q && (
              <button
                type="button"
                aria-label="Xoá từ khoá"
                onClick={() => {
                  setQ('');
                  input.current?.focus();
                }}
                className="absolute right-3 top-1/2 grid size-11 -translate-y-1/2 place-items-center rounded-full text-muted hover:bg-mist hover:text-teal"
              >
                <X className="size-5" aria-hidden />
              </button>
            )}
          </form>
        }
      />
      {/* Đang tìm thì kết quả lên trước, các lối tắt xuống sau */}
      <div className="container-wide flex flex-col gap-16 pb-20 pt-20 lg:gap-24 lg:pb-28 lg:pt-24">
        <ul className={cn('grid gap-3 sm:grid-cols-2 sm:gap-5 lg:grid-cols-4', needle && 'order-2')}>
          {quick.map((x) => (
            <li key={x.to}>
              <Link to={x.to} className="group flex h-full items-center gap-4 rounded-banner bg-mist p-5 text-navy transition-colors hover:bg-teal hover:text-white sm:flex-col sm:items-start sm:gap-0 sm:p-7">
                <x.icon className="size-8 shrink-0 text-teal group-hover:text-white" strokeWidth={1.5} aria-hidden />
                <span className="min-w-0 flex-1 sm:mt-10">
                  <span className="block text-[18px] font-bold leading-snug lg:text-[20px]">{x.title}</span>
                  <span className="mt-1 block text-[15px] text-ink/80 group-hover:text-white/90">{x.text}</span>
                </span>
                <ArrowRight className="size-5 shrink-0 text-teal transition-transform group-hover:translate-x-1 group-hover:text-white sm:mt-5" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
        <div ref={results} className="scroll-mt-28">
          <p className={needle ? 'mb-8 text-[16px] text-muted' : 'sr-only'} role="status">
            {needle && rows.length > 0 && `${rows.length} câu hỏi phù hợp với “${q.trim()}”`}
          </p>
          {groups.length === 0 ? (
            <EmptyState title="Không tìm thấy câu hỏi phù hợp" description="Thử từ khoá khác hoặc gửi câu hỏi cho chúng tôi." action={<Button asChild variant="outline"><Link to="/lien-he?chu-de=don-hang">Gửi câu hỏi</Link></Button>} />
          ) : (
            <div className="space-y-14 lg:space-y-20">
              {groups.map(([g, list]) => (
                <section key={g} className="grid gap-x-12 gap-y-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,2.4fr)]">
                  <h2 className="text-h2">{g}</h2>
                  <FaqAccordion className="[&_button]:min-h-[72px] [&_button]:text-[17px] [&_button]:font-semibold sm:[&_button]:text-[18px] [&_[role=region]>div]:max-w-[46em] [&_[role=region]>div]:text-[16px]" items={list.map((r) => ({ q: r.q, a: r.a }))} />
                </section>
              ))}
            </div>
          )}
        </div>
      </div>
    </>
  );
}
