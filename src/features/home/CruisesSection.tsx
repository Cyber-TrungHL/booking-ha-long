import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Img } from '@/components/media/Img';
import { Button } from '@/components/ui/button';
import { FavoriteButton, cardView } from '@/components/product/ProductCard';
import type { CatalogIndex } from '@/hooks/useCatalog';
import { useCms } from '@/hooks/useData';
import type { HomeSection } from '@/data/defaults';
import { cn, formatVND } from '@/utils/format';
import { Heading, MoreLink, Segment } from './parts';
import { pick } from './pick';
import { useScene3D } from '@/features/scene/scene3d';

type Kind = 'overnight' | 'day';

/** Băng chuyền du thuyền: dải cuộn ngang thật (vuốt, phím, nút đều dùng được), góc xoay 3D tính theo vị trí từng thẻ. */
export function CruisesSection({ s, cat }: { s: HomeSection; cat: CatalogIndex }) {
  const pinned = useCms('pinned');
  const { motion } = useScene3D();
  const kinds = (['overnight', 'day'] as const).filter((k) => cat.cruises.some((c) => c.type === k));
  const [choice, setChoice] = useState<Kind>('overnight');
  const kind = kinds.includes(choice) ? choice : (kinds[0] ?? 'overnight');
  const list = useMemo(() => pick(cat.cruises.filter((c) => c.type === kind), pinned.cruise), [cat.cruises, kind, pinned.cruise]);
  const rail = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(0);
  const atRef = useRef(0);

  const layout = useCallback(() => {
    const el = rail.current;
    if (!el) return;
    const mid = el.scrollLeft + el.clientWidth / 2;
    let best = Infinity;
    [...el.children].forEach((node, i) => {
      const c = node as HTMLElement;
      const x = (c.offsetLeft + c.offsetWidth / 2 - mid) / c.offsetWidth;
      const far = Math.min(2.4, Math.abs(x));
      const a = Math.min(1, far);
      const k = Math.sign(x);
      if (Math.abs(x) < best) {
        best = Math.abs(x);
        atRef.current = i;
      }
      const past = Math.max(0, far - 1);
      c.style.transform = motion ? `translateX(${(-k * past * 17 - k * a * 7).toFixed(2)}%) translateZ(${(-a * 210 - past * 120).toFixed(1)}px) rotateY(${(-k * a * 38).toFixed(2)}deg)` : '';
      c.style.zIndex = String(20 - Math.round(far * 4));
      c.style.setProperty('--away', motion ? a.toFixed(3) : '0');
      c.style.setProperty('--pan', motion ? `${(x * 9).toFixed(2)}%` : '0%');
    });
    setAt(atRef.current);
  }, [motion]);

  const go = useCallback(
    (i: number, smooth = true) => {
      const el = rail.current;
      const c = el?.children[Math.max(0, Math.min(el.children.length - 1, i))] as HTMLElement | undefined;
      if (el && c) el.scrollTo({ left: c.offsetLeft + c.offsetWidth / 2 - el.clientWidth / 2, behavior: smooth && motion ? 'smooth' : 'auto' });
    },
    [motion],
  );

  // Đổi loại hoặc danh sách: mở ở thẻ thứ hai để thấy rõ hai bên
  const ids = list.map((c) => c.id).join();
  useLayoutEffect(() => {
    go(ids.includes(',') ? 1 : 0, false); // nhảy thẳng, đồng thời cắt cú trượt đang dở của danh sách trước
    layout();
  }, [ids, go, layout]);
  useEffect(() => {
    const el = rail.current;
    if (!el) return;
    let raf = 0;
    const onScroll = () => {
      raf ||= requestAnimationFrame(() => {
        raf = 0;
        layout();
      });
    };
    const ro = new ResizeObserver(() => {
      go(atRef.current, false);
      layout();
    });
    ro.observe(el);
    el.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      ro.disconnect();
      cancelAnimationFrame(raf);
      el.removeEventListener('scroll', onScroll);
    };
  }, [go, layout, ids]);

  if (!list.length) return null;
  const now = Math.min(at, list.length - 1);
  return (
    <section className="home-dark overflow-hidden bg-navy pb-12 pt-14 lg:pt-[76px]" aria-labelledby="cruises-title">
      <div className="container-wide">
        <Heading
          dark
          id="cruises-title"
          eyebrow={s.eyebrow}
          title={s.title}
          subtitle={s.subtitle}
          action={
            kinds.length > 1 && (
              <Segment
                dark
                label="Loại du thuyền"
                value={kind}
                onChange={setChoice}
                items={[
                  { value: 'overnight', label: 'Ngủ đêm' },
                  { value: 'day', label: 'Trong ngày' },
                ]}
              />
            )
          }
        />
      </div>
      <div
        ref={rail}
        role="region"
        aria-label="Danh sách du thuyền"
        tabIndex={0}
        className="home-rail no-scrollbar"
        onKeyDown={(e) => {
          const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key];
          if (!step || e.target !== e.currentTarget) return;
          e.preventDefault();
          go(atRef.current + step);
        }}
      >
        {list.map((c, i) => {
          const v = cardView({ kind: 'cruise', item: c }, cat);
          return (
            <article
              key={c.id}
              className="home-ship"
              onClickCapture={(e) => {
                if (i === now) return;
                e.preventDefault(); // thẻ hai bên: bấm để đưa vào giữa
                e.stopPropagation();
                go(i);
              }}
            >
              <Img src={v.image} alt={v.imageAlt} sizes="(min-width: 640px) 550px, 95vw" className="home-ship-img" />
              {i === now && <FavoriteButton kind="cruise" id={c.id} name={c.name} className="absolute right-4 top-4 z-[2] size-11" />}
              <div className="home-ship-body">
                <h3 className="font-serif text-[24px] font-medium leading-tight text-white sm:text-[27px]">{v.title}</h3>
                <p className="mt-1.5 text-[15.5px] text-white/85">{[v.location, `${c.stars} sao`, ...v.facts.map((f) => f.text)].join(', ')}</p>
                <div className="home-ship-price">
                  <p className="text-[14px] leading-snug text-white/85">
                    {v.price !== null ? (
                      <>
                        Từ <span className="block text-[22px] font-bold leading-tight tabular text-white">{formatVND(v.price)}</span> {v.unit}
                      </>
                    ) : (
                      'Liên hệ để nhận giá'
                    )}
                  </p>
                  <Button asChild variant="cta">
                    <Link to={v.href}>
                      {kind === 'day' ? 'Xem vé' : 'Xem cabin'}
                      <span className="sr-only"> {v.title}</span>
                    </Link>
                  </Button>
                </div>
              </div>
            </article>
          );
        })}
      </div>
      <div className="container-wide flex flex-col items-center gap-2">
        <div className="flex w-full items-center justify-center gap-5">
          <button type="button" className={cn('home-round', now === 0 && 'opacity-40')} disabled={now === 0} onClick={() => go(now - 1)} aria-label="Du thuyền trước">
            <ChevronLeft className="size-6" aria-hidden />
          </button>
          <p className="min-w-0 flex-1 text-center font-semibold text-white/90 sm:min-w-60 sm:flex-none" aria-live="polite">
            {now + 1} / {list.length}, {cardView({ kind: 'cruise', item: list[now] }, cat).location}
          </p>
          <button type="button" className={cn('home-round', now === list.length - 1 && 'opacity-40')} disabled={now === list.length - 1} onClick={() => go(now + 1)} aria-label="Du thuyền sau">
            <ChevronRight className="size-6" aria-hidden />
          </button>
        </div>
        <MoreLink dark to={`/du-thuyen?loai=${kind}`} label="Xem tất cả du thuyền" />
      </div>
    </section>
  );
}
