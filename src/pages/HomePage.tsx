import { Link } from 'react-router-dom';
import { ArrowUpRight, Check, Quote } from 'lucide-react';
import '@/styles/home3d.css';
import { Seo } from '@/components/seo/Seo';
import { Img } from '@/components/media/Img';
import { OfferCard } from '@/components/content/OfferCard';
import { PostCard } from '@/components/content/PostCard';
import { RatingInline } from '@/components/product/ProductCard';
import { Rail } from '@/components/ui/Rail';
import { Icon } from '@/components/ui/Icon';
import { Badge } from '@/components/ui/primitives';
import { LeadForm } from '@/components/forms/LeadForm';
import { ActivitiesSection } from '@/features/home/ActivitiesSection';
import { BayMapSection } from '@/features/home/BayMapSection';
import { CruisesSection } from '@/features/home/CruisesSection';
import { HeroSection } from '@/features/home/HeroSection';
import { StaysSection } from '@/features/home/StaysSection';
import { SunsetSection } from '@/features/home/SunsetSection';
import { Heading, MoreLink } from '@/features/home/parts';
import { pick } from '@/features/home/pick';
import { Scene3DProvider } from '@/features/home/scene3d';
import { useCatalog, type CatalogIndex } from '@/hooks/useCatalog';
import { useCms, useLive } from '@/hooks/useData';
import { db } from '@/database/db';
import { TRAVELER_TYPE_LABEL } from '@/constants/labels';
import type { HomeSection, HomeSectionKey } from '@/data/defaults';
import type { Combo, Review } from '@/types/models';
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
  const has = (k: HomeSectionKey) => order.some((s) => s.key === k);

  const render = (s: HomeSection) => {
    switch (s.key) {
      case 'baymap':
        return <BayMapSection key={s.key} s={s} cat={catalog} />;
      case 'trust':
        return has('consult') ? null : <TrustBar key={s.key} />; // có form tư vấn thì cam kết nằm cạnh form
      case 'discover':
        return <Discover key={s.key} s={s} />;
      case 'offers':
        return <Offers key={s.key} s={s} />;
      case 'cruises':
        return <CruisesSection key={s.key} s={s} cat={catalog} />;
      case 'hotels':
        return <StaysSection key={s.key} s={s} cat={catalog} kinds={has('villas') ? ['hotel', 'villa'] : ['hotel']} />;
      case 'villas':
        return has('hotels') ? null : <StaysSection key={s.key} s={s} cat={catalog} kinds={['villa']} />;
      case 'signature':
        return <SunsetSection key={s.key} />;
      case 'activities':
        return <Activities key={s.key} s={s} cat={catalog} />;
      case 'areas':
        return <Areas key={s.key} s={s} cat={catalog} />;
      case 'reviews':
        return <Reviews key={s.key} s={s} cat={catalog} />;
      case 'journal':
        return <Journal key={s.key} s={s} />;
      case 'consult':
        return <Consult key={s.key} s={s} trust={has('trust')} />;
    }
  };

  return (
    <Scene3DProvider>
      <Seo jsonLd={SITE_LD} />
      <div className="home">
        <HeroSection />
        {order.map(render)}
      </div>
    </Scene3DProvider>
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
    <section className="container-wide home-y" aria-labelledby="discover-title">
      <Heading id="discover-title" eyebrow={s.eyebrow} title={s.title} subtitle={s.subtitle} className="mb-8 lg:mb-12" />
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
    <section className="home-y bg-mist/60" aria-labelledby="offers-title">
      <div className="container-wide">
        <Heading id="offers-title" eyebrow={s.eyebrow} title={s.title} subtitle={s.subtitle} action={<MoreLink to="/khuyen-mai" label="Tất cả ưu đãi" />} className="mb-8 lg:mb-10" />
        <div className="grid gap-4 lg:grid-cols-12 lg:gap-6">
          {list.slice(0, 3).map((p, i) => (
            <OfferCard key={p.id} p={p} featured={i === 0} />
          ))}
        </div>
      </div>
    </section>
  );
}

/* ============================== TOUR, VÉ, COMBO ============================== */
function Activities({ s, cat }: { s: HomeSection; cat: CatalogIndex }) {
  const pinned = useCms('pinned');
  const combos = pick(cat.combos, pinned.combo).slice(0, 2);
  if (!cat.activities.length && !combos.length) return null;
  return (
    <section className="container-wide home-y" aria-labelledby={cat.activities.length ? 'acts-title' : undefined}>
      <ActivitiesSection s={s} cat={cat} />
      {combos.length > 0 && (
        <div className="mt-14 grid gap-6 lg:mt-20 lg:grid-cols-2">
          {combos.map((c: Combo) => (
            <ComboBanner key={c.id} c={c} />
          ))}
        </div>
      )}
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
        <Badge tone="teal" className="self-start">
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
  return (
    <section id="khu-vuc" className="container-wide home-y scroll-mt-16" aria-labelledby="areas-title">
      <Heading id="areas-title" eyebrow={s.eyebrow} title={s.title} subtitle={s.subtitle} className="mb-8 lg:mb-10" />
      <Rail label="Khu vực" itemClass="w-[70%] sm:w-[40%] lg:w-[calc((100%-96px)/5)]">
        {cat.areas.map((a) => (
          <Link key={a.id} to={`/khu-vuc/${a.slug}`} className="group relative block aspect-[3/4] overflow-hidden rounded-card">
            <Img src={a.cover.src} alt="" sizes="(min-width:1024px) 20vw, 70vw" className="absolute inset-0 size-full img-zoom" />
            <div className="absolute inset-0 bg-gradient-to-t from-navy/85 via-navy/10 to-transparent" />
            <div className="absolute inset-x-0 bottom-0 p-5 text-white">
              <p className="font-serif text-[24px] leading-tight">{a.name}</p>
              <p className="mt-1 line-clamp-2 text-[13.5px] text-white/80">{a.shortDescription}</p>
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
    <section className="home-y bg-mist/60" aria-labelledby="reviews-title">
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
                  <Quote className="size-6 text-teal" aria-hidden />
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
    <section className="container-wide home-y" aria-labelledby="journal-title">
      <Heading id="journal-title" eyebrow={s.eyebrow} title={s.title} subtitle={s.subtitle} action={<MoreLink to="/cam-nang" label="Đọc thêm cẩm nang" />} className="mb-8 lg:mb-10" />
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

/* ============================== CONSULT ============================== */
function Consult({ s, trust }: { s: HomeSection; trust: boolean }) {
  const contact = useCms('contact');
  const items = useCms('trust');
  return (
    <section className="home-dark home-y bg-navy text-white/85" aria-labelledby="consult-title">
      <div className="container-wide grid items-center gap-10 lg:grid-cols-[1.1fr_1fr] lg:gap-[clamp(32px,6vw,104px)]">
        <div>
          {s.eyebrow && <p className="mb-2 text-[15px] font-semibold text-white/80">{s.eyebrow}</p>}
          <h2 id="consult-title" className="text-h1 text-white">
            {s.title}
          </h2>
          <p className="mt-3.5 text-[16px] leading-relaxed lg:text-[17px]">{s.subtitle}</p>
          {trust && (
            <ul className="mt-8 grid gap-x-8 gap-y-5 sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2">
              {items.map((t) => (
                <li key={t.title} className="flex gap-3.5">
                  <Icon name={t.icon} className="mt-0.5 size-6 shrink-0 text-white" />
                  <span>
                    <span className="block text-[16.5px] font-bold text-white">{t.title}</span>
                    <span className="mt-0.5 block text-[15px] leading-snug">{t.text}</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-8 text-[15px]">
            Hoặc gọi ngay{' '}
            <a href={`tel:${contact.hotline}`} className="inline-block py-2.5 font-bold text-white underline-offset-4 hover:underline">
              {contact.hotlineDisplay}
            </a>
            , {contact.workingHours}
          </p>
        </div>
        <div className="rounded-banner bg-white p-5 text-ink sm:p-7 lg:p-8">
          <LeadForm source="consult" compact />
        </div>
      </div>
    </section>
  );
}
