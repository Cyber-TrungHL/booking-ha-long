import { useRef } from 'react';
import { Link } from 'react-router-dom';
import { Img } from '@/components/media/Img';
import { Button } from '@/components/ui/button';
import { DEFAULT_CMS } from '@/data/defaults';
import { useCms } from '@/hooks/useData';
import { cn } from '@/utils/format';
import { useScene3D, useSceneView } from '@/features/scene/scene3d';

/** Hoàng hôn trên vịnh (khối Signature): ảnh thật dựng thêm chiều sâu, máy quay tiến dần khi cuộn. */
export function SunsetSection() {
  const sig = useCms('signature');
  const { on } = useScene3D();
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = sig.image === DEFAULT_CMS.signature.image;
  const { live } = useSceneView(canvas, scene, (s, el, onLive) => s.sunset(el, onLive));
  return (
    <section className="home-dark home-sunset" aria-labelledby="signature-title">
      <Img src={sig.image} alt="" sizes="100vw" className={cn('absolute inset-0 size-full', live && 'invisible delay-700')} />
      {scene && on && <canvas ref={canvas} className="home-canvas" data-live={live} role="img" aria-label="Thuyền buồm trên vịnh Hạ Long lúc hoàng hôn" />}
      <div className="home-sunset-veil" aria-hidden />
      <div className="container-wide relative z-[1] pb-10 lg:pb-[72px]">
        {sig.eyebrow && <p className="mb-3 text-[15px] font-semibold text-white/85">{sig.eyebrow}</p>}
        <div className="grid items-end gap-x-12 gap-y-5 md:grid-cols-[1fr_1.1fr]">
          <h2 id="signature-title" className="font-serif text-[34px] font-medium leading-[1.06] tracking-[-0.015em] text-white sm:text-[44px] lg:text-[clamp(44px,4.4vw,62px)]">
            {sig.title}
          </h2>
          <div>
            <p className="max-w-[36em] text-[16px] leading-relaxed text-[#f0e3d9] lg:text-[17px]">{sig.text}</p>
            <Button asChild variant="cta" size="lg" className="mt-5">
              <Link to={sig.ctaLink}>{sig.ctaLabel}</Link>
            </Button>
          </div>
        </div>
      </div>
    </section>
  );
}
