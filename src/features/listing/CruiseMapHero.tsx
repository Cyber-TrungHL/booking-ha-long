import { Img } from '@/components/media/Img';
import { Breadcrumb } from '@/components/ui/primitives';
import { BAY_ROUTES, BAY_SOURCE, BayCanvas } from '@/features/scene/BayCanvas';
import { MotionButton } from '@/features/scene/PageHero';
import { useScene3D } from '@/features/scene/scene3d';
import { useMediaQuery } from '@/hooks/useData';
import { useOverlayHeader } from '@/stores/heroStore';
import type { CruiseRoute } from '@/types/models';
import { cn } from '@/utils/format';
import { CriteriaBar } from './CriteriaBar';
import { useUrlFilters } from './filters';
import '@/styles/list.css';

/** Máy không chạy được 3D: ảnh bản đồ có sẵn vẽ tuyến Hạ Long, hai tuyến kia thay bằng ảnh thật của vịnh đó */
const STILL: Partial<Record<CruiseRoute, string>> = { 'lan-ha': 'lan-ha', 'bai-tu-long': 'bai-tu-long-2' };

/** Mở đầu trang du thuyền: bản đồ vịnh 3D. Chọn tuyến ở đây cũng chính là bộ lọc `tuyen` của danh sách bên dưới. */
export function CruiseMapHero({ counts }: { counts: Record<CruiseRoute, number> }) {
  useOverlayHeader();
  const f = useUrlFilters();
  const { on } = useScene3D();
  const narrow = useMediaQuery('(max-width: 900px)');
  const picked = BAY_ROUTES.filter((r) => f.getList('tuyen').includes(r.value));
  const one = picked.length === 1 ? picked[0] : null;
  const total = BAY_ROUTES.reduce((s, r) => s + counts[r.value], 0);
  const items = [{ value: null, label: 'Tất cả tuyến', count: total }, ...BAY_ROUTES.map((r) => ({ value: r.value, label: r.label, count: counts[r.value] }))];
  // Chọn từ hai tuyến trở lên (ở cột lọc) thì không nút nào đang bật
  const at = picked.length > 1 ? -1 : items.findIndex((x) => x.value === (one?.value ?? null));

  return (
    <section data-hero className="list-map" aria-labelledby="page-title">
      <div className="list-map-view" data-soft={on}>
        {/* Đổi key khi bỏ chọn tuyến: BayCanvas chỉ quay lại khung nhìn toàn vịnh khi gắn lại */}
        <BayCanvas key={one ? 'tuyen' : 'tat-ca'} route={one?.value ?? null} at={narrow ? [0.372, 0.36] : [0.412, 0.375]} panel />
        {!on && one && STILL[one.value] && <Img src={STILL[one.value]} alt="" priority sizes="100vw" className="absolute inset-0 size-full" />}
        <div className="list-map-veil" aria-hidden />
        <MotionButton className="list-map-motion" />
      </div>

      <div className="list-map-panel">
        <Breadcrumb items={[{ label: 'Trang chủ', to: '/' }, { label: 'Du thuyền' }]} className="mb-2 max-sm:hidden" />
        <h1 id="page-title" className="font-serif text-[31px] font-medium leading-[1.12] lg:text-[36px]">
          Du thuyền trên vịnh Hạ Long
        </h1>
        <p className="mt-2 text-[15px] leading-normal text-muted">Xem lịch trình từng giờ, hạng cabin và giá theo đúng ngày khởi hành bạn chọn.</p>
        <div
          role="radiogroup"
          aria-label="Tuyến vịnh"
          className="mt-4 grid grid-cols-2 gap-1 sm:max-[900px]:grid-cols-4 min-[901px]:-mx-2 min-[901px]:grid-cols-1 min-[901px]:gap-0"
          onKeyDown={(e) => {
            const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
            if (!step) return;
            e.preventDefault();
            const next = (Math.max(at, 0) + step + items.length) % items.length;
            f.setValue('tuyen', items[next].value);
            e.currentTarget.querySelectorAll<HTMLButtonElement>('button')[next].focus();
          }}
        >
          {items.map((it, i) => (
            <button
              key={it.label}
              type="button"
              role="radio"
              aria-checked={i === at}
              tabIndex={i === Math.max(at, 0) ? 0 : -1}
              onClick={() => f.setValue('tuyen', it.value)}
              className={cn('flex min-h-11 items-center justify-between gap-2 rounded-[11px] px-3 text-left text-[16px] font-bold transition-colors', i === at ? 'bg-teal text-white' : 'text-navy max-[900px]:bg-mist hover:bg-mist hover:text-teal')}
            >
              {it.label}
              <span className={cn('text-[14px] font-medium tabular', i === at ? 'text-white/90' : 'text-muted')}>
                {it.count} <span className="max-[900px]:sr-only">du thuyền</span>
              </span>
            </button>
          ))}
        </div>
        <p className="mt-3 text-[15px] leading-normal text-muted min-[901px]:min-h-[45px]" aria-live="polite">
          {one ? (
            <>
              <span className="font-semibold text-navy">{one.stops.join(' → ')}</span>, khoảng {Math.round(one.km)} km đường biển mỗi chiều
            </>
          ) : picked.length > 1 ? (
            `Đang xem ${picked.map((r) => r.label).join(' và ')}. Chọn một tuyến để xem lộ trình.`
          ) : (
            `Chọn một tuyến để xem ${on ? 'lộ trình trên bản đồ' : 'các điểm dừng'}.`
          )}
        </p>
      </div>

      <div className="list-map-dock">
        <CriteriaBar dock mode="date" dateLabel="Ngày khởi hành" className="flex-row items-center" />
      </div>
      <p className="list-map-source">{BAY_SOURCE}</p>
    </section>
  );
}
