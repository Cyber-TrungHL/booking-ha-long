import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Img } from '@/components/media/Img';
import { cardView } from '@/components/product/ProductCard';
import { BAY_ROUTES, BAY_SOURCE, BayCanvas } from '@/features/scene/BayCanvas';
import type { CatalogIndex } from '@/hooks/useCatalog';
import { useCms } from '@/hooks/useData';
import type { HomeSection } from '@/data/defaults';
import type { CruiseRoute } from '@/types/models';
import { formatVND } from '@/utils/format';
import { MoreLink, Segment } from './parts';
import { pick } from './pick';

export function BayMapSection({ s, cat }: { s: HomeSection; cat: CatalogIndex }) {
  const pinned = useCms('pinned');
  const [route, setRoute] = useState<CruiseRoute>('ha-long');
  const info = BAY_ROUTES.find((r) => r.value === route)!;
  const cruises = useMemo(() => pick(cat.cruises.filter((c) => c.route === route), pinned.cruise).slice(0, 3), [cat.cruises, route, pinned.cruise]);

  return (
    <section className="home-map" aria-labelledby="map-title">
      <div className="home-map-view">
        <BayCanvas route={route} panel />
      </div>

      <div className="home-map-panel">
        {s.eyebrow && <p className="mb-1 text-[15px] font-semibold text-teal">{s.eyebrow}</p>}
        <h2 id="map-title" className="font-serif text-[30px] font-medium leading-[1.12] lg:text-[32px]">
          {s.title}
        </h2>
        {s.subtitle && <p className="mt-2 text-[15px] text-muted">{s.subtitle}</p>}
        <div className="mb-[18px] mt-5">
          <Segment label="Tuyến vịnh" value={route} onChange={setRoute} items={BAY_ROUTES} />
        </div>
        <div aria-live="polite">
          <p className="flex flex-wrap gap-x-2 text-[16px] font-semibold leading-normal text-navy">
            {info.stops.map((x, i) => (
              <span key={x}>
                {x}
                {i < info.stops.length - 1 && (
                  <span className="ml-2 font-normal text-muted" aria-hidden>
                    →
                  </span>
                )}
              </span>
            ))}
          </p>
          <p className="mt-1 text-[15px] text-muted">Khoảng {Math.round(info.km)} km đường biển mỗi chiều</p>
          <ul className="mt-4">
            {cruises.map((c) => {
              const v = cardView({ kind: 'cruise', item: c }, cat);
              return (
                <li key={c.id} className="border-t border-line">
                  <Link to={v.href} className="group grid grid-cols-[72px_1fr] items-center gap-3.5 py-3">
                    <Img src={v.image} alt="" sizes="72px" className="h-[60px] w-[72px] rounded-[10px]" />
                    <span className="text-[14.5px] text-muted">
                      <span className="block text-[16px] font-bold leading-snug text-navy underline-offset-[3px] group-hover:underline">{v.title}</span>
                      {v.price !== null ? (
                        <>
                          <span className="font-bold tabular text-navy">{formatVND(v.price)}</span> {v.unit}
                        </>
                      ) : (
                        'Liên hệ để nhận giá'
                      )}
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
        <div className="border-t border-line pt-1">
          <MoreLink to={`/du-thuyen?tuyen=${route}`} label={`Mọi du thuyền tuyến ${info.label}`} />
        </div>
      </div>
      <p className="home-map-source">{BAY_SOURCE}</p>
    </section>
  );
}
