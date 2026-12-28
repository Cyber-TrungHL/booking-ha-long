import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react';
import { ExternalLink, MapPin } from 'lucide-react';
import { Segment } from '@/features/home/parts';
import { BAY_SOURCE, BayCanvas } from '@/features/scene/BayCanvas';
import { bayPoint } from '@/features/scene/bayGeo';
import { useScene3D } from '@/features/scene/scene3d';
import type { CruiseRoute, GeoPoint, NearbyPlace } from '@/types/models';
import { cn } from '@/utils/format';
import { distance } from './distance';
import { Note } from './parts';
import '@/styles/stay.css';

const MapView = lazy(() => import('./MapView'));

const KIND: Record<NearbyPlace['kind'], string> = { attraction: 'Tham quan', beach: 'Bãi biển', transport: 'Di chuyển', food: 'Ăn uống', shopping: 'Mua sắm' };

type View = 'bay' | 'street';

/**
 * Khối vị trí: địa chỉ, bản đồ, chỉ đường và địa điểm lân cận.
 * - `bay`: xem được trên bản đồ vịnh 3D (mặc định tắt, vì mỗi trang chỉ nên có một BayCanvas).
 * - `route`: kèm `bay`, vẽ thêm lộ trình du thuyền trên bản đồ vịnh.
 */
export function LocationBlock({ location, address, label, nearby = [], bay = false, route = null }: { location: GeoPoint; address: string; label: string; nearby?: NearbyPlace[]; bay?: boolean; route?: CruiseRoute | null }) {
  const { on } = useScene3D();
  const pin = useMemo(() => {
    const at = bay ? bayPoint(location) : null;
    return at && { name: label, at };
  }, [bay, location, label]);
  const [choice, setChoice] = useState<View>('bay');
  const can3D = !!pin && on;
  const view: View = can3D ? choice : 'street';
  const dir = `https://www.google.com/maps/dir/?api=1&destination=${location.lat},${location.lng}`;
  const note = location.approximate && <Note>Vị trí trên bản đồ là gần đúng (dữ liệu mẫu). Địa chỉ chính xác được gửi kèm xác nhận đặt chỗ.</Note>;

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-4">
        <div className="min-w-0">
          <p className="flex gap-2.5 text-[16px] text-ink">
            <MapPin className="mt-0.5 size-5 shrink-0 text-teal" aria-hidden />
            {address}
          </p>
          <a href={dir} target="_blank" rel="noopener noreferrer" className="ml-[30px] inline-flex min-h-11 items-center gap-1.5 text-[15px] font-semibold text-teal hover:underline">
            Chỉ đường trên Google Maps
            <ExternalLink className="size-4" aria-hidden />
          </a>
        </div>
        {can3D && (
          <div className="max-sm:w-full">
            <Segment<View>
              label="Kiểu bản đồ"
              value={view}
              onChange={setChoice}
              items={[
                { value: 'bay', label: 'Toàn cảnh vịnh' },
                { value: 'street', label: 'Bản đồ đường' },
              ]}
            />
          </div>
        )}
      </div>

      <div className="stay-map relative isolate mt-5 h-[min(104vw,440px)] overflow-hidden rounded-[18px] bg-mist lg:h-[500px]">{view === 'bay' && pin ? <BayCanvas route={route} at={pin.at} pin={pin} poster={route === 'ha-long'} /> : <StreetMap location={location} label={label} />}</div>
      {view === 'bay' && <p className="mt-2.5 text-[13px] leading-relaxed text-muted">{BAY_SOURCE}</p>}

      {nearby.length > 0 ? (
        <div className={cn('mt-8 grid gap-x-12 gap-y-6', note && 'lg:grid-cols-[1.35fr_1fr]')}>
          <div>
            <h3 className="text-[17px] font-bold text-navy">Gần đó có gì</h3>
            <ul className="mt-2 divide-y divide-line">
              {nearby.map((n) => (
                <li key={n.name} className="flex items-baseline justify-between gap-4 py-3 text-[16px]">
                  <span className="text-ink">
                    {n.name}
                    <span className="ml-2.5 text-[14px] text-muted">{KIND[n.kind]}</span>
                  </span>
                  <span className="shrink-0 font-semibold tabular-nums text-navy">{distance(n.distanceKm)}</span>
                </li>
              ))}
            </ul>
          </div>
          {note && <div className="lg:pt-10">{note}</div>}
        </div>
      ) : (
        note && <div className="mt-5">{note}</div>
      )}
    </div>
  );
}

/** Bản đồ đường phố, chỉ tải khi cuộn tới. */
function StreetMap({ location, label }: { location: GeoPoint; label: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [show, setShow] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && (setShow(true), io.disconnect()), { rootMargin: '300px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const loading = <div className="size-full skeleton" />;
  return (
    <div ref={ref} className="absolute inset-0 z-0">
      {show ? (
        <Suspense fallback={loading}>
          <MapView location={location} label={label} />
        </Suspense>
      ) : (
        loading
      )}
    </div>
  );
}
