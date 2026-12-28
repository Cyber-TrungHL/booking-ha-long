import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { BedDouble, Check, MapPin, Users } from 'lucide-react';
import { Seo, breadcrumbLd } from '@/components/seo/Seo';
import { Img } from '@/components/media/Img';
import { Badge, EmptyState, CardSkeleton } from '@/components/ui/primitives';
import { PageHero } from '@/features/scene/PageHero';
import { Button } from '@/components/ui/button';
import { FavoriteButton, RatingInline } from '@/components/product/ProductCard';
import { ListingShell, countBy, useUrlFilters, type FilterDef } from '@/features/listing/filters';
import { CriteriaBar, useCriteria } from '@/features/listing/CriteriaBar';
import { useStayQuotes, type StayQuote } from '@/features/listing/useStayQuotes';
import { fromPriceOf, useCatalog, type CatalogIndex } from '@/hooks/useCatalog';
import { AMENITIES } from '@/data/defaults';
import { PROPERTY_TYPE_LABEL } from '@/constants/labels';
import type { Property, PropertyType } from '@/types/models';
import { cn, formatVND } from '@/utils/format';
import { Q } from '@/utils/searchParams';

const NEEDS = [
  { value: 'view-bien', label: 'View biển', match: (p: Property) => p.seaView },
  { value: 'gia-dinh', label: 'Phù hợp gia đình', match: (p: Property) => p.familyFriendly },
  { value: 'gan-khu-vui-choi', label: 'Gần khu vui chơi', match: (p: Property) => p.nearAttractions },
];
const HOTEL_AMENITIES = ['pool', 'spa', 'restaurant', 'gym', 'kids_club', 'shuttle', 'parking', 'beach'];
const VILLA_AMENITIES = ['private_pool', 'bbq', 'karaoke', 'kitchen', 'garden', 'seaview'];
const SORTS = [
  { value: 'goi-y', label: 'Gợi ý cho bạn' },
  { value: 'gia-tang', label: 'Giá thấp đến cao' },
  { value: 'gia-giam', label: 'Giá cao đến thấp' },
  { value: 'danh-gia', label: 'Đánh giá cao nhất' },
];

export default function StaysListingPage({ vertical }: { vertical: 'hotel' | 'villa' }) {
  const cat = useCatalog();
  const f = useUrlFilters();
  const crit = useCriteria();
  const villa = vertical === 'villa';
  const all = villa ? cat.villas : cat.hotels;
  const guests = { adults: crit.adults, childAges: crit.childAges };
  const quotes = useStayQuotes(
    all.map((p) => p.id),
    cat.units,
    crit.checkIn,
    crit.checkOut,
    guests,
    villa ? 1 : crit.rooms,
    villa ? 'căn' : 'phòng',
  );
  const hasDates = !!(crit.checkIn && crit.checkOut);

  const nightlyOf = (p: Property) => {
    const q = quotes?.get(p.id);
    if (q?.total) return Math.round(q.total / q.nights);
    return fromPriceOf('property', p.id, cat) ?? 0;
  };

  const preds: Record<string, (p: Property, v: string[]) => boolean> = {
    'khu-vuc': (p, v) => v.includes(cat.areas.find((a) => a.id === p.areaId)?.slug ?? ''),
    loai: (p, v) => v.includes(p.type),
    sao: (p, v) => p.stars >= Number(v[0]),
    'nhu-cau': (p, v) => v.every((x) => NEEDS.find((n) => n.value === x)?.match(p)),
    'tien-ich': (p, v) => v.every((x) => p.amenityCodes.includes(x)),
    khach: (p, v) => (p.maxGuests ?? 0) >= Number(v[0]),
    'phong-ngu': (p, v) => (p.bedrooms ?? 0) >= Number(v[0]),
    diem: (p, v) => p.ratingCount > 0 && p.ratingAvg >= Number(v[0]),
    gia: (p, v) => nightlyOf(p) <= Number(v[0]),
  };
  const active = Object.keys(preds).filter((k) => f.get(k));
  const passAll = (p: Property, except?: string) => active.every((k) => k === except || preds[k](p, f.getList(k)));

  let results = all.filter((p) => passAll(p));
  if (hasDates && quotes) results = results.filter((p) => (quotes.get(p.id)?.total ?? null) !== null);
  const sort = f.get('sap-xep') || 'goi-y';
  results = [...results].sort((a, b) => {
    if (sort === 'gia-tang') return nightlyOf(a) - nightlyOf(b);
    if (sort === 'gia-giam') return nightlyOf(b) - nightlyOf(a);
    if (sort === 'danh-gia') return b.ratingAvg - a.ratingAvg || b.ratingCount - a.ratingCount;
    return Number(b.featured) - Number(a.featured) || b.ratingAvg * Math.log(b.ratingCount + 1) - a.ratingAvg * Math.log(a.ratingCount + 1);
  });
  const soldOut = hasDates && quotes ? all.filter((p) => passAll(p) && quotes.get(p.id)?.total === null) : [];

  const others = (k: string) => all.filter((p) => passAll(p, k));
  const maxPrice = Math.max(1_000_000, ...all.map(nightlyOf));
  const defs: FilterDef[] = useMemo(() => {
    const d: FilterDef[] = [
      { key: 'khu-vuc', label: 'Khu vực', type: 'multi', options: countBy(others('khu-vuc'), cat.areas.filter((a) => all.some((p) => p.areaId === a.id)).map((a) => ({ value: a.slug, label: a.name })), (p, v) => preds['khu-vuc'](p, [v])) },
    ];
    if (!villa) {
      const types = [...new Set(all.map((p) => p.type))] as PropertyType[];
      d.push(
        { key: 'loai', label: 'Loại hình', type: 'multi', options: countBy(others('loai'), types.map((t) => ({ value: t, label: PROPERTY_TYPE_LABEL[t] })), (p, v) => p.type === v) },
        { key: 'sao', label: 'Hạng sao', type: 'single', options: countBy(others('sao'), [5, 4, 3].map((s) => ({ value: String(s), label: `Từ ${s} sao` })), (p, v) => p.stars >= Number(v)) },
        { key: 'nhu-cau', label: 'Nhu cầu', type: 'multi', options: countBy(others('nhu-cau'), NEEDS, (p, v) => NEEDS.find((n) => n.value === v)!.match(p)) },
      );
    } else {
      d.push(
        { key: 'khach', label: 'Số khách tối đa', type: 'single', options: countBy(others('khach'), [6, 8, 10, 12].map((n) => ({ value: String(n), label: `Từ ${n} khách` })), (p, v) => (p.maxGuests ?? 0) >= Number(v)) },
        { key: 'phong-ngu', label: 'Phòng ngủ', type: 'single', options: countBy(others('phong-ngu'), [3, 4, 5].map((n) => ({ value: String(n), label: `Từ ${n} phòng ngủ` })), (p, v) => (p.bedrooms ?? 0) >= Number(v)) },
      );
    }
    d.push(
      { key: 'gia', label: villa ? 'Giá mỗi đêm (nguyên căn)' : 'Giá mỗi đêm', type: 'price', max: Math.ceil(maxPrice / 500_000) * 500_000, step: villa ? 500_000 : 100_000 },
      { key: 'tien-ich', label: 'Tiện ích', type: 'multi', options: countBy(others('tien-ich'), (villa ? VILLA_AMENITIES : HOTEL_AMENITIES).map((c) => ({ value: c, label: AMENITIES.find((a) => a.code === c)?.name ?? c })), (p, v) => p.amenityCodes.includes(v)) },
      { key: 'diem', label: 'Điểm đánh giá', type: 'single', options: countBy(others('diem'), [{ value: '4.5', label: 'Từ 4,5 / 5' }, { value: '4', label: 'Từ 4 / 5' }], (p, v) => p.ratingCount > 0 && p.ratingAvg >= Number(v)) },
    );
    return d;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [all, cat.areas, f.params, quotes, villa]);

  const title = villa ? 'Villa & homestay nguyên căn tại Hạ Long' : 'Khách sạn & resort tại Hạ Long';
  const path = villa ? '/villa' : '/khach-san';
  return (
    <>
      <Seo
        title={villa ? 'Villa Hạ Long có bể bơi, BBQ cho gia đình và nhóm bạn' : 'Khách sạn, resort Hạ Long view biển'}
        description={villa ? 'Thuê villa, homestay nguyên căn tại Tuần Châu, Hùng Thắng, Bãi Cháy: bể bơi riêng, BBQ, karaoke. Giá minh bạch theo đêm.' : 'Đặt khách sạn, resort tại Bãi Cháy, Tuần Châu, Hòn Gai: phòng view vịnh, phù hợp gia đình, giá minh bạch đã gồm thuế phí.'}
        jsonLd={breadcrumbLd([
          { name: 'Trang chủ', path: '/' },
          { name: villa ? 'Villa' : 'Khách sạn', path },
        ])}
      />
      <ListingShell
        defs={defs}
        sorts={SORTS}
        total={results.length}
        unitLabel={villa ? 'villa' : 'chỗ nghỉ'}
        header={
          <PageHero
            photo={villa ? 'villa-pool' : 'hon-gai-aerial'}
            crumbs={[{ label: 'Trang chủ', to: '/' }, { label: villa ? 'Villa' : 'Khách sạn' }]}
            title={title}
            intro="Chọn ngày để xem phòng trống và tổng giá đã gồm thuế, phí."
            dock={<CriteriaBar dock mode="range" roomsLabel={villa ? undefined : 'Phòng'} className="max-w-4xl" />}
          />
        }
      >
        {!cat.ready ? (
          <div className="grid gap-6">
            {[0, 1, 2].map((i) => (
              <CardSkeleton key={i} />
            ))}
          </div>
        ) : results.length ? (
          <ul className="grid gap-5">
            {results.map((p, i) => (
              <li key={p.id}>
                <StayRow p={p} cat={cat} quote={quotes?.get(p.id)} villa={villa} priority={i < 2} />
              </li>
            ))}
          </ul>
        ) : (
          <EmptyState
            title={hasDates ? 'Không còn chỗ phù hợp với ngày và số khách đã chọn' : 'Không có kết quả phù hợp'}
            description={hasDates ? 'Thử đổi ngày, giảm số khách mỗi phòng hoặc bỏ bớt bộ lọc.' : 'Thử bỏ bớt bộ lọc để xem thêm lựa chọn.'}
            action={
              <Button variant="outline" onClick={() => f.clear([...Object.keys(preds), Q.checkIn, Q.checkOut])}>
                Xoá ngày và bộ lọc
              </Button>
            }
          />
        )}
        {soldOut.length > 0 && (
          <p className="mt-6 rounded-card bg-ivory px-4 py-3 text-[14px] text-muted">
            {soldOut.length} {villa ? 'villa' : 'chỗ nghỉ'} đã hết chỗ cho ngày bạn chọn: {soldOut.map((p) => p.name).join(', ')}.
          </p>
        )}
      </ListingShell>
    </>
  );
}

function StayRow({ p, cat, quote, villa, priority }: { p: Property; cat: CatalogIndex; quote?: StayQuote; villa: boolean; priority?: boolean }) {
  const crit = useCriteria();
  const area = cat.areas.find((a) => a.id === p.areaId);
  const from = fromPriceOf('property', p.id, cat);
  const href = `${villa ? '/villa' : '/khach-san'}/${p.slug}${location.search}`;
  const order = villa ? VILLA_AMENITIES : HOTEL_AMENITIES;
  const amen = [...p.amenityCodes]
    .sort((a, b) => (order.indexOf(a) === -1 ? 99 : order.indexOf(a)) - (order.indexOf(b) === -1 ? 99 : order.indexOf(b)))
    .map((c) => AMENITIES.find((a) => a.code === c))
    .filter(Boolean)
    .slice(0, 4);
  return (
    <article className="group relative grid overflow-hidden rounded-card bg-white ring-1 ring-line transition-shadow hover:shadow-lift sm:grid-cols-[minmax(0,300px)_1fr] lg:grid-cols-[minmax(0,320px)_1fr_220px]">
      <div className="relative aspect-[16/10] bg-mist sm:aspect-auto sm:min-h-[230px]">
        <Img src={p.images[0]?.src} alt={p.images[0]?.alt ?? p.name} priority={priority} sizes="(min-width:640px) 320px, 100vw" className="absolute inset-0 size-full img-zoom" />
        <FavoriteButton kind="stay" id={p.id} name={p.name} className="absolute right-3 top-3 z-[1]" />
      </div>
      <div className="flex min-w-0 flex-col p-5">
        <p className="text-[12.5px] font-medium uppercase tracking-[0.08em] text-teal">
          {PROPERTY_TYPE_LABEL[p.type]}
          {p.stars ? ` · ${p.stars} sao` : ''}
        </p>
        <h2 className="mt-1 text-[19px] font-semibold leading-snug text-navy">
          <Link to={href} className="after:absolute after:inset-0 after:content-['']">
            {p.name}
          </Link>
        </h2>
        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[13.5px] text-muted">
          <span className="inline-flex items-center gap-1">
            <MapPin className="size-3.5" aria-hidden /> {area?.name}
          </span>
          <RatingInline value={p.ratingAvg} count={p.ratingCount} />
          {villa && (
            <span className="inline-flex items-center gap-1">
              <BedDouble className="size-3.5" aria-hidden /> {p.bedrooms} phòng ngủ · <Users className="size-3.5" aria-hidden /> {p.stdGuests}–{p.maxGuests} khách
            </span>
          )}
        </div>
        <p className="mt-3 line-clamp-2 text-[14.5px] leading-relaxed text-ink/80">{p.shortDescription}</p>
        <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-[13px] text-muted">
          {p.highlights.slice(0, 3).map((h) => (
            <li key={h} className="inline-flex items-center gap-1.5">
              <Check className="size-3.5 text-success" aria-hidden /> {h}
            </li>
          ))}
        </ul>
        <div className="mt-auto flex flex-wrap gap-1.5 pt-4">
          {amen.map((a) => (
            <Badge key={a!.code} tone="neutral">
              {a!.name}
            </Badge>
          ))}
        </div>
      </div>
      <div className={cn('flex flex-col justify-end gap-3 border-t border-line p-5 sm:col-span-2 sm:flex-row sm:items-end sm:justify-between lg:col-span-1 lg:flex-col lg:items-stretch lg:border-l lg:border-t-0')}>
        {quote ? (
          quote.total !== null ? (
            <div className="lg:text-right">
              <p className="text-[12.5px] text-muted">{quote.unitName}</p>
              <p className="mt-1 text-[22px] font-semibold tabular leading-tight text-navy">{formatVND(quote.total)}</p>
              <p className="text-[12.5px] text-muted">
                {quote.nights} đêm · {crit.adults + crit.childAges.length} khách · đã gồm thuế, phí
              </p>
              {quote.availableUnits <= 3 && <p className="mt-1 text-[12.5px] font-semibold text-promo">Chỉ còn {quote.availableUnits} {villa ? 'căn' : 'phòng'} trống</p>}
            </div>
          ) : (
            <p className="text-[14px] font-semibold text-promo">Hết chỗ ngày đã chọn</p>
          )
        ) : (
          <div className="lg:text-right">
            <p className="text-[12.5px] text-muted">Giá từ</p>
            <p className="text-[22px] font-semibold tabular leading-tight text-navy">{from !== null ? formatVND(from) : 'Liên hệ'}</p>
            <p className="text-[12.5px] text-muted">{villa ? '/ căn / đêm' : '/ phòng / đêm'} · chưa gồm thuế, phí</p>
          </div>
        )}
        <span aria-hidden className="inline-flex h-11 items-center justify-center rounded-button bg-teal px-5 text-[14.5px] font-semibold text-white transition-colors group-hover:bg-teal-hover">
          {quote?.total ? 'Chọn phòng' : 'Xem chi tiết'}
        </span>
      </div>
    </article>
  );
}
