import { useState, type ImgHTMLAttributes } from 'react';
import { findPhoto, photoSrcSet, photoUrl } from '@/data/photos';
import { cn } from '@/utils/format';

/**
 * Ảnh responsive: `src` là id ảnh trong thư viện hoặc URL. Tự sinh srcset WebP (480/960/1600),
 * lazy-load mặc định, ưu tiên tải khi `priority`, ảnh dự phòng khi lỗi (không để broken image).
 */
export function Img({
  src,
  alt,
  sizes = '(min-width: 1024px) 33vw, 100vw',
  priority,
  className,
  ...rest
}: Omit<ImgHTMLAttributes<HTMLImageElement>, 'src'> & { src: string | undefined | null; alt: string; priority?: boolean }) {
  const [failed, setFailed] = useState(false);
  const photo = src ? findPhoto(src) : undefined;
  if (!src || failed)
    return (
      <div role="img" aria-label={alt} className={cn('grid place-items-center bg-gradient-to-br from-mist via-[#dcebe8] to-[#c9dedb]', className)}>
        <svg viewBox="0 0 64 40" className="w-1/5 max-w-16 text-teal/40" aria-hidden>
          <path d="M4 34 L18 12 L26 24 L34 6 L46 26 L52 18 L60 34 Z" fill="currentColor" />
        </svg>
      </div>
    );
  return (
    <img
      src={photoUrl(src, 960)}
      srcSet={photoSrcSet(src)}
      sizes={sizes}
      alt={alt}
      loading={priority ? 'eager' : 'lazy'}
      decoding={priority ? 'sync' : 'async'}
      fetchPriority={priority ? 'high' : undefined}
      onError={() => setFailed(true)}
      className={cn('object-cover', className)}
      style={{ objectPosition: photo?.position ?? '50% 50%' }}
      {...rest}
    />
  );
}
