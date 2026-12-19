import { Link } from 'react-router-dom';
import { Img } from '@/components/media/Img';
import { POST_CATEGORY_LABEL } from '@/constants/labels';
import type { Post } from '@/types/models';
import { cn } from '@/utils/format';

export function PostCard({ post, large, className }: { post: Post; large?: boolean; className?: string }) {
  return (
    <article className={cn('group relative', large ? 'flex flex-col' : 'grid grid-cols-[120px_1fr] gap-4 sm:grid-cols-[180px_1fr]', className)}>
      <div className={cn('relative overflow-hidden rounded-card bg-mist', large ? 'aspect-[16/10]' : 'aspect-[4/3]')}>
        <Img src={post.cover.src} alt={post.cover.alt} sizes={large ? '(min-width:1024px) 55vw, 100vw' : '180px'} className="absolute inset-0 size-full img-zoom" />
      </div>
      <div className={large ? 'pt-5' : 'min-w-0 self-center'}>
        <p className="text-[12.5px] font-semibold uppercase tracking-[0.12em] text-teal">
          {POST_CATEGORY_LABEL[post.category]} · {post.readMinutes} phút đọc
        </p>
        <h3 className={cn('mt-2 leading-snug text-navy', large ? 'font-serif text-[26px] sm:text-[30px]' : 'line-clamp-3 text-[16px] font-semibold')}>
          <Link to={`/cam-nang/${post.slug}`} className="after:absolute after:inset-0 after:content-[''] group-hover:underline group-hover:decoration-1 group-hover:underline-offset-4">
            {post.title}
          </Link>
        </h3>
        {large && <p className="mt-3 line-clamp-2 text-[15px] leading-relaxed text-muted">{post.excerpt}</p>}
      </div>
    </article>
  );
}
