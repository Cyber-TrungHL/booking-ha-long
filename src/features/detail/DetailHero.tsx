import { useState } from 'react';
import { Images, MapPin, Share2 } from 'lucide-react';
import { toast } from 'sonner';
import { Img } from '@/components/media/Img';
import { FavoriteButton, RatingInline } from '@/components/product/ProductCard';
import { PageHero } from '@/features/scene/PageHero';
import type { ImageRef, ServiceKind } from '@/types/models';
import { Lightbox, isIllustrative } from './Gallery';

/** Đầu trang chi tiết: ảnh đại diện toàn chiều rộng có chiều sâu, tên, dòng thông tin và dải ảnh thu nhỏ mở xem toàn màn. */
export function DetailHero({ crumbs, meta, title, rating, address, fav, images }: { crumbs: { label: string; to?: string }[]; meta: string; title: string; rating: { value: number; count: number }; address: string; fav: { kind: ServiceKind; id: string }; images: ImageRef[] }) {
  const [open, setOpen] = useState<number | null>(null);
  const share = async () => {
    const url = location.href;
    try {
      if (navigator.share) await navigator.share({ title, url });
      else {
        await navigator.clipboard.writeText(url);
        toast.success('Đã sao chép liên kết');
      }
    } catch {
      /* người dùng huỷ chia sẻ */
    }
  };
  const thumbs = images.slice(1, 4);
  return (
    <>
      <PageHero
        size="tall"
        className="detail-hero"
        photo={images[0]?.src}
        crumbs={crumbs}
        title={title}
        intro={meta}
      >
        <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-[15px] text-white/90">
          <a href="#danh-gia" className="inline-flex min-h-8 items-center hover:underline">
            <RatingInline value={rating.value} count={rating.count} tone="light" />
          </a>
          <a href="#vi-tri" className="inline-flex min-h-8 items-center gap-1.5 hover:underline">
            <MapPin className="size-4 shrink-0" aria-hidden /> {address}
          </a>
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-2.5">
          {thumbs.map((im, i) => (
            <button key={im.src + i} type="button" onClick={() => setOpen(i + 1)} className="detail-thumb max-sm:hidden" aria-label={`Xem ảnh ${i + 2}: ${im.alt}`}>
              <Img src={im.src} alt="" sizes="120px" className="size-full" />
            </button>
          ))}
          <button type="button" onClick={() => setOpen(0)} className="inline-flex h-11 items-center gap-2 rounded-full bg-white px-4 text-[14.5px] font-semibold text-navy hover:bg-mist">
            <Images className="size-[18px]" aria-hidden /> Xem {images.length} ảnh
          </button>
          <button type="button" onClick={share} aria-label="Chia sẻ" title="Chia sẻ" className="grid size-11 place-items-center rounded-full bg-white/90 text-navy hover:bg-white">
            <Share2 className="size-[18px]" aria-hidden />
          </button>
          <FavoriteButton kind={fav.kind} id={fav.id} name={title} className="relative size-11" />
          {images[0] && isIllustrative(images[0].src) && <span className="text-[13px] text-white/80">Ảnh minh hoạ</span>}
        </div>
      </PageHero>
      <Lightbox images={images} index={open} onIndex={setOpen} name={title} />
    </>
  );
}
