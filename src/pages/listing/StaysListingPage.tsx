import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Check } from 'lucide-react';
import { Seo, breadcrumbLd } from '@/components/seo/Seo';
import { Img } from '@/components/media/Img';
import { Skeleton } from '@/components/ui/primitives';
import { PageHero } from '@/features/scene/PageHero';
import { ReliefPhoto } from '@/features/scene/ReliefPhoto';
import { useTilt } from '@/features/scene/useTilt';
import { Button } from '@/components/ui/button';
import { FavoriteButton, RatingInline } from '@/components/product/ProductCard';
import { ListingShell, countBy, useUrlFilters, type FilterDef } from '@/features/listing/filters';
import { CriteriaBar, useCriteria } from '@/features/listing/CriteriaBar';
import { useStayQuotes, type StayQuote } from '@/features/listing/useStayQuotes';
import { PhotoEmpty } from '@/features/listing/PhotoEmpty';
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
            photo={villa ? 'tuan-chau' : 'hon-gai-aerial'}
            position={villa ? '50% 24%' : undefined}
            crumbs={[{ label: 'Trang chủ', to: '/' }, { label: villa ? 'Villa' : 'Khách sạn' }]}
            title={title}
            intro="Chọn ngày để xem phòng trống và tổng giá đã gồm thuế, phí."
            dock={<CriteriaBar dock mode="range" roomsLabel={villa ? undefined : 'Phòng'} className="max-w-4xl" />}
          />
        }
      >
        {!cat.ready ? (
          <div className="grid gap-12" aria-hidden>
            {[0, 1, 2].map((i) => (
              <div key={i} className="grid gap-5 sm:grid-cols-[46%_1fr] sm:gap-8">
                <Skeleton className="aspect-[3/2] w-full rounded-[18px]" />
                <div className="space-y-3 self-center">
                  <Skeleton className="h-7 w-3/4" />
                  <Skeleton className="h-4 w-1/2" />
                  <Skeleton className="h-4 w-full" />
                </div>
              </div>
            ))}
          </div>
        ) : results.length ? (
          <ul className="grid gap-12 lg:gap-14">
            {results.map((p, i) => (
              <li key={p.id}>
                <StayRow p={p} cat={cat} quote={quotes?.get(p.id)} villa={villa} lead={i === 0} />
              </li>
            ))}
          </ul>
        ) : (
          <PhotoEmpty
            photo="cruise-mist"
            title={hasDates ? 'Không còn chỗ phù hợp với ngày và số khách đã chọn' : 'Không có kết quả phù hợp'}
            description={hasDates ? 'Thử đổi ngày, giảm số khách mỗi phòng hoặc bỏ bớt bộ lọc.' : 'Thử bỏ bớt bộ lọc để xem thêm lựa chọn.'}
            action={
              <Button variant="secondary" size="lg" onClick={() => f.clear([...Object.keys(preds), Q.checkIn, Q.checkOut])}>
                Xoá ngày và bộ lọc
              </Button>
            }
          />
        )}
        {soldOut.length > 0 && (
          <p className="mt-12 rounded-[18px] bg-ivory px-6 py-5 text-[15px] leading-relaxed text-ink">
            {soldOut.length} {villa ? 'villa' : 'chỗ nghỉ'} đã hết chỗ cho ngày bạn chọn: {soldOut.map((p) => p.name).join(', ')}.
          </p>
        )}
      </ListingShell>
    </>
  );
}

/** Một nơi ở: ảnh lớn, tên, vài điểm chính, giá và một nút. `lead`: kết quả đầu tiên, ảnh có chiều sâu trải hết chiều rộng. */
function StayRow({ p, cat, quote, villa, lead }: { p: Property; cat: CatalogIndex; quote?: StayQuote; villa: boolean; lead: boolean }) {
  const crit = useCriteria();
  const tilt = useTilt();
  const area = cat.areas.find((a) => a.id === p.areaId);
  const from = fromPriceOf('property', p.id, cat);
  const href = `${villa ? '/villa' : '/khach-san'}/${p.slug}${location.search}`;
  const order = villa ? VILLA_AMENITIES : HOTEL_AMENITIES;
  const amen = [...p.amenityCodes]
    .sort((a, b) => (order.indexOf(a) === -1 ? 99 : order.indexOf(a)) - (order.indexOf(b) === -1 ? 99 : order.indexOf(b)))
    .map((c) => AMENITIES.find((a) => a.code === c)?.name)
    .filter(Boolean)
    .slice(0, 4);
  const facts = [PROPERTY_TYPE_LABEL[p.type], p.stars ? `${p.stars} sao` : '', area?.name, villa ? `${p.bedrooms} phòng ngủ` : '', villa ? `${p.stdGuests}–${p.maxGuests} khách` : ''].filter(Boolean).join(', ');
  const photo = p.images[0];
  const alt = photo?.alt ?? p.name;
  const save = <FavoriteButton kind="stay" id={p.id} name={p.name} className="absolute right-3 top-3 z-[2] size-11" />;

  return (
    <article className={cn('card3d group grid gap-y-5', !lead && 'gap-x-8 sm:grid-cols-[minmax(0,46%)_1fr] xl:gap-x-10')} {...(lead ? undefined : tilt)}>
      {lead ? (
        <div className="list-photo sm:aspect-[2/1] xl:aspect-[2.4/1]">
          {photo ? <ReliefPhoto src={photo.src} alt={alt} priority sizes="(min-width: 1024px) 80vw, 100vw" /> : <Img src={null} alt={alt} className="absolute inset-0 size-full" />}
          {save}
        </div>
      ) : (
        <div className="home-tilt sm:aspect-auto sm:h-full sm:min-h-[260px] xl:min-h-[330px]">
          <Img src={photo?.src} alt={alt} sizes="(min-width: 640px) 50vw, 110vw" className="home-tilt-img" />
          {save}
        </div>
      )}
      <div className={cn('flex min-w-0 flex-col', lead ? 'gap-x-14 gap-y-5 md:flex-row md:justify-between' : 'xl:py-2')}>
        <div className={cn('min-w-0', lead && 'md:max-w-[560px]')}>
          <h3 className="list-stay-name" data-lead={lead}>
            <Link to={href} className="underline-offset-4 after:absolute after:inset-0 after:content-[''] group-hover:underline">
              {p.name}
            </Link>
          </h3>
          <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[15px] text-muted">
            {facts}
            <RatingInline value={p.ratingAvg} count={p.ratingCount} />
          </p>
          <p className="mt-3 line-clamp-2 text-[16px] leading-relaxed text-ink">{p.shortDescription}</p>
          <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-[15px] text-ink">
            {p.highlights.slice(0, 3).map((h) => (
              <li key={h} className="inline-flex items-center gap-1.5">
                <Check className="size-4 shrink-0 text-success" aria-hidden /> {h}
              </li>
            ))}
          </ul>
          {amen.length > 0 && <p className="mt-2 text-[15px] text-muted">Tiện ích: {amen.join(', ')}</p>}
        </div>
        <div className={cn('mt-auto flex items-end justify-between gap-x-5', lead ? 'shrink-0 md:mt-0 md:w-[250px] md:flex-col md:items-stretch md:justify-start md:gap-y-4' : 'pt-5')}>
          {quote ? (
            quote.total !== null ? (
              <div>
                <p className="text-[15px] text-muted">{quote.unitName}</p>
                <p className="text-[24px] font-bold leading-tight tabular text-navy">{formatVND(quote.total)}</p>
                <p className="text-[14px] text-muted">
                  {quote.nights} đêm, {crit.adults + crit.childAges.length} khách, đã gồm thuế, phí
                </p>
                {quote.availableUnits <= 3 && (
                  <p className="mt-0.5 text-[15px] font-bold text-danger">
                    Chỉ còn {quote.availableUnits} {villa ? 'căn' : 'phòng'} trống
                  </p>
                )}
              </div>
            ) : (
              <p className="text-[16px] font-bold text-danger">Hết chỗ ngày đã chọn</p>
            )
          ) : (
            <div>
              <p className="text-[15px] text-muted">{from !== null ? 'Giá từ' : 'Giá'}</p>
              <p className="text-[24px] font-bold leading-tight tabular text-navy">{from !== null ? formatVND(from) : 'Liên hệ'}</p>
              <p className="text-[14px] text-muted">mỗi {villa ? 'căn' : 'phòng'} mỗi đêm, chưa gồm thuế, phí</p>
            </div>
          )}
          <span aria-hidden className="inline-flex h-12 items-center justify-center gap-2 rounded-button bg-teal px-6 text-[16px] font-bold text-white transition-colors group-hover:bg-teal-hover shrink-0">
            {quote?.total ? 'Chọn phòng' : 'Xem chi tiết'} <ArrowRight className="size-[18px]" />
          </span>
        </div>
      </div>
    </article>
  );
}
