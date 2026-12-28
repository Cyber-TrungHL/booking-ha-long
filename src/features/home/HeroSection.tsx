import { useRef } from 'react';
import { Pause, Play } from 'lucide-react';
import { Img } from '@/components/media/Img';
import { SmartSearch } from '@/components/search/SmartSearch';
import { DEFAULT_CMS } from '@/data/defaults';
import { useCms } from '@/hooks/useData';
import { useScene3D, useSceneView } from '@/features/scene/scene3d';

const POSTER = `${import.meta.env.BASE_URL}images/home3d/`;

/** Mở đầu: máy quay đi từ trong hang ra vịnh khi cuộn. Ô tìm kiếm luôn nằm sẵn ở đáy khung. */
export function HeroSection() {
  const hero = useCms('hero');
  const { on, motion, toggleMotion } = useScene3D();
  const wrap = useRef<HTMLElement>(null);
  const head = useRef<HTMLDivElement>(null);
  const dock = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const scene = hero.image === DEFAULT_CMS.hero.image; // quản trị chọn ảnh bìa riêng thì dùng đúng ảnh đó
  const { live } = useSceneView(canvas, scene, (s, el, onLive) => s.hero(el, { wrap: wrap.current!, head: head.current!, dock: dock.current! }, onLive));

  return (
    <section ref={wrap} data-hero className="home-hero" data-travel={scene && on && motion} aria-labelledby="hero-title">
      <div className="home-hero-stick">
        {scene ? (
          <>
            <picture className={live ? 'invisible delay-700' : undefined}>
              <source media="(max-aspect-ratio: 9/10)" srcSet={`${POSTER}poster-hero-m.webp`} />
              <img src={`${POSTER}poster-hero.webp`} alt="" fetchPriority="high" className="absolute inset-0 size-full object-cover" />
            </picture>
            {on && <canvas ref={canvas} className="home-canvas" data-live={live} role="img" aria-label="Nhìn từ trong hang ra vịnh Hạ Long, thuyền buồm neo giữa vách đá vôi" />}
          </>
        ) : (
          <Img src={hero.image} alt="" priority sizes="100vw" className="absolute inset-0 size-full" />
        )}
        <div className="home-hero-veil" data-photo={!scene} aria-hidden />
        <div className="home-hero-head container-wide">
          <div ref={head}>
            {hero.eyebrow && <p className="mb-3 text-[16px] font-semibold text-white/85">{hero.eyebrow}</p>}
            <h1 id="hero-title" className="home-hero-title">
              {hero.title.split('\n').map((l, i) => (
                <span key={i} className="block">
                  {l}
                </span>
              ))}
            </h1>
            <p className="home-hero-sub">{hero.subtitle}</p>
          </div>
        </div>
        <div className="home-hero-dock">
          <div ref={dock} className="container-wide relative">
            {scene && on && (
              <button type="button" onClick={toggleMotion} className="absolute bottom-full right-4 mb-3.5 flex h-11 items-center gap-2 rounded-full border border-white/35 bg-navy/75 px-3 text-[14px] font-semibold text-white hover:bg-navy sm:right-6 sm:pr-4 xl:right-8">
                {motion ? <Pause className="size-[18px]" aria-hidden /> : <Play className="size-[18px]" aria-hidden />}
                <span className="max-sm:sr-only">{motion ? 'Dừng chuyển động' : 'Bật chuyển động'}</span>
              </button>
            )}
            <SmartSearch />
          </div>
        </div>
      </div>
    </section>
  );
}
