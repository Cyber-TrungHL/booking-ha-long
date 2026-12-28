import { useMemo } from 'react';
import { BAY_ROUTES, BAY_SOURCE, BayCanvas } from '@/features/scene/BayCanvas';
import { bayPoint } from '@/features/scene/bayGeo';
import { useScene3D } from '@/features/scene/scene3d';
import type { Cruise, Itinerary } from '@/types/models';
import { visits } from './tripText';

/**
 * Bản đồ vịnh 3D với tuyến của du thuyền. Chỉ vẽ tuyến và số km khi lịch trình thật sự ghé các điểm của tuyến đó;
 * du thuyền đi điểm khác thì chỉ ghim bến khởi hành.
 */
export function RouteMap({ c, it, port }: { c: Cruise; it: Itinerary; port: string }) {
  const { on } = useScene3D();
  const info = BAY_ROUTES.find((r) => r.value === c.route);
  const drawn = !!info && visits(it.days, info.stops.slice(1));
  const { lat, lng } = c.location;
  const pin = useMemo(() => {
    const at = bayPoint({ lat, lng });
    return at ? { name: port, at } : undefined;
  }, [lat, lng, port]);
  if (!drawn && !pin) return null;
  // Ảnh tĩnh thay bản đồ vẽ sẵn tuyến Hạ Long nên chỉ dùng cho tuyến đó
  const poster = drawn && c.route === 'ha-long';
  return (
    <figure className="mb-12">
      {(on || poster) && <div className="trip-map mb-5">{drawn ? <BayCanvas key="route" route={c.route} poster={poster} /> : <BayCanvas key="port" route={null} at={pin!.at} pin={pin} poster={false} />}</div>}
      <figcaption>
        {drawn ? (
          <>
            <p className="flex flex-wrap gap-x-2.5 text-[18px] font-bold leading-snug text-navy">
              {info.stops.map((x, i) => (
                <span key={x}>
                  {x}
                  {i < info.stops.length - 1 && (
                    <span className="ml-2.5 font-normal text-muted" aria-hidden>
                      →
                    </span>
                  )}
                </span>
              ))}
            </p>
            <p className="mt-1 text-[16px] text-muted">Khoảng {Math.round(info.km)} km đường biển mỗi chiều</p>
          </>
        ) : (
          <p className="text-[18px] font-bold leading-snug text-navy">Tàu khởi hành từ {port}</p>
        )}
        {(on || poster) && <p className="mt-2 text-[13px] leading-normal text-muted">{drawn ? BAY_SOURCE : BAY_SOURCE.replace(' Lộ trình minh hoạ.', '')}</p>}
      </figcaption>
    </figure>
  );
}
