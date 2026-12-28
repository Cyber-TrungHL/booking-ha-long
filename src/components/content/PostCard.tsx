import { Link } from 'react-router-dom';
import { Img } from '@/components/media/Img';
import { POST_CATEGORY_LABEL } from '@/constants/labels';
import { useTilt } from '@/features/scene/useTilt';
import type { Post } from '@/types/models';
import { cn } from '@/utils/format';

/**
 * Thẻ bài viết, ảnh nghiêng theo chuột.
 * Mặc định: ảnh nhỏ bên trái. `large`: ảnh lớn phía trên. `wide`: ảnh lớn bên trái, chữ bên phải (màn hẹp thì xếp dọc).
 */
export function PostCard({ post, large, wide, ratio = 'aspect-[3/2]', sizes, className }: { post: Post; large?: boolean; wide?: boolean; ratio?: string; sizes?: string; className?: string }) {
  const tilt = useTilt();
  const big = large || wide;
  return (
    <article className={cn('card3d group @container', className)} {...tilt}>
      <div className={cn(wide ? 'grid items-center gap-x-14 lg:grid-cols-[1.4fr_1fr]' : !large && 'grid grid-cols-[120px_1fr] items-center gap-4 @md:grid-cols-[190px_1fr] @md:gap-6 @lg:grid-cols-[230px_1fr]')}>
        <div className={cn('home-tilt', big ? ratio : 'aspect-[4/3]')}>
          <Img src={post.cover.src} alt={post.cover.alt} sizes={sizes ?? (big ? '(min-width: 1024px) 60vw, 110vw' : '260px')} className="home-tilt-img" />
        </div>
        <div className={big ? 'pt-5' : 'min-w-0'}>
          <p className={big ? 'text-[15px] text-muted' : 'text-[14px] text-muted'}>
            {POST_CATEGORY_LABEL[post.category]}, {post.readMinutes} phút đọc
          </p>
          <h3 className={cn('text-navy', big ? 'mt-1.5 font-serif text-[23px] font-medium leading-[1.25] @lg:text-[29px]' : 'mt-1 line-clamp-3 text-[17px] font-bold leading-snug')}>
            <Link to={`/cam-nang/${post.slug}`} className="underline-offset-4 after:absolute after:inset-0 after:content-[''] group-hover:underline group-hover:decoration-1">
              {post.title}
            </Link>
          </h3>
          {big && <p className="mt-2.5 line-clamp-3 max-w-[38em] text-[16px] leading-relaxed text-muted">{post.excerpt}</p>}
        </div>
      </div>
    </article>
  );
}
