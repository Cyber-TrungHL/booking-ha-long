import { useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { Link } from 'react-router-dom';
import { Minus, Plus, RotateCcw, RotateCw } from 'lucide-react';
import { Img } from '@/components/media/Img';
import { cardView } from '@/components/product/ProductCard';
import type { CatalogIndex } from '@/hooks/useCatalog';
import { useCms } from '@/hooks/useData';
import type { HomeSection } from '@/data/defaults';
import type { CruiseRoute } from '@/types/models';
import { cn, formatVND } from '@/utils/format';
import bay from './bay.json';
import { MoreLink, Segment } from './parts';
import { pick } from './pick';
import { useScene3D, useSceneView } from './scene3d';

const ROUTES: { value: CruiseRoute; label: string; stops: string[] }[] = [
  { value: 'ha-long', label: 'Hạ Long', stops: ['Cảng Tuần Châu', 'Hang Sửng Sốt', 'Đảo Ti Tốp'] },
  { value: 'lan-ha', label: 'Lan Hạ', stops: ['Cảng Tuần Châu', 'Vịnh Lan Hạ'] },
  { value: 'bai-tu-long', label: 'Bái Tử Long', stops: ['Cảng Tuần Châu', 'Vịnh Bái Tử Long'] },
];

/** at: khoá toạ độ trong bay.json, h: độ cao chân ghim, tall: cọc ghim dài để hai nhãn gần nhau không đè */
const PINS: { at: keyof typeof bay.uv; name: string; h: number; port?: boolean; tall?: boolean }[] = [
  { at: 'tc', name: 'Cảng Tuần Châu', h: 0.03, port: true },
  { at: 'bc', name: 'Bãi Cháy', h: 0.05 },
  { at: 'hg', name: 'Hòn Gai', h: 0.06 },
  { at: 'ss', name: 'Hang Sửng Sốt', h: 0.09 },
  { at: 'tt', name: 'Đảo Ti Tốp', h: 0.06, tall: true },
  { at: 'lh', name: 'Vịnh Lan Hạ', h: 0.05 },
  { at: 'btl', name: 'Bái Tử Long', h: 0.05 },
];

const CONTROLS = [
  { label: 'Xoay trái', icon: RotateCcw, move: [-0.35, 1] },
  { label: 'Xoay phải', icon: RotateCw, move: [0.35, 1] },
  { label: 'Phóng to', icon: Plus, move: [0, 0.8] },
  { label: 'Thu nhỏ', icon: Minus, move: [0, 1.25] },
] as const;

const KEYS: Record<string, [number, number]> = { ArrowLeft: [-0.2, 1], ArrowRight: [0.2, 1], '+': [0, 0.85], '=': [0, 0.85], '-': [0, 1.18] };

export function BayMapSection({ s, cat }: { s: HomeSection; cat: CatalogIndex }) {
  const pinned = useCms('pinned');
  const { on } = useScene3D();
  const [route, setRoute] = useState<CruiseRoute>('ha-long');
  const [pin, setPin] = useState<string | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const pins = useRef<HTMLDivElement>(null);
  const drag = useRef<number | null>(null);
  const { live, view } = useSceneView(canvas, true, (stage, el, onLive) => stage.bay(el, { pins: pins.current! }, route, onLive));
  const info = ROUTES.find((r) => r.value === route)!;
  const cruises = useMemo(() => pick(cat.cruises.filter((c) => c.route === route), pinned.cruise).slice(0, 3), [cat.cruises, route, pinned.cruise]);

  const choose = (r: CruiseRoute) => {
    setRoute(r);
    setPin(null);
    view.current?.focus(r);
  };
  const tapPin = (at: string) => {
    if (pin === at) return choose(route);
    setPin(at);
    view.current?.look(at);
  };
  const onKey = (e: KeyboardEvent) => {
    const m = KEYS[e.key];
    if (!m) return;
    e.preventDefault();
    view.current?.orbit(...m);
  };

  return (
    <section className="home-map" aria-labelledby="map-title">
      <div className="home-map-view">
        <img src={`${import.meta.env.BASE_URL}images/home3d/poster-bay.webp`} alt="" loading="lazy" className={cn('absolute inset-0 size-full object-cover', live && 'invisible delay-700')} />
        {on && (
          <>
            <canvas
              ref={canvas}
              className="home-canvas cursor-grab touch-pan-y active:cursor-grabbing"
              data-live={live}
              role="img"
              tabIndex={0}
              aria-label="Bản đồ 3D vịnh Hạ Long. Kéo hoặc dùng phím mũi tên trái phải để xoay, phím cộng trừ để phóng."
              onKeyDown={onKey}
              onPointerDown={(e) => {
                drag.current = e.clientX;
                e.currentTarget.setPointerCapture(e.pointerId);
              }}
              onPointerMove={(e) => {
                if (drag.current === null) return;
                view.current?.orbit((drag.current - e.clientX) * 0.0045, 1);
                drag.current = e.clientX;
              }}
              onPointerUp={() => (drag.current = null)}
              onPointerCancel={() => (drag.current = null)}
            />
            <div ref={pins} className="pointer-events-none absolute inset-0 overflow-hidden">
              {PINS.map((p) => (
                <button key={p.at} type="button" className="home-pin" data-at={p.at} data-h={p.h} data-off="true" data-port={p.port} data-tall={p.tall} aria-pressed={pin === p.at} onClick={() => tapPin(p.at)}>
                  {p.name}
                </button>
              ))}
            </div>
            <div className="home-map-controls" role="group" aria-label="Điều khiển bản đồ">
              {CONTROLS.map(({ label, icon: I, move }) => (
                <button key={label} type="button" aria-label={label} onClick={() => view.current?.orbit(move[0], move[1])} className="home-round">
                  <I className="size-5" aria-hidden />
                </button>
              ))}
            </div>
          </>
        )}
      </div>

      <div className="home-map-panel">
        {s.eyebrow && <p className="mb-1 text-[15px] font-semibold text-teal">{s.eyebrow}</p>}
        <h2 id="map-title" className="font-serif text-[30px] font-medium leading-[1.12] lg:text-[32px]">
          {s.title}
        </h2>
        {s.subtitle && <p className="mt-2 text-[15px] text-muted">{s.subtitle}</p>}
        <div className="mb-[18px] mt-5">
          <Segment label="Tuyến vịnh" value={route} onChange={choose} items={ROUTES} />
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
          <p className="mt-1 text-[15px] text-muted">Khoảng {Math.round(bay.routes[route].km)} km đường biển mỗi chiều</p>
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
      <p className="home-map-source">Địa hình dựng từ dữ liệu độ cao mở (Terrain Tiles, SRTM), chiều cao phóng đại khoảng 3 lần. Lộ trình minh hoạ.</p>
    </section>
  );
}
