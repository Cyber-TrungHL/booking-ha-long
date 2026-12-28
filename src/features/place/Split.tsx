import type { ReactNode } from 'react';
import { Img } from '@/components/media/Img';
import { ReliefPhoto } from '@/features/scene/ReliefPhoto';
import '@/styles/place.css';

/** Ảnh lớn tràn ra mép màn hình ở một bên, chữ ở bên còn lại. `depth`: ảnh có chiều sâu (tối đa 1–2 ảnh mỗi trang). */
export function Split({ photo, alt, side, depth, labelledBy, children }: { photo: string; alt: string; side: 'left' | 'right'; depth?: boolean; labelledBy: string; children: ReactNode }) {
  return (
    <section className="place-split" data-side={side} aria-labelledby={labelledBy}>
      <div className="place-split-photo">
        {depth ? <ReliefPhoto src={photo} alt={alt} sizes="(min-width: 1024px) 80vw, 130vw" /> : <Img src={photo} alt={alt} sizes="(min-width: 1024px) 70vw, 120vw" className="absolute inset-0 size-full" />}
      </div>
      <div className="container-wide">
        <div className="place-split-text">{children}</div>
      </div>
    </section>
  );
}
