import { useMemo, type PointerEvent } from 'react';
import { useMotion } from './scene3d';

const VARS = ['--rx', '--ry', '--ix', '--iy'];

/** Thẻ nghiêng theo chuột. Gắn vào phần tử có class `card3d`, ảnh bên trong dùng `home-tilt` + `home-tilt-img`. */
export function useTilt() {
  const motion = useMotion();
  return useMemo(
    () => ({
      onPointerMove: (e: PointerEvent<HTMLElement>) => {
        if (!motion || e.pointerType !== 'mouse') return;
        const r = e.currentTarget.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width - 0.5;
        const y = (e.clientY - r.top) / r.height - 0.5;
        const v = [`${(-y * 7).toFixed(2)}deg`, `${(x * 9).toFixed(2)}deg`, `${(-x * 3).toFixed(2)}%`, `${(-y * 3).toFixed(2)}%`];
        VARS.forEach((k, i) => e.currentTarget.style.setProperty(k, v[i]));
      },
      onPointerLeave: (e: PointerEvent<HTMLElement>) => VARS.forEach((k) => e.currentTarget.style.removeProperty(k)),
    }),
    [motion],
  );
}
