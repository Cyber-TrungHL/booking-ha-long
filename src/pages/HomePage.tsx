import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ArrowUpRight, Check, Copy, Quote } from 'lucide-react';
import { toast } from 'sonner';
import { Seo } from '@/components/seo/Seo';
import { Img } from '@/components/media/Img';
import { SmartSearch } from '@/components/search/SmartSearch';
import { ProductCard, RatingInline } from '@/components/product/ProductCard';
import { Rail } from '@/components/ui/Rail';
import { Icon } from '@/components/ui/Icon';
import { Badge, SectionHeading, Tabs } from '@/components/ui/primitives';
import { Button } from '@/components/ui/button';
import { LeadForm } from '@/components/forms/LeadForm';
import { useCatalog, type CatalogIndex } from '@/hooks/useCatalog';
import { useCms, useLive } from '@/hooks/useData';
import { db } from '@/database/db';
import { POST_CATEGORY_LABEL, TRAVELER_TYPE_LABEL } from '@/constants/labels';
import type { HomeSection } from '@/data/defaults';
import type { Activity, Combo, Cruise, Post, Promotion, Property, Review } from '@/types/models';
import { formatDate, todayISO } from '@/utils/date';
import { cn, formatVND } from '@/utils/format';

const SITE_LD = {
  '@context': 'https://schema.org',
  '@type': 'TravelAgency',
  name: 'Booking Hạ Long',
  slogan: 'Khám phá kỳ quan, tận hưởng từng khoảnh khắc',
  areaServed: { '@type': 'Place', name: 'Vịnh Hạ Long, Quảng Ninh, Việt Nam' },
};

export default function HomePage() {
  const catalog = useCatalog();
  const sections = useCms('homeSections');
  const order = sections.filter((s) => s.enabled);

  const render = (s: HomeSection) => {
    switch (s.key) {
      case 'trust':
        return <TrustBar key={s.key} />;
      case 'discover':
        return <Discover key={s.key} s={s} />;
      case 'offers':
        return <Offers key={s.key} s={s} />;
      case 'cruises':
        return <Cruises key={s.key} s={s} cat={catalog} />;
      case 'hotels':
        return <Hotels key={s.key} s={s} cat={catalog} />;
      case 'signature':
        return <Signature key={s.key} />;
      case 'villas':
        return <Villas key={s.key} s={s} cat={catalog} />;
      case 'activities':
        return <Activities key={s.key} s={s} cat={catalog} />;
      case 'areas':
        return <Areas key={s.key} s={s} cat={catalog} />;
      case 'reviews':
        return <Reviews key={s.key} s={s} cat={catalog} />;
      case 'journal':
        return <Journal key={s.key} s={s} />;
      case 'consult':
        return <Consult key={s.key} s={s} />;
    }
  };

  return (
    <>
      <Seo jsonLd={SITE_LD} />
      <Hero />
      {order.map(render)}
    </>
  );
}

/* ============================== HERO ============================== */
function Hero() {
  const hero = useCms('hero');
  const lines = hero.title.split('\n');
  return (
    <section className="relative isolate" aria-labelledby="hero-title">
      <div className="relative h-[620px] overflow-hidden sm:h-[680px] lg:h-[min(860px,100svh)] lg:min-h-[720px]">
        <Img src={hero.image} alt="" priority sizes="100vw" className="absolute inset-0 size-full scale-[1.02] animate-[fade-in_1.2s_ease-out]" />
        <div className="absolute inset-0 bg-gradient-to-b from-navy/55 via-navy/10 to-navy/70" aria-hidden />
        <div className="absolute inset-0 bg-gradient-to-r from-navy/45 via-transparent to-transparent" aria-hidden />
        <div className="container-wide relative flex h-full flex-col justify-end pb-[150px] sm:pb-[170px] lg:pb-[210px]">
          <p className="eyebrow text-gold animate-fade-up">{hero.eyebrow}</p>
          <h1 id="hero-title" className="text-hero mt-4 max-w-[13ch] text-white animate-fade-up [animation-delay:80ms]">
            {lines.map((l, i) => (
              <span key={i} className="block">
                {l}
              </span>
            ))}
          </h1>
          <p className="mt-5 max-w-xl text-[16.5px] leading-relaxed text-white/85 animate-fade-up [animation-delay:160ms] lg:text-[18px]">{hero.subtitle}</p>
        </div>
      </div>
      <div className="container-wide relative z-10 -mt-[124px] sm:-mt-[136px] lg:-mt-[150px]">
        <SmartSearch />
      </div>
    </section>
  );
}

/* ============================== TRUST ============================== */
function TrustBar() {
  const items = useCms('trust');
  return (
    <section aria-label="Cam kết dịch vụ" className="container-wide pt-10 lg:pt-14">
      <ul className="grid gap-x-8 gap-y-6 border-b border-line pb-10 sm:grid-cols-2 lg:grid-cols-4 lg:pb-14">
        {items.map((t) => (
          <li key={t.title} className="flex items-start gap-4">
            <span className="grid size-12 shrink-0 place-items-center rounded-full bg-mist text-teal">
              <Icon name={t.icon} className="size-[22px]" />
            </span>
            <span>
              <span className="block text-[15.5px] font-semibold text-navy">{t.title}</span>
              <span className="mt-1 block text-[14px] leading-snug text-muted">{t.text}</span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

/* ============================== DISCOVER (bất đối xứng) ============================== */
function Discover({ s }: { s: HomeSection }) {
  const tiles = useCms('discover');
  return (
    <section className="container-wide section-y" aria-labelledby="discover-title">
      <div className="mb-8 grid gap-4 lg:mb-12 lg:grid-cols-12 lg:items-end">
        <h2 id="discover-title" className="text-h1 lg:col-span-6">
          {s.title}
        </h2>
        <p className="text-[15.5px] leading-relaxed text-muted lg:col-span-5 lg:col-start-8">{s.subtitle}</p>
      </div>
      <div className="grid auto-rows-[220px] grid-cols-2 gap-3 sm:auto-rows-[260px] sm:gap-4 lg:auto-rows-[250px] lg:grid-cols-12">
        {tiles.slice(0, 5).map((t, i) => (
          <Link
            key={t.title}
            to={t.link}
            className={cn(
              'group relative overflow-hidden rounded-banner',
              i === 0 && 'col-span-2 row-span-2 lg:col-span-6',
              i === 1 && 'lg:col-span-3',
              i === 2 && 'lg:col-span-3',
              i === 3 && 'lg:col-span-4',
              i === 4 && 'col-span-2 lg:col-span-2',
            )}
          >
            <Img src={t.image} alt="" sizes={i === 0 ? '(min-width:1024px) 50vw, 100vw' : '(min-width:1024px) 25vw, 50vw'} className="absolute inset-0 size-full img-zoom" />
            <div className="absolute inset-0 bg-gradient-to-t from-navy/80 via-navy/15 to-transparent" />
            <div className="absolute inset-x-0 bottom-0 p-4 text-white sm:p-6">
              <p className={cn('font-serif leading-tight', i === 0 ? 'text-[26px] sm:text-[34px]' : 'text-[19px] sm:text-[23px]')}>{t.title}</p>
              <p className="mt-1 line-clamp-2 text-[13.5px] text-white/80 sm:text-[14.5px]">{t.text}</p>
            </div>
            <span className="absolute right-4 top-4 grid size-10 place-items-center rounded-full bg-white/90 text-navy opacity-0 transition-opacity duration-200 group-hover:opacity-100 group-focus-visible:opacity-100" aria-hidden>
              <ArrowUpRight className="size-5" />
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
}

/* ============================== OFFERS ============================== */
function Offers({ s }: { s: HomeSection }) {
  const today = todayISO();
  const promos = useLive(() => db.promotions.toArray(), []) ?? [];
  const list = promos.filter((p) => p.active && p.showOnHome && p.startDate <= today && p.endDate >= today).sort((a, b) => a.sortOrder - b.sortOrder);
  if (!list.length) return null;
  return (
    <section className="bg-ivory section-y" aria-labelledby="offers-title">
      <div className="container-wide">
        <SectionHeading
          title={<span id="offers-title">{s.title}</span>}
          subtitle={s.subtitle}
          action={
            <Link to="/khuyen-mai" className="inline-flex items-center gap-1.5 text-[15px] font-semibold text-teal hover:underline">
              Tất cả ưu đãi <ArrowRight className="size-4" />
            </Link>
          }
        />
        <div className="grid gap-4 lg:grid-cols-12 lg:gap-6">
          {list.slice(0, 3).map((p, i) => (
            <OfferCard key={p.id} p={p} featured={i === 0} />
          ))}
        </div>
      </div>
    </section>
  );
}

function CouponCode({ code, light }: { code: string; light?: boolean }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      onClick={async (e) => {
        e.preventDefault();
        try {
          await navigator.clipboard.writeText(code);
          setCopied(true);
          toast.success(`Đã sao chép mã ${code}`);
          setTimeout(() => setCopied(false), 2000);
        } catch {
          toast(`Mã ưu đãi: ${code}`);
        }
      }}
      className={cn('relative z-[1] inline-flex h-10 items-center gap-2 rounded-button border border-dashed px-3.5 font-mono text-[14px] font-semibold tracking-wider', light ? 'border-white/50 text-white hover:bg-white/10' : 'border-teal/50 text-teal hover:bg-mist')}
      aria-label={`Sao chép mã ${code}`}
    >
      {code}
      {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
    </button>
  );
}

function OfferCard({ p, featured }: { p: Promotion; featured: boolean }) {
  const dark = p.theme === 'navy' || p.theme === 'image' || featured;
  return (
    <article className={cn('group relative flex min-h-[260px] flex-col justify-end overflow-hidden rounded-banner p-6 sm:p-8', featured ? 'lg:col-span-6 lg:row-span-2 lg:min-h-[440px]' : 'lg:col-span-6', p.theme === 'ivory' && !featured ? 'bg-white ring-1 ring-line' : 'bg-navy')}>
      {(p.theme === 'image' || featured) && (
        <>
          <Img src={p.image.src} alt="" sizes="(min-width:1024px) 50vw, 100vw" className="absolute inset-0 size-full img-zoom" />
          <div className="absolute inset-0 bg-gradient-to-t from-navy/90 via-navy/40 to-navy/5" />
        </>
      )}
      <div className="relative">
        <p className={cn('text-[12.5px] font-semibold uppercase tracking-[0.14em]', dark ? 'text-gold' : 'text-gold-700')}>Áp dụng đến {formatDate(p.endDate)}</p>
        <h3 className={cn('mt-2 font-serif leading-tight', featured ? 'text-[30px] sm:text-[36px]' : 'text-[24px]', dark ? 'text-white' : 'text-navy')}>
          <Link to={`/khuyen-mai/${p.slug}`} className="after:absolute after:inset-0 after:content-['']">
            {p.title}
          </Link>
        </h3>
        <p className={cn('mt-2 max-w-md text-[15px]', dark ? 'text-white/80' : 'text-muted')}>{p.subtitle}</p>
        <div className="mt-5 flex flex-wrap items-center gap-3">
          {p.couponCode && <CouponCode code={p.couponCode} light={dark} />}
          <span className={cn('inline-flex items-center gap-1.5 text-[14.5px] font-semibold', dark ? 'text-white' : 'text-teal')}>
            {p.ctaLabel} <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
          </span>
        </div>
      </div>
    </article>
  );
}

/* ============================== CRUISES ============================== */
function Cruises({ s, cat }: { s: HomeSection; cat: CatalogIndex }) {
  const pinned = useCms('pinned');
  const [tab, setTab] = useState<'overnight' | 'day'>('overnight');
  const list = useMemo(() => pick(cat.cruises.filter((c) => c.type === tab), pinned.cruise), [cat.cruises, tab, pinned.cruise]);
  if (!cat.cruises.length) return null;
  return (
    <section className="container-wide section-y" aria-labelledby="cruises-title">
      <SectionHeading
        eyebrow={s.eyebrow}
        title={<span id="cruises-title">{s.title}</span>}
        subtitle={s.subtitle}
        action={
          <Tabs
            value={tab}
            onChange={setTab}
            variant="pill"
            items={[
              { value: 'overnight', label: `Ngủ đêm (${cat.cruises.filter((c) => c.type === 'overnight').length})` },
              { value: 'day', label: `Trong ngày (${cat.cruises.filter((c) => c.type === 'day').length})` },
            ]}
            ariaLabel="Loại du thuyền"
          />
        }
      />
      <Rail label="Danh sách du thuyền">{list.map((c: Cruise) => <ProductCard key={c.id} data={{ kind: 'cruise', item: c }} cat={cat} />)}</Rail>
      <MoreLink to={`/du-thuyen?loai=${tab}`} label="Xem tất cả du thuyền" />
    </section>
  );
}

/* ============================== HOTELS ============================== */
function Hotels({ s, cat }: { s: HomeSection; cat: CatalogIndex }) {
  const pinned = useCms('pinned');
  const list = pick(cat.hotels, pinned.hotel).slice(0, 4);
  if (!list.length) return null;
  return (
    <section className="bg-ivory section-y" aria-labelledby="hotels-title">
      <div className="container-wide">
        <SectionHeading eyebrow={s.eyebrow} title={<span id="hotels-title">{s.title}</span>} subtitle={s.subtitle} action={<MoreLink to="/khach-san" label="Xem tất cả khách sạn" inline />} />
        <div className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
          {list.map((p: Property) => (
            <ProductCard key={p.id} data={{ kind: 'stay', item: p }} cat={cat} />
          ))}
        </div>
      </div>
    </section>
  );
}

/* ============================== SIGNATURE 60/40 ============================== */
function Signature() {
  const sig = useCms('signature');
  return (
    <section className="bg-navy text-white" aria-labelledby="signature-title">
      <div className="grid lg:grid-cols-[3fr_2fr]">
        <div className="relative min-h-[320px] sm:min-h-[460px] lg:min-h-[640px]">
          <Img src={sig.image} alt="" sizes="(min-width:1024px) 60vw, 100vw" className="absolute inset-0 size-full" />
        </div>
        <div className="flex flex-col justify-center px-6 py-14 sm:px-12 lg:px-16 lg:py-20 xl:px-24">
          <p className="eyebrow text-gold">{sig.eyebrow}</p>
          <h2 id="signature-title" className="mt-4 font-serif text-[32px] leading-[1.12] text-white sm:text-[42px]">
            {sig.title}
          </h2>
          <p className="mt-5 max-w-md text-[16px] leading-relaxed text-white/75">{sig.text}</p>
          <div className="mt-8">
            <Button asChild variant="light" size="lg">
              <Link to={sig.ctaLink}>
                {sig.ctaLabel} <ArrowRight className="size-4" />
              </Link>
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ============================== VILLAS ============================== */
function Villas({ s, cat }: { s: HomeSection; cat: CatalogIndex }) {
  const pinned = useCms('pinned');
  const list = pick(cat.villas, pinned.villa).slice(0, 3);
  if (!list.length) return null;
  return (
    <section className="container-wide section-y" aria-labelledby="villas-title">
      <SectionHeading eyebrow={s.eyebrow} title={<span id="villas-title">{s.title}</span>} subtitle={s.subtitle} action={<MoreLink to="/villa" label="Xem tất cả villa" inline />} />
      <div className="grid gap-x-6 gap-y-10 md:grid-cols-3">
        {list.map((p: Property) => (
          <ProductCard key={p.id} data={{ kind: 'stay', item: p }} cat={cat} ratio="aspect-[4/3] md:aspect-[5/6]" sizes="(min-width:768px) 33vw, 100vw" />
        ))}
      </div>
    </section>
  );
}

/* ============================== TOURS & VÉ ============================== */
function Activities({ s, cat }: { s: HomeSection; cat: CatalogIndex }) {
  const pinned = useCms('pinned');
  const [type, setType] = useState<'all' | 'ticket' | 'tour'>('all');
  const list = pick(
    cat.activities.filter((a) => type === 'all' || a.type === type),
    pinned.tour,
  );
  if (!cat.activities.length) return null;
  const combos = pick(cat.combos, pinned.combo).slice(0, 2);
  return (
    <section className="bg-mist/60 section-y" aria-labelledby="acts-title">
      <div className="container-wide">
        <SectionHeading
          eyebrow={s.eyebrow}
          title={<span id="acts-title">{s.title}</span>}
          subtitle={s.subtitle}
          action={
            <Tabs
              value={type}
              onChange={setType}
              variant="pill"
              ariaLabel="Loại trải nghiệm"
              items={[
                { value: 'all', label: 'Tất cả' },
                { value: 'ticket', label: 'Vé vui chơi' },
                { value: 'tour', label: 'Tour' },
              ]}
            />
          }
        />
        <Rail label="Tour và vé tham quan">{list.map((a: Activity) => <ProductCard key={a.id} data={{ kind: 'activity', item: a }} cat={cat} />)}</Rail>
        {combos.length > 0 && (
          <div className="mt-14 grid gap-6 lg:grid-cols-2">
            {combos.map((c: Combo) => (
              <ComboBanner key={c.id} c={c} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

function ComboBanner({ c }: { c: Combo }) {
  return (
    <article className="group relative grid overflow-hidden rounded-banner bg-white ring-1 ring-line sm:grid-cols-[2fr_3fr]">
      <div className="relative aspect-[16/10] sm:aspect-auto">
        <Img src={c.images[0]?.src} alt={c.images[0]?.alt ?? c.name} sizes="(min-width:1024px) 20vw, 100vw" className="absolute inset-0 size-full img-zoom" />
      </div>
      <div className="flex flex-col p-6">
        <Badge tone="gold" className="self-start">
          Combo {c.days}N{c.nights}Đ
        </Badge>
        <h3 className="mt-3 text-[18px] font-semibold leading-snug text-navy">
          <Link to={`/combo/${c.slug}`} className="after:absolute after:inset-0 after:content-['']">
            {c.name}
          </Link>
        </h3>
        <ul className="mt-3 space-y-1.5 text-[14px] text-muted">
          {c.components.slice(0, 3).map((x) => (
            <li key={x.refId} className="flex gap-2">
              <Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden /> {x.label}
            </li>
          ))}
        </ul>
        <p className="mt-auto pt-4 text-[13px] text-muted">
          Từ <span className="text-[18px] font-semibold tabular text-navy">{formatVND(c.pricePerAdult)}</span> / người lớn
        </p>
      </div>
    </article>
  );
}

/* ============================== AREAS 3:4 ============================== */
function Areas({ s, cat }: { s: HomeSection; cat: CatalogIndex }) {
  if (!cat.areas.length) return null;
  const count = (id: string) => cat.properties.filter((p) => p.areaId === id).length + cat.cruises.filter((c) => c.areaId === id).length + cat.activities.filter((a) => a.areaId === id).length;
  return (
    <section className="container-wide section-y" aria-labelledby="areas-title">
      <SectionHeading eyebrow={s.eyebrow} title={<span id="areas-title">{s.title}</span>} subtitle={s.subtitle} />
      <Rail label="Khu vực" itemClass="w-[70%] sm:w-[40%] lg:w-[calc((100%-96px)/5)]">
        {cat.areas.map((a) => (
          <Link key={a.id} to={`/khu-vuc/${a.slug}`} className="group relative block aspect-[3/4] overflow-hidden rounded-card">
            <Img src={a.cover.src} alt="" sizes="(min-width:1024px) 20vw, 70vw" className="absolute inset-0 size-full img-zoom" />
            <div className="absolute inset-0 bg-gradient-to-t from-navy/85 via-navy/10 to-transparent" />
            <div className="absolute inset-x-0 bottom-0 p-5 text-white">
              <p className="font-serif text-[24px] leading-tight">{a.name}</p>
              <p className="mt-1 line-clamp-2 text-[13.5px] text-white/80">{a.shortDescription}</p>
              <p className="mt-3 text-[12.5px] font-semibold uppercase tracking-[0.12em] text-gold">{count(a.id)} dịch vụ</p>
            </div>
          </Link>
        ))}
      </Rail>
    </section>
  );
}

/* ============================== REVIEWS ============================== */
function Reviews({ s, cat }: { s: HomeSection; cat: CatalogIndex }) {
  const reviews = useLive(() => db.reviews.where('status').equals('published').toArray(), []) ?? [];
  const top = reviews
    .filter((r) => r.rating >= 4 && r.content.length > 60)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 3);
  if (!top.length) return null;
  const nameOf = (r: Review) => [...cat.properties, ...cat.cruises, ...cat.activities, ...cat.combos].find((x) => x.id === r.serviceId);
  const total = reviews.length;
  const avg = total ? reviews.reduce((x, r) => x + r.rating, 0) / total : 0;
  return (
    <section className="bg-ivory section-y" aria-labelledby="reviews-title">
      <div className="container-wide">
        <div className="grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <h2 id="reviews-title" className="text-h1">
              {s.title}
            </h2>
            <p className="mt-4 text-[15.5px] leading-relaxed text-muted">{s.subtitle}</p>
            <div className="mt-8 flex items-end gap-4">
              <p className="font-serif text-[64px] leading-none text-navy tabular">{avg.toFixed(1).replace('.', ',')}</p>
              <p className="pb-2 text-[14px] text-muted">
                trên 5 · từ {total} đánh giá
                <br />
                của khách đã hoàn thành chuyến đi
              </p>
            </div>
          </div>
          <ul className="grid gap-4 sm:grid-cols-2 lg:col-span-8 lg:grid-cols-3">
            {top.map((r) => {
              const item = nameOf(r);
              return (
                <li key={r.id} className="flex flex-col rounded-card bg-white p-6 ring-1 ring-line">
                  <Quote className="size-6 text-gold" aria-hidden />
                  <p className="mt-3 text-[16px] font-semibold text-navy">{r.title}</p>
                  <p className="mt-2 line-clamp-5 text-[14.5px] leading-relaxed text-ink/85">{r.content}</p>
                  <div className="mt-auto pt-5">
                    <RatingInline value={r.rating} count={1} />
                    <p className="mt-2 text-[14px] font-semibold text-navy">{r.authorName}</p>
                    <p className="text-[13px] text-muted">
                      {TRAVELER_TYPE_LABEL[r.travelerType]} · {formatDate(r.stayDate)}
                    </p>
                    {item && <p className="mt-1 line-clamp-1 text-[13px] text-teal">{item.name}</p>}
                    {r.isDemo && (
                      <Badge tone="neutral" className="mt-3">
                        Đánh giá mẫu
                      </Badge>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </section>
  );
}

/* ============================== JOURNAL ============================== */
function Journal({ s }: { s: HomeSection }) {
  const posts = useLive(() => db.posts.where('status').equals('published').toArray(), []) ?? [];
  const list = [...posts].sort((a, b) => Number(b.featured) - Number(a.featured) || b.publishedAt.localeCompare(a.publishedAt)).slice(0, 4);
  if (!list.length) return null;
  const [lead, ...rest] = list;
  return (
    <section className="container-wide section-y" aria-labelledby="journal-title">
      <SectionHeading eyebrow={s.eyebrow} title={<span id="journal-title">{s.title}</span>} subtitle={s.subtitle} action={<MoreLink to="/cam-nang" label="Đọc thêm cẩm nang" inline />} />
      <div className="grid gap-8 lg:grid-cols-12">
        <PostCard post={lead} large className="lg:col-span-7" />
        <div className="grid gap-6 lg:col-span-5">
          {rest.map((p) => (
            <PostCard key={p.id} post={p} />
          ))}
        </div>
      </div>
    </section>
  );
}

export function PostCard({ post, large, className }: { post: Post; large?: boolean; className?: string }) {
  return (
    <article className={cn('group relative', large ? 'flex flex-col' : 'grid grid-cols-[120px_1fr] gap-4 sm:grid-cols-[180px_1fr]', className)}>
      <div className={cn('relative overflow-hidden rounded-card bg-mist', large ? 'aspect-[16/10]' : 'aspect-[4/3]')}>
        <Img src={post.cover.src} alt={post.cover.alt} sizes={large ? '(min-width:1024px) 55vw, 100vw' : '180px'} className="absolute inset-0 size-full img-zoom" />
      </div>
      <div className={large ? 'pt-5' : 'min-w-0 self-center'}>
        <p className="text-[12.5px] font-semibold uppercase tracking-[0.12em] text-teal">
          {POST_CATEGORY_LABEL[post.category]} · {post.readMinutes} phút đọc
        </p>
        <h3 className={cn('mt-2 leading-snug text-navy', large ? 'font-serif text-[26px] sm:text-[30px]' : 'line-clamp-3 text-[16px] font-semibold')}>
          <Link to={`/cam-nang/${post.slug}`} className="after:absolute after:inset-0 after:content-[''] group-hover:underline group-hover:decoration-1 group-hover:underline-offset-4">
            {post.title}
          </Link>
        </h3>
        {large && <p className="mt-3 line-clamp-2 text-[15px] leading-relaxed text-muted">{post.excerpt}</p>}
      </div>
    </article>
  );
}

/* ============================== CONSULT ============================== */
function Consult({ s }: { s: HomeSection }) {
  const contact = useCms('contact');
  return (
    <section className="container-wide pb-16 lg:pb-24" aria-labelledby="consult-title">
      <div className="relative overflow-hidden rounded-banner bg-navy">
        <Img src="bay-sunset-2" alt="" sizes="100vw" className="absolute inset-0 size-full opacity-30" />
        <div className="absolute inset-0 bg-gradient-to-r from-navy via-navy/90 to-navy/60" />
        <div className="relative grid gap-10 p-6 sm:p-10 lg:grid-cols-12 lg:p-14">
          <div className="lg:col-span-5">
            <p className="eyebrow text-gold">Tư vấn miễn phí</p>
            <h2 id="consult-title" className="mt-3 font-serif text-[30px] leading-tight text-white sm:text-[38px]">
              {s.title}
            </h2>
            <p className="mt-4 text-[15.5px] leading-relaxed text-white/75">{s.subtitle}</p>
            <p className="mt-6 text-[14.5px] text-white/75">
              Hoặc gọi ngay{' '}
              <a href={`tel:${contact.hotline}`} className="font-semibold text-white underline-offset-4 hover:underline">
                {contact.hotlineDisplay}
              </a>{' '}
              · {contact.workingHours}
            </p>
          </div>
          <div className="lg:col-span-7">
            <LeadForm source="consult" tone="dark" compact />
          </div>
        </div>
      </div>
    </section>
  );
}

/* ============================== helpers ============================== */
function MoreLink({ to, label, inline }: { to: string; label: string; inline?: boolean }) {
  return (
    <div className={inline ? '' : 'mt-6 md:-mt-11'}>
      <Link to={to} className="inline-flex items-center gap-1.5 text-[15px] font-semibold text-teal hover:underline">
        {label} <ArrowRight className="size-4" />
      </Link>
    </div>
  );
}

/** Ưu tiên sản phẩm được ghim trong CMS, sau đó tới sản phẩm nổi bật, rồi theo điểm đánh giá. */
function pick<T extends { id: string; featured: boolean; ratingAvg: number; ratingCount: number }>(rows: T[], pinned?: string[]): T[] {
  const pins = pinned ?? [];
  return [...rows].sort((a, b) => {
    const pa = pins.indexOf(a.id);
    const pb = pins.indexOf(b.id);
    if (pa !== pb) return (pa === -1 ? 999 : pa) - (pb === -1 ? 999 : pb);
    if (a.featured !== b.featured) return Number(b.featured) - Number(a.featured);
    return b.ratingAvg * Math.log(b.ratingCount + 1) - a.ratingAvg * Math.log(a.ratingCount + 1);
  });
}
