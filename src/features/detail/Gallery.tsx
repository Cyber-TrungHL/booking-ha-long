import { useCallback, useEffect, useRef, useState } from 'react';
import * as D from '@radix-ui/react-dialog';
import { ChevronLeft, ChevronRight, Images, X } from 'lucide-react';
import { Img } from '@/components/media/Img';
import { findPhoto } from '@/data/photos';
import type { ImageRef } from '@/types/models';
import { cn } from '@/utils/format';

export const isIllustrative = (src: string) => !!findPhoto(src)?.place.startsWith('Ảnh minh hoạ');

/** Gallery dạng khảm (desktop) / trượt ngang (mobile) + lightbox xem toàn màn hình. */
export function Gallery({ images, name }: { images: ImageRef[]; name: string }) {
  const [open, setOpen] = useState<number | null>(null);
  const shown = images.slice(0, 5);
  if (!images.length) return <div className="aspect-[16/9] rounded-banner bg-mist" />;
  return (
    <>
      {/* Mobile: trượt ngang */}
      <div className="relative -mx-4 sm:hidden">
        <MobileStrip images={images} name={name} onOpen={setOpen} />
      </div>
      {/* Desktop: khảm 1 lớn + 4 nhỏ */}
      <div className={cn('relative hidden gap-2 overflow-hidden rounded-banner sm:grid', shown.length >= 5 ? 'h-[clamp(340px,42vw,520px)] grid-cols-4 grid-rows-2' : 'aspect-[16/8] grid-cols-3 grid-rows-2')}>
        {shown.map((im, i) => (
          <button
            key={im.src + i}
            type="button"
            onClick={() => setOpen(i)}
            className={cn('group relative overflow-hidden bg-mist focus-visible:z-[1]', i === 0 ? (shown.length >= 5 ? 'col-span-2 row-span-2' : 'col-span-2 row-span-2') : '')}
            aria-label={`Xem ảnh ${i + 1}: ${im.alt}`}
          >
            <Img src={im.src} alt={im.alt} priority={i === 0} sizes={i === 0 ? '(min-width:1280px) 660px, 50vw' : '(min-width:1280px) 330px, 25vw'} className="size-full transition-transform duration-300 group-hover:scale-[1.03]" />
            {isIllustrative(im.src) && <span className="absolute bottom-2 left-2 rounded-md bg-navy/70 px-2 py-0.5 text-[11.5px] text-white">Ảnh minh hoạ</span>}
          </button>
        ))}
        <button type="button" onClick={() => setOpen(0)} className="absolute bottom-4 right-4 inline-flex h-10 items-center gap-2 rounded-button bg-white px-4 text-[14px] font-semibold text-navy shadow-card hover:bg-ivory">
          <Images className="size-4" aria-hidden />
          Xem tất cả {images.length} ảnh
        </button>
      </div>
      <Lightbox images={images} index={open} onIndex={setOpen} name={name} />
    </>
  );
}

function MobileStrip({ images, name, onOpen }: { images: ImageRef[]; name: string; onOpen: (i: number) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [idx, setIdx] = useState(0);
  return (
    <>
      <div
        ref={ref}
        className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto"
        onScroll={(e) => setIdx(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
        aria-label={`Ảnh ${name}`}
      >
        {images.map((im, i) => (
          <button key={im.src + i} type="button" onClick={() => onOpen(i)} className="relative aspect-[4/3] w-full shrink-0 snap-center bg-mist" aria-label={`Xem ảnh ${i + 1}: ${im.alt}`}>
            <Img src={im.src} alt={im.alt} priority={i === 0} sizes="100vw" className="size-full" />
            {isIllustrative(im.src) && <span className="absolute bottom-3 left-3 rounded-md bg-navy/70 px-2 py-0.5 text-[11.5px] text-white">Ảnh minh hoạ</span>}
          </button>
        ))}
      </div>
      <span className="absolute bottom-3 right-3 rounded-full bg-navy/70 px-2.5 py-1 text-[12px] font-medium text-white tabular-nums" aria-live="polite">
        {idx + 1} / {images.length}
      </span>
    </>
  );
}

export function Lightbox({ images, index, onIndex, name }: { images: ImageRef[]; index: number | null; onIndex: (i: number | null) => void; name: string }) {
  const n = images.length;
  const go = useCallback((d: number) => onIndex(index === null ? null : (index + d + n) % n), [index, n, onIndex]);
  useEffect(() => {
    if (index === null) return;
    const h = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') go(1);
      if (e.key === 'ArrowLeft') go(-1);
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [index, go]);
  const touch = useRef<number | null>(null);
  const im = index !== null ? images[index] : null;
  const photo = im ? findPhoto(im.src) : undefined;
  return (
    <D.Root open={index !== null} onOpenChange={(v) => !v && onIndex(null)}>
      <D.Portal>
        <D.Overlay className="fixed inset-0 z-[90] bg-[#0b1d24]/95 animate-fade-in" />
        <D.Content className="fixed inset-0 z-[91] flex flex-col text-white focus:outline-none" onTouchStart={(e) => (touch.current = e.touches[0].clientX)} onTouchEnd={(e) => {
          if (touch.current === null) return;
          const dx = e.changedTouches[0].clientX - touch.current;
          if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
          touch.current = null;
        }}>
          <div className="flex h-16 shrink-0 items-center justify-between gap-4 px-4 sm:px-6">
            <D.Title className="truncate text-[15px] font-medium">{name}</D.Title>
            <D.Description className="sr-only">Xem ảnh lớn, dùng phím mũi tên để chuyển ảnh</D.Description>
            <div className="flex items-center gap-3">
              <span className="text-[14px] tabular-nums text-white/75">
                {(index ?? 0) + 1} / {n}
              </span>
              <D.Close className="grid size-11 place-items-center rounded-full hover:bg-white/10" aria-label="Đóng">
                <X className="size-6" />
              </D.Close>
            </div>
          </div>
          <div className="relative flex min-h-0 flex-1 items-center justify-center px-2 sm:px-20">
            {im && <Img key={im.src} src={im.src} alt={im.alt} sizes="100vw" className="max-h-full w-auto max-w-full !object-contain animate-fade-in" />}
            {n > 1 && (
              <>
                <button type="button" onClick={() => go(-1)} className="absolute left-2 top-1/2 hidden size-12 -translate-y-1/2 place-items-center rounded-full bg-white/10 hover:bg-white/20 sm:grid sm:left-5" aria-label="Ảnh trước">
                  <ChevronLeft className="size-6" />
                </button>
                <button type="button" onClick={() => go(1)} className="absolute right-2 top-1/2 hidden size-12 -translate-y-1/2 place-items-center rounded-full bg-white/10 hover:bg-white/20 sm:grid sm:right-5" aria-label="Ảnh sau">
                  <ChevronRight className="size-6" />
                </button>
              </>
            )}
          </div>
          <div className="safe-bottom shrink-0 px-4 py-4 text-center [--safe-pad:16px] sm:px-6">
            <p className="text-[14.5px]">{im?.caption ?? im?.alt}</p>
            {photo && (
              <p className="mt-1 text-[12.5px] text-white/60">
                {photo.place} · Ảnh: {photo.author} ({photo.license})
              </p>
            )}
          </div>
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}
