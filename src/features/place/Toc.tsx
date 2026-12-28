import { useEffect, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/utils/format';

export interface TocItem {
  id: string;
  text: string;
}

/** Mục đang đọc: tiêu đề cuối cùng đã đi qua phần trên của màn hình */
function useCurrent(items: TocItem[]) {
  const [current, setCurrent] = useState('');
  useEffect(() => {
    let wait = 0;
    const read = () => {
      wait = 0;
      const passed = items.filter((x) => (document.getElementById(x.id)?.getBoundingClientRect().top ?? Infinity) < 170);
      setCurrent(passed[passed.length - 1]?.id ?? '');
    };
    const onScroll = () => (wait ||= requestAnimationFrame(read));
    read();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', onScroll);
      cancelAnimationFrame(wait);
    };
  }, [items]);
  return current;
}

/** Mục lục bài viết: cột dính bên trái ở màn rộng, khối gập ở điện thoại. */
export function Toc({ items }: { items: TocItem[] }) {
  const current = useCurrent(items);
  const list = (compact: boolean) => (
    <ol className={compact ? 'pb-3' : 'mt-2'}>
      {items.map((h) => (
        <li key={h.id}>
          <a
            href={`#${h.id}`}
            aria-current={current === h.id ? 'location' : undefined}
            className={cn('flex items-center text-[15px] leading-snug underline-offset-4 hover:text-teal hover:underline', compact ? 'min-h-11 py-2' : 'py-[7px]', current === h.id ? 'font-bold text-teal' : 'text-muted')}
          >
            {h.text}
          </a>
        </li>
      ))}
    </ol>
  );
  return (
    <>
      <nav aria-label="Mục lục bài viết" className="sticky top-28 hidden max-h-[calc(100svh-140px)] overflow-y-auto lg:block">
        <p className="text-[15px] font-bold text-navy">Trong bài</p>
        {list(false)}
      </nav>
      <nav aria-label="Mục lục bài viết" className="lg:hidden">
        <details className="group border-y border-line">
          <summary className="flex min-h-[52px] cursor-pointer list-none items-center justify-between text-[16px] font-bold text-navy [&::-webkit-details-marker]:hidden">
            Trong bài
            <ChevronDown className="size-5 text-teal transition-transform group-open:rotate-180" aria-hidden />
          </summary>
          {list(true)}
        </details>
      </nav>
    </>
  );
}
