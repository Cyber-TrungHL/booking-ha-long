import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { cn } from '@/utils/format';

/**
 * Dải thẻ cuộn ngang có snap. Mobile vuốt tự nhiên, desktop có nút trước/sau.
 * `itemClass` quyết định độ rộng mỗi thẻ theo breakpoint.
 */
export function Rail({ children, label, itemClass = 'w-[82%] sm:w-[46%] lg:w-[calc((100%-72px)/4)]', className }: { children: ReactNode[]; label: string; itemClass?: string; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [edge, setEdge] = useState({ start: true, end: false });
  const update = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    setEdge({ start: el.scrollLeft < 8, end: el.scrollLeft + el.clientWidth >= el.scrollWidth - 8 });
  }, []);
  useEffect(() => {
    update();
    const el = ref.current;
    el?.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      el?.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, [update, children.length]);
  const scroll = (dir: 1 | -1) => {
    const el = ref.current;
    if (el) el.scrollBy({ left: dir * el.clientWidth * 0.9, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  };
  const btn = 'grid size-11 place-items-center rounded-full border border-line-strong bg-white text-navy transition-colors hover:border-teal hover:text-teal disabled:opacity-35 disabled:hover:border-line-strong disabled:hover:text-navy';
  return (
    <div className={cn('relative', className)}>
      <div ref={ref} role="region" aria-label={label} tabIndex={0} className="no-scrollbar -mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-px-4 px-4 pb-2 sm:gap-6 focus-visible:outline-none md:-mx-0 md:scroll-px-0 md:px-0">
        {children.map((c, i) => (
          <div key={i} className={cn('shrink-0 snap-start', itemClass)}>
            {c}
          </div>
        ))}
      </div>
      {children.length > 1 && (
        <div className="mt-6 hidden justify-end gap-2 md:flex">
          <button type="button" className={btn} onClick={() => scroll(-1)} disabled={edge.start} aria-label="Xem mục trước">
            <ArrowLeft className="size-5" />
          </button>
          <button type="button" className={btn} onClick={() => scroll(1)} disabled={edge.end} aria-label="Xem mục tiếp theo">
            <ArrowRight className="size-5" />
          </button>
        </div>
      )}
    </div>
  );
}
