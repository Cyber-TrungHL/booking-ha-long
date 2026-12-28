import { useLocation } from 'react-router-dom';
import { Seo, breadcrumbLd } from '@/components/seo/Seo';
import { CardSkeleton } from '@/components/ui/primitives';
import { Button } from '@/components/ui/button';
import { ProductCard, type CardItem } from '@/components/product/ProductCard';
import { ListingShell, countBy, useUrlFilters, type FilterDef, type SortOption } from '@/features/listing/filters';
import { CriteriaBar, useCriteria } from '@/features/listing/CriteriaBar';
import { CruiseMapHero } from '@/features/listing/CruiseMapHero';
import { PhotoEmpty } from '@/features/listing/PhotoEmpty';
import { PageHero } from '@/features/scene/PageHero';
import { fromPriceOf, useCatalog, type CatalogIndex } from '@/hooks/useCatalog';
import { operatesOn } from '@/services/inventoryService';
import { ACTIVITY_CATEGORY_LABEL, COMBO_AUDIENCE_LABEL, CRUISE_ACTIVITY_LABEL, CRUISE_ROUTE_LABEL } from '@/constants/labels';
import type { Activity, ActivityCategory, Combo, ComboAudience, Cruise, CruiseActivity, CruiseRoute } from '@/types/models';
import { cn } from '@/utils/format';

const SORTS: SortOption[] = [
  { value: 'goi-y', label: 'Gợi ý cho bạn' },
  { value: 'gia-tang', label: 'Giá thấp đến cao' },
  { value: 'gia-giam', label: 'Giá cao đến thấp' },
  { value: 'danh-gia', label: 'Đánh giá cao nhất' },
];

type Preds<T> = Record<string, (row: T, values: string[]) => boolean>;

/** Áp dụng bộ lọc URL + sắp xếp chung cho các trang dạng lưới thẻ. */
function useFiltered<T extends { featured: boolean; ratingAvg: number; ratingCount: number }>(rows: T[], preds: Preds<T>, price: (r: T) => number) {
  const f = useUrlFilters();
  const active = Object.keys(preds).filter((k) => f.get(k));
  const passAll = (r: T, except?: string) => active.every((k) => k === except || preds[k](r, f.getList(k)));
  const sort = f.get('sap-xep') || 'goi-y';
  const results = rows
    .filter((r) => passAll(r))
    .sort((a, b) => {
      if (sort === 'gia-tang') return price(a) - price(b);
      if (sort === 'gia-giam') return price(b) - price(a);
      if (sort === 'danh-gia') return b.ratingAvg - a.ratingAvg || b.ratingCount - a.ratingCount;
      return Number(b.featured) - Number(a.featured) || b.ratingAvg * Math.log(b.ratingCount + 1) - a.ratingAvg * Math.log(a.ratingCount + 1);
    });
  const others = (k: string) => rows.filter((r) => passAll(r, k));
  return { f, results, others, clear: () => f.clear(Object.keys(preds)) };
}

/** Lưới hai cột ảnh lớn; số kết quả lẻ thì thẻ đầu trải hết chiều rộng để hàng cuối không bị hở. */
function Grid({ cat, items, onClear }: { cat: CatalogIndex; items: CardItem[]; onClear: () => void }) {
  const { search } = useLocation();
  if (!cat.ready)
    return (
      <div className="grid gap-x-8 gap-y-12 sm:grid-cols-2">
        {[0, 1, 2, 3].map((i) => (
          <CardSkeleton key={i} ratio="aspect-[3/2]" />
        ))}
      </div>
    );
  if (!items.length)
    return (
      <PhotoEmpty
        photo="cruise-mist"
        title="Không có kết quả phù hợp"
        description="Thử bỏ bớt bộ lọc hoặc chọn ngày khác để xem thêm lựa chọn."
        action={
          <Button variant="secondary" size="lg" onClick={onClear}>
            Xoá bộ lọc
          </Button>
        }
      />
    );
  const odd = items.length % 2 === 1;
  return (
    <ul className="grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:gap-y-14">
      {items.map((it, i) => {
        const lead = odd && i === 0;
        return (
          <li key={it.item.id} className={cn(lead && 'sm:col-span-2')}>
            <ProductCard data={it} cat={cat} search={search} className={lead ? 'sm:[&_h3]:font-serif sm:[&_h3]:text-[30px] sm:[&_h3]:font-medium' : undefined} ratio={lead ? 'aspect-[3/2] sm:aspect-[2/1] xl:aspect-[2.4/1]' : undefined} sizes={lead ? '(min-width: 1024px) 85vw, 110vw' : '(min-width: 640px) 45vw, 110vw'} />
          </li>
        );
      })}
    </ul>
  );
}

/* ============================== DU THUYỀN ============================== */
const DURATIONS = [
  { value: '4h', label: '4 tiếng', match: (c: Cruise) => c.itineraries.some((i) => i.durationHours === 4) },
  { value: '6h', label: '6 tiếng', match: (c: Cruise) => c.itineraries.some((i) => i.durationHours === 6) },
  { value: '8h', label: '8 tiếng', match: (c: Cruise) => c.itineraries.some((i) => i.durationHours === 8) },
  { value: '2d1n', label: '2 ngày 1 đêm', match: (c: Cruise) => c.itineraries.some((i) => i.code === '2d1n') },
  { value: '3d2n', label: '3 ngày 2 đêm', match: (c: Cruise) => c.itineraries.some((i) => i.code === '3d2n') },
];
const TYPES = [
  { value: 'overnight', label: 'Ngủ đêm', match: (c: Cruise) => c.type === 'overnight' && !c.privateCharter },
  { value: 'day', label: 'Trong ngày', match: (c: Cruise) => c.type === 'day' },
  { value: 'private', label: 'Thuê riêng nguyên tàu', match: (c: Cruise) => c.privateCharter },
];

export function CruiseListingPage() {
  const cat = useCatalog();
  const price = (c: Cruise) => fromPriceOf('cruise', c.id, cat) ?? 0;
  const preds: Preds<Cruise> = {
    loai: (c, v) => v.some((x) => TYPES.find((t) => t.value === x)?.match(c)),
    tuyen: (c, v) => v.includes(c.route),
    'thoi-gian': (c, v) => v.some((x) => DURATIONS.find((d) => d.value === x)?.match(c)),
    sao: (c, v) => c.stars >= Number(v[0]),
    'hoat-dong': (c, v) => v.every((x) => c.activities.includes(x as CruiseActivity)),
    gia: (c, v) => price(c) <= Number(v[0]),
    diem: (c, v) => c.ratingCount > 0 && c.ratingAvg >= Number(v[0]),
  };
  const { results, others, clear } = useFiltered(cat.cruises, preds, price);
  const byRoute = others('tuyen');
  const counts = Object.fromEntries(Object.keys(CRUISE_ROUTE_LABEL).map((r) => [r, byRoute.filter((c) => c.route === r).length])) as Record<CruiseRoute, number>;
  const acts = [...new Set(cat.cruises.flatMap((c) => c.activities))];
  const defs: FilterDef[] = [
    { key: 'loai', label: 'Loại hình', type: 'multi', options: countBy(others('loai'), TYPES, (c, v) => TYPES.find((t) => t.value === v)!.match(c)) },
    { key: 'tuyen', label: 'Tuyến vịnh', type: 'multi', options: countBy(others('tuyen'), (Object.keys(CRUISE_ROUTE_LABEL) as CruiseRoute[]).map((r) => ({ value: r, label: CRUISE_ROUTE_LABEL[r] })), (c, v) => c.route === v) },
    { key: 'thoi-gian', label: 'Thời lượng', type: 'multi', options: countBy(others('thoi-gian'), DURATIONS, (c, v) => DURATIONS.find((d) => d.value === v)!.match(c)) },
    { key: 'sao', label: 'Hạng sao', type: 'single', options: countBy(others('sao'), [5, 4].map((s) => ({ value: String(s), label: `Từ ${s} sao` })), (c, v) => c.stars >= Number(v)) },
    { key: 'gia', label: 'Giá từ (mỗi khách / cabin)', type: 'price', max: Math.ceil(Math.max(1_000_000, ...cat.cruises.filter((c) => !c.privateCharter).map(price)) / 500_000) * 500_000, step: 250_000 },
    { key: 'hoat-dong', label: 'Hoạt động', type: 'multi', options: countBy(others('hoat-dong'), acts.map((a) => ({ value: a, label: CRUISE_ACTIVITY_LABEL[a] })), (c, v) => c.activities.includes(v as CruiseActivity)) },
    { key: 'diem', label: 'Điểm đánh giá', type: 'single', options: countBy(others('diem'), [{ value: '4.5', label: 'Từ 4,5 / 5' }, { value: '4', label: 'Từ 4 / 5' }], (c, v) => c.ratingCount > 0 && c.ratingAvg >= Number(v)) },
  ];
  return (
    <>
      <Seo title="Du thuyền Hạ Long ngủ đêm và trong ngày" description="So sánh du thuyền vịnh Hạ Long, Lan Hạ, Bái Tử Long: lịch trình chi tiết, hạng cabin, giá theo ngày khởi hành." jsonLd={breadcrumbLd([{ name: 'Trang chủ', path: '/' }, { name: 'Du thuyền', path: '/du-thuyen' }])} />
      <ListingShell
        defs={defs}
        sorts={SORTS}
        total={results.length}
        unitLabel="du thuyền"
        header={<CruiseMapHero counts={counts} />}
      >
        <Grid cat={cat} items={results.map((c) => ({ kind: 'cruise', item: c }))} onClear={clear} />
      </ListingShell>
    </>
  );
}

/* ============================== TOUR & VÉ ============================== */
export function ActivityListingPage({ ticketsOnly }: { ticketsOnly?: boolean }) {
  const cat = useCatalog();
  const crit = useCriteria();
  const price = (a: Activity) => fromPriceOf('activity', a.id, cat) ?? 0;
  const rows = cat.activities.filter((a) => (!ticketsOnly || a.type === 'ticket') && (!crit.date || operatesOn(a, crit.date)));
  const preds: Preds<Activity> = {
    loai: (a, v) => v.includes(a.category),
    kieu: (a, v) => v.includes(a.type),
    'khu-vuc': (a, v) => v.includes(cat.areas.find((x) => x.id === a.areaId)?.slug ?? ''),
    'thoi-luong': (a, v) => v.some((x) => (x === 'nua-ngay' ? a.durationHours <= 5 : a.durationHours > 5)),
    gia: (a, v) => price(a) <= Number(v[0]),
    diem: (a, v) => a.ratingCount > 0 && a.ratingAvg >= Number(v[0]),
  };
  const { results, others, clear } = useFiltered(rows, preds, price);
  const cats = [...new Set(cat.activities.map((a) => a.category))] as ActivityCategory[];
  const defs: FilterDef[] = [
    { key: 'loai', label: 'Danh mục', type: 'multi', options: countBy(others('loai'), cats.map((k) => ({ value: k, label: ACTIVITY_CATEGORY_LABEL[k] })), (a, v) => a.category === v) },
    ...(ticketsOnly
      ? []
      : [
          {
            key: 'kieu',
            label: 'Hình thức',
            type: 'multi' as const,
            options: countBy(
              others('kieu'),
              [
                { value: 'ticket', label: 'Vé tham quan, vui chơi' },
                { value: 'tour', label: 'Tour có hướng dẫn' },
              ],
              (a, v) => a.type === v,
            ),
          },
        ]),
    { key: 'khu-vuc', label: 'Khu vực', type: 'multi', options: countBy(others('khu-vuc'), cat.areas.filter((x) => rows.some((a) => a.areaId === x.id)).map((x) => ({ value: x.slug, label: x.name })), (a, v) => cat.areas.find((x) => x.id === a.areaId)?.slug === v) },
    {
      key: 'thoi-luong',
      label: 'Thời lượng',
      type: 'multi',
      options: countBy(
        others('thoi-luong'),
        [
          { value: 'nua-ngay', label: 'Đến nửa ngày' },
          { value: 'ca-ngay', label: 'Cả ngày' },
        ],
        (a, v) => (v === 'nua-ngay' ? a.durationHours <= 5 : a.durationHours > 5),
      ),
    },
    { key: 'gia', label: 'Giá mỗi khách', type: 'price', max: Math.ceil(Math.max(500_000, ...cat.activities.map(price)) / 100_000) * 100_000, step: 50_000 },
    { key: 'diem', label: 'Điểm đánh giá', type: 'single', options: countBy(others('diem'), [{ value: '4.5', label: 'Từ 4,5 / 5' }, { value: '4', label: 'Từ 4 / 5' }], (a, v) => a.ratingCount > 0 && a.ratingAvg >= Number(v)) },
  ];
  const path = ticketsOnly ? '/ve-vui-choi' : '/tour';
  return (
    <>
      <Seo
        title={ticketsOnly ? 'Vé vui chơi, tham quan Hạ Long' : 'Tour & vé tham quan Hạ Long'}
        description="Vé cáp treo, công viên, tour kayak, làng chài, ẩm thực và Yên Tử – chọn ngày, khung giờ và nhận voucher điện tử."
        jsonLd={breadcrumbLd([{ name: 'Trang chủ', path: '/' }, { name: ticketsOnly ? 'Vé vui chơi' : 'Tour & vé', path }])}
      />
      <ListingShell
        defs={defs}
        sorts={SORTS}
        total={results.length}
        unitLabel="trải nghiệm"
        header={
          <PageHero
            photo={ticketsOnly ? 'cable-car-bay' : 'kayak-bay'}
            crumbs={[{ label: 'Trang chủ', to: '/' }, { label: ticketsOnly ? 'Vé vui chơi' : 'Tour & vé' }]}
            title={ticketsOnly ? 'Vé vui chơi & tham quan' : 'Tour & trải nghiệm tại Hạ Long'}
            intro="Chọn ngày sử dụng để chỉ hiển thị những trải nghiệm hoạt động vào ngày đó. Giá theo từng khách, trẻ em có giá riêng."
            dock={<CriteriaBar dock mode="date" className="max-w-2xl max-sm:flex-row max-sm:items-center" />}
          />
        }
      >
        <Grid cat={cat} items={results.map((a) => ({ kind: 'activity', item: a }))} onClear={clear} />
      </ListingShell>
    </>
  );
}

/* ============================== COMBO ============================== */
export function ComboListingPage() {
  const cat = useCatalog();
  const preds: Preds<Combo> = {
    'doi-tuong': (c, v) => v.some((x) => c.audiences.includes(x as ComboAudience)),
    'so-ngay': (c, v) => v.includes(String(c.days)),
    gia: (c, v) => c.pricePerAdult <= Number(v[0]),
  };
  const { results, others, clear } = useFiltered(cat.combos, preds, (c) => c.pricePerAdult);
  const days = [...new Set(cat.combos.map((c) => c.days))].sort();
  const defs: FilterDef[] = [
    { key: 'doi-tuong', label: 'Dành cho', type: 'multi', options: countBy(others('doi-tuong'), (Object.keys(COMBO_AUDIENCE_LABEL) as ComboAudience[]).map((k) => ({ value: k, label: COMBO_AUDIENCE_LABEL[k] })), (c, v) => c.audiences.includes(v as ComboAudience)) },
    { key: 'so-ngay', label: 'Thời gian', type: 'multi', options: countBy(others('so-ngay'), days.map((d) => ({ value: String(d), label: `${d} ngày ${d - 1} đêm` })), (c, v) => String(c.days) === v) },
    { key: 'gia', label: 'Giá mỗi người lớn', type: 'price', max: Math.ceil(Math.max(1_000_000, ...cat.combos.map((c) => c.pricePerAdult)) / 500_000) * 500_000, step: 250_000 },
  ];
  return (
    <>
      <Seo title="Combo du lịch Hạ Long trọn gói" description="Combo khách sạn, du thuyền, vé tham quan và xe đưa đón Hạ Long – tiết kiệm so với đặt lẻ, giá minh bạch theo người." jsonLd={breadcrumbLd([{ name: 'Trang chủ', path: '/' }, { name: 'Combo', path: '/combo' }])} />
      <ListingShell
        defs={defs}
        sorts={SORTS}
        total={results.length}
        unitLabel="combo"
        header={
          <PageHero
            photo="cruise-bay"
            crumbs={[{ label: 'Trang chủ', to: '/' }, { label: 'Combo' }]}
            title="Combo du lịch Hạ Long"
            intro="Nơi ở, du thuyền, vé và xe đã được ghép sẵn theo lịch trình hợp lý. Mức tiết kiệm được tính từ giá lẻ của từng dịch vụ trong combo."
            dock={<CriteriaBar dock mode="date" dateLabel="Ngày khởi hành" className="max-w-2xl max-sm:flex-row max-sm:items-center" />}
          />
        }
      >
        <Grid cat={cat} items={results.map((c) => ({ kind: 'combo', item: c }))} onClear={clear} />
      </ListingShell>
    </>
  );
}
