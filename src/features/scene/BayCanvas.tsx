import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { Minus, Plus, RotateCcw, RotateCw } from 'lucide-react';
import type { CruiseRoute } from '@/types/models';
import { cn } from '@/utils/format';
import bay from './bay.json';
import { useScene3D, useSceneView } from './scene3d';
import type { BayPoint } from './stage';

/** at: khoá toạ độ trong bay.json, h: độ cao chân ghim, tall: cọc ghim dài để không đè nhãn Hang Sửng Sốt bên cạnh, chỉ cần khi ghim đó đang hiện */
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

/** Điểm dừng và độ dài từng tuyến, dùng cho phần chữ bên cạnh bản đồ */
export const BAY_ROUTES: { value: CruiseRoute; label: string; stops: string[]; km: number }[] = [
  { value: 'ha-long', label: 'Hạ Long', stops: ['Cảng Tuần Châu', 'Hang Sửng Sốt', 'Đảo Ti Tốp'], km: bay.routes['ha-long'].km },
  { value: 'lan-ha', label: 'Lan Hạ', stops: ['Cảng Tuần Châu', 'Vịnh Lan Hạ'], km: bay.routes['lan-ha'].km },
  { value: 'bai-tu-long', label: 'Bái Tử Long', stops: ['Cảng Tuần Châu', 'Vịnh Bái Tử Long'], km: bay.routes['bai-tu-long'].km },
];

/**
 * Bản đồ vịnh 3D kèm ghim và nút điều khiển, lấp đầy khung cha (khung cha cần `position: relative` và chiều cao).
 * - `route`: vẽ lộ trình và thu phóng cho vừa tuyến; null thì nhìn vào `at`, không có `at` thì thấy cả ba vùng vịnh.
 * - `panel`: màn rộng có bảng nội dung 392px đặt bên trái, máy quay sẽ chừa chỗ cho nó.
 * - `poster`: ảnh chờ có vẽ sẵn tuyến Hạ Long nên chỉ hiện khi có tuyến; trang nhìn vào một nơi thì tự đặt ảnh nền ở khung cha.
 * - `pin`: ghim riêng của trang (khách sạn, khu vực…), toạ độ lấy bằng bayPoint().
 */
export function BayCanvas({ route, at, panel = false, pin, controls = true, poster = route !== null }: { route: CruiseRoute | null; at?: BayPoint; panel?: boolean; pin?: { name: string; at: BayPoint }; controls?: boolean; poster?: boolean }) {
  const { on } = useScene3D();
  const [picked, setPicked] = useState<string | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const pins = useRef<HTMLDivElement>(null);
  const drag = useRef<number | null>(null);
  const { live, view } = useSceneView(canvas, true, (stage, el, onLive) => stage.bay(el, { pins: pins.current! }, route, onLive, { panel, at }));
  // Ghim riêng của trang trùng chỗ với ghim có sẵn thì chỉ giữ ghim riêng
  const fixed = useMemo(() => PINS.filter((p) => !pin || Math.hypot(bay.uv[p.at][0] - pin.at[0], bay.uv[p.at][1] - pin.at[1]) > 0.03), [pin]);

  useEffect(() => {
    setPicked(null);
    view.current?.focus(route);
  }, [route, view]);

  const tap = (key: string, target: string | BayPoint) => {
    if (picked === key) {
      setPicked(null);
      view.current?.focus(route);
      return;
    }
    setPicked(key);
    view.current?.look(target);
  };
  const onKey = (e: KeyboardEvent) => {
    const m = KEYS[e.key];
    if (!m) return;
    e.preventDefault();
    view.current?.orbit(...m);
  };

  return (
    <>
      {poster && <img src={`${import.meta.env.BASE_URL}images/home3d/poster-bay.webp`} alt="" loading="lazy" className={cn('absolute inset-0 size-full object-cover', live && 'invisible delay-700')} />}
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
            {fixed.map((p) => (
              <button key={p.at} type="button" className="home-pin" data-at={p.at} data-h={p.h} data-off="true" data-port={p.port} data-tall={p.tall && (route ? route === 'ha-long' : !!at)} aria-pressed={picked === p.at} onClick={() => tap(p.at, p.at)}>
                {p.name}
              </button>
            ))}
            {pin && (
              <button type="button" className="home-pin home-pin-own" data-at="own" data-uv={pin.at.join(',')} data-h={0.05} data-off="true" data-tall="true" onClick={() => view.current?.look(pin.at)}>
                {pin.name}
              </button>
            )}
          </div>
          {controls && (
            <div className="home-map-controls" role="group" aria-label="Điều khiển bản đồ">
              {CONTROLS.map(({ label, icon: I, move }) => (
                <button key={label} type="button" aria-label={label} onClick={() => view.current?.orbit(move[0], move[1])} className="home-round">
                  <I className="size-5" aria-hidden />
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </>
  );
}

export const BAY_SOURCE = 'Địa hình dựng từ dữ liệu độ cao mở (Terrain Tiles, SRTM), chiều cao phóng đại khoảng 3 lần. Lộ trình minh hoạ.';
