import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode, type RefObject } from 'react';
import { useMediaQuery } from '@/hooks/useData';
import type { Mounted, Stage } from './stage';

interface Scene3D {
  /** Máy chạy được 3D (có WebGL2, không bật tiết kiệm dữ liệu, chưa lỗi). Sai thì các khối dùng ảnh tĩnh. */
  on: boolean;
  motion: boolean;
  toggleMotion: () => void;
  stage: () => Promise<Stage>;
  fail: () => void;
}

const Ctx = createContext<Scene3D | null>(null);

function canRun3D(): boolean {
  if ((navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return false;
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
    return !!gl;
  } catch {
    return false;
  }
}

/** Giữ một Stage (three.js) dùng chung cho mọi trang bên trong, chỉ nạp khi có khối cần và huỷ khi rời khỏi khu vực này. */
export function Scene3DProvider({ children }: { children: ReactNode }) {
  const reduced = useMediaQuery('(prefers-reduced-motion: reduce)');
  const [choice, setChoice] = useState<boolean | null>(null);
  const [on, setOn] = useState(canRun3D);
  const motion = choice ?? !reduced;
  const motionRef = useRef(motion);
  const ref = useRef<Promise<Stage> | null>(null);
  const fail = useCallback(() => setOn(false), []);
  const stage = useCallback(() => (ref.current ??= import('./stage').then((m) => new m.Stage(motionRef.current, fail))), [fail]);

  useEffect(() => {
    motionRef.current = motion;
    void ref.current?.then((s) => s.setMotion(motion)).catch(() => undefined);
  }, [motion]);
  // Đổi cài đặt giảm chuyển động của hệ điều hành thì bỏ lựa chọn cũ trên trang
  useEffect(() => setChoice(null), [reduced]);
  useEffect(
    () => () => {
      void ref.current?.then((s) => s.dispose()).catch(() => undefined);
      ref.current = null;
    },
    [],
  );

  const value = useMemo(() => ({ on, motion, toggleMotion: () => setChoice(!motion), stage, fail }), [on, motion, stage, fail]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** Có được chuyển động không. Dùng được cả ngoài Scene3DProvider (trang quản trị, đối tác). */
export function useMotion(): boolean {
  const reduced = useMediaQuery('(prefers-reduced-motion: reduce)');
  return useContext(Ctx)?.motion ?? !reduced;
}

export function useScene3D(): Scene3D {
  const v = useContext(Ctx);
  if (!v) throw new Error('useScene3D phải nằm trong Scene3DProvider');
  return v;
}

/**
 * Gắn một cảnh vào canvas khi khối sắp vào màn hình. Trả về `live` = đã vẽ khung đầu tiên (lúc đó mới ẩn ảnh tĩnh).
 */
export function useSceneView<M extends Mounted>(canvas: RefObject<HTMLCanvasElement | null>, enabled: boolean, mount: (stage: Stage, el: HTMLCanvasElement, onLive: () => void) => Promise<M>) {
  const { on, stage, fail } = useScene3D();
  const [live, setLive] = useState(false);
  const view = useRef<M | null>(null);
  const mountRef = useRef(mount);
  useEffect(() => {
    mountRef.current = mount;
  });
  const active = on && enabled;
  useEffect(() => {
    const el = canvas.current;
    if (!active || !el) return;
    let gone = false;
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        io.disconnect();
        stage()
          .then((s) => (gone ? null : mountRef.current(s, el, () => !gone && setLive(true))))
          .then((v) => {
            if (gone) v?.remove();
            else view.current = v;
          })
          .catch(() => !gone && fail());
      },
      { rootMargin: '100% 0px' },
    );
    io.observe(el);
    return () => {
      gone = true;
      io.disconnect();
      view.current?.remove();
      view.current = null;
      setLive(false);
    };
  }, [active, canvas, stage, fail]);
  return { live: live && active, view };
}
