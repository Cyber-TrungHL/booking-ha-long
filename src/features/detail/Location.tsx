import { lazy, Suspense, useEffect, useRef, useState } from 'react';
import { ExternalLink, MapPin } from 'lucide-react';
import type { GeoPoint, NearbyPlace } from '@/types/models';
import { Note } from './parts';

const MapView = lazy(() => import('./MapView'));

const KIND: Record<NearbyPlace['kind'], string> = { attraction: 'Tham quan', beach: 'Bãi biển', transport: 'Di chuyển', food: 'Ăn uống', shopping: 'Mua sắm' };

/** Khối vị trí: bản đồ chỉ tải khi cuộn tới, kèm địa chỉ, chỉ đường và địa điểm lân cận. */
export function LocationBlock({ location, address, label, nearby = [] }: { location: GeoPoint; address: string; label: string; nearby?: NearbyPlace[] }) {
  const ref = useRef<HTMLDivElement>(null);
  const [show, setShow] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && (setShow(true), io.disconnect()), { rootMargin: '300px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const dir = `https://www.google.com/maps/dir/?api=1&destination=${location.lat},${location.lng}`;
  return (
    <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
      <div ref={ref} className="relative z-0 aspect-[16/10] overflow-hidden rounded-card bg-mist ring-1 ring-line">
        {show && (
          <Suspense fallback={<div className="size-full skeleton" />}>
            <MapView location={location} label={label} />
          </Suspense>
        )}
      </div>
      <div>
        <p className="flex gap-2.5 text-[15px] text-ink">
          <MapPin className="mt-0.5 size-5 shrink-0 text-teal" aria-hidden />
          {address}
        </p>
        <a href={dir} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex items-center gap-1.5 text-[14.5px] font-semibold text-teal hover:underline">
          Chỉ đường trên Google Maps
          <ExternalLink className="size-4" aria-hidden />
        </a>
        {location.approximate && (
          <div className="mt-4">
            <Note>Vị trí trên bản đồ là gần đúng (dữ liệu mẫu). Địa chỉ chính xác được gửi kèm xác nhận đặt chỗ.</Note>
          </div>
        )}
        {nearby.length > 0 && (
          <ul className="mt-5 divide-y divide-line">
            {nearby.map((n) => (
              <li key={n.name} className="flex items-center justify-between gap-4 py-2.5 text-[14.5px]">
                <span>
                  {n.name}
                  <span className="ml-2 text-[12.5px] text-subtle">{KIND[n.kind]}</span>
                </span>
                <span className="shrink-0 tabular-nums text-muted">{n.distanceKm < 1 ? `${Math.round(n.distanceKm * 1000)} m` : `${n.distanceKm.toString().replace('.', ',')} km`}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
