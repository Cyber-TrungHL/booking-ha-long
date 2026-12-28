import { useState } from 'react';
import { Img } from '@/components/media/Img';
import { useTilt } from '@/features/scene/useTilt';
import type { ImageRef } from '@/types/models';
import { Lightbox, isIllustrative } from './Gallery';

/** Hai, ba ảnh lớn về khuôn viên và cảnh quan (ảnh phòng đã có ở từng hạng phòng), bấm để xem toàn màn hình. */
export function StayPhotos({ images, name }: { images: ImageRef[]; name: string }) {
  const [open, setOpen] = useState<number | null>(null);
  const shown = images.map((im, i) => ({ im, i })).filter(({ im, i }) => i > 0 && im.tag !== 'room').slice(0, 3);
  if (shown.length < 2) return null;
  return (
    <>
      <ul className="stay-shots" data-n={shown.length}>
        {shown.map(({ im, i }) => (
          <li key={im.src}>
            <Shot im={im} onOpen={() => setOpen(i)} />
          </li>
        ))}
      </ul>
      <Lightbox images={images} index={open} onIndex={setOpen} name={name} />
    </>
  );
}

function Shot({ im, onOpen }: { im: ImageRef; onOpen: () => void }) {
  const tilt = useTilt();
  return (
    <button type="button" onClick={onOpen} className="card3d block size-full" aria-label={`Xem ảnh: ${im.alt}`} {...tilt}>
      <span className="home-tilt block">
        <Img src={im.src} alt={im.alt} sizes="(min-width: 768px) 640px, 100vw" className="home-tilt-img" />
        {isIllustrative(im.src) && <span className="stay-photo-tag">Ảnh minh hoạ</span>}
      </span>
    </button>
  );
}
