import { useMemo, useRef } from 'react';
import { Img } from '@/components/media/Img';
import { findPhoto } from '@/data/photos';
import { cn } from '@/utils/format';
import depth from './depth.json';
import { useScene3D, useSceneView } from './scene3d';

const HAS_DEPTH = new Set<string>(depth);

/**
 * Ảnh lớn có chiều sâu thật: nghiêng nhẹ theo chuột, tiến vào khi cuộn, mặt nước gợn. Lấp đầy khung cha (cần `relative overflow-hidden`).
 * Ảnh không có bản đồ độ sâu (ảnh đối tác tải lên) hoặc máy không chạy được 3D thì hiện ảnh tĩnh, cùng khung cắt.
 * Chỉ dùng cho ảnh lớn, tối đa 2–3 ảnh mỗi trang.
 */
export function ReliefPhoto({ src, alt = '', priority, sizes = '100vw', position, className }: { src: string; alt?: string; priority?: boolean; sizes?: string; position?: string; className?: string }) {
  return <Relief key={src} src={src} alt={alt} priority={priority} sizes={sizes} position={position} className={className} />;
}

function Relief({ src, alt, priority, sizes, position, className }: { src: string; alt: string; priority?: boolean; sizes: string; position?: string; className?: string }) {
  const { on } = useScene3D();
  const canvas = useRef<HTMLCanvasElement>(null);
  const photo = HAS_DEPTH.has(src) ? findPhoto(src) : undefined;
  const at = position ?? photo?.position ?? '50% 50%';
  const focus = useMemo(() => {
    const [x, y] = at.split(' ').map((v) => Number.parseFloat(v) / 100);
    return [Number.isFinite(x) ? x : 0.5, Number.isFinite(y) ? y : 0.5] as [number, number];
  }, [at]);
  const { live } = useSceneView(canvas, !!photo, (s, el, onLive) => s.relief(el, { id: src, aspect: photo!.width / photo!.height, focus }, onLive));
  return (
    <div className={cn('absolute inset-0 overflow-hidden', className)}>
      <Img src={src} alt={alt} priority={priority} sizes={sizes} className={cn('absolute inset-0 size-full', live && 'invisible delay-700')} style={{ objectPosition: at }} />
      {photo && on && <canvas ref={canvas} className="home-canvas" data-live={live} aria-hidden />}
    </div>
  );
}
