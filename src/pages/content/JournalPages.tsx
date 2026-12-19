import { useMemo } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { Clock } from 'lucide-react';
import { db } from '@/database/db';
import { useLive } from '@/hooks/useData';
import { useCatalog } from '@/hooks/useCatalog';
import { Seo, breadcrumbLd, siteUrl } from '@/components/seo/Seo';
import { Img } from '@/components/media/Img';
import { Breadcrumb, EmptyState } from '@/components/ui/primitives';
import { PageSkeleton } from '@/components/ui/PageSkeleton';
import { Markdown, headingId, parseMarkdown } from '@/components/content/Markdown';
import { ProductCard, type CardItem } from '@/components/product/ProductCard';
import { PostCard } from '@/components/content/PostCard';
import { NotFoundDetail } from '@/features/detail/parts';
import { POST_CATEGORY_LABEL } from '@/constants/labels';
import { absolutePhotoUrl } from '@/data/photos';
import type { Post } from '@/types/models';
import { formatDate, isoDateTimeToLocalDate } from '@/utils/date';
import { cn } from '@/utils/format';

type Cat = Post['category'];

function usePosts() {
  return useLive(async () => (await db.posts.where('status').equals('published').toArray()).sort((a, b) => b.publishedAt.localeCompare(a.publishedAt)), []);
}

export function JournalListPage() {
  const posts = usePosts();
  const [params, setParams] = useSearchParams();
  const cat = params.get('chu-de') as Cat | null;
  if (!posts) return <PageSkeleton />;
  const cats = (Object.keys(POST_CATEGORY_LABEL) as Cat[]).filter((c) => posts.some((p) => p.category === c));
  const list = posts.filter((p) => !cat || p.category === cat);
  const [lead, ...rest] = cat ? [undefined, ...list] : [list.find((p) => p.featured) ?? list[0], ...list.filter((p) => p !== (list.find((x) => x.featured) ?? list[0]))];
  return (
    <>
      <Seo title={cat ? `${POST_CATEGORY_LABEL[cat]} – Cẩm nang Hạ Long` : 'Cẩm nang du lịch Hạ Long'} description="Kinh nghiệm chọn du thuyền, lịch trình, ăn gì và check-in ở Hạ Long – viết bởi người địa phương." jsonLd={breadcrumbLd([{ name: 'Trang chủ', path: '/' }, { name: 'Cẩm nang', path: '/cam-nang' }])} />
      <div className="container-page pb-20 pt-6 sm:pt-10">
        <Breadcrumb items={[{ label: 'Trang chủ', to: '/' }, { label: 'Cẩm nang' }]} />
        <h1 className="text-h1 mt-3">Cẩm nang Hạ Long</h1>
        <p className="mt-2 max-w-2xl text-[15.5px] text-muted">Những điều nên biết trước chuyến đi: chọn tuyến vịnh, thời điểm đẹp, lịch trình mẫu và món ngon địa phương.</p>
        <div className="no-scrollbar -mx-4 mt-6 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0" role="group" aria-label="Chủ đề">
          {[null, ...cats].map((c) => (
            <button
              key={c ?? 'all'}
              type="button"
              aria-pressed={cat === c}
              onClick={() => setParams(c ? { 'chu-de': c } : {}, { replace: true })}
              className={cn('h-10 shrink-0 rounded-full border px-4 text-[14px] font-medium', cat === c ? 'border-navy bg-navy text-white' : 'border-line bg-white text-navy hover:border-line-strong')}
            >
              {c ? POST_CATEGORY_LABEL[c] : 'Tất cả'}
            </button>
          ))}
        </div>
        {list.length === 0 ? (
          <EmptyState className="mt-8" title="Chưa có bài viết trong chủ đề này" />
        ) : (
          <>
            {lead && (
              <div className="mt-8 grid gap-8 lg:grid-cols-[1.4fr_1fr] lg:gap-12">
                <PostCard post={lead} large />
                <ul className="space-y-6">
                  {rest.slice(0, 3).map((p) => (
                    <li key={p!.id}>
                      <PostCard post={p!} />
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <ul className={cn('grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-3', lead ? 'mt-14 border-t border-line pt-10' : 'mt-8')}>
              {(lead ? rest.slice(3) : rest).map((p) => (
                <li key={p!.id}>
                  <PostCard post={p!} large />
                </li>
              ))}
            </ul>
          </>
        )}
      </div>
    </>
  );
}

export function JournalDetailPage() {
  const { slug = '' } = useParams();
  const posts = usePosts();
  const cat = useCatalog();
  const post = posts?.find((p) => p.slug === slug);
  const toc = useMemo(() => (post ? parseMarkdown(post.content).filter((b) => b.t === 'h2') : []), [post]);
  if (!posts) return <PageSkeleton />;
  if (!post) return <NotFoundDetail what="Bài viết" back={{ to: '/cam-nang', label: 'Xem cẩm nang' }} />;
  const related: CardItem[] = post.related
    .map((r): CardItem | null => {
      if (r.kind === 'stay') {
        const p = cat.properties.find((x) => x.id === r.id);
        return p ? { kind: 'stay', item: p } : null;
      }
      if (r.kind === 'cruise') {
        const c = cat.cruises.find((x) => x.id === r.id);
        return c ? { kind: 'cruise', item: c } : null;
      }
      if (r.kind === 'activity') {
        const a = cat.activities.find((x) => x.id === r.id);
        return a ? { kind: 'activity', item: a } : null;
      }
      if (r.kind === 'combo') {
        const c = cat.combos.find((x) => x.id === r.id);
        return c ? { kind: 'combo', item: c } : null;
      }
      return null;
    })
    .filter((x): x is CardItem => !!x);
  const more = posts.filter((p) => p.id !== post.id).sort((a, b) => Number(b.category === post.category) - Number(a.category === post.category)).slice(0, 3);
  const ld = {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: post.title,
    description: post.excerpt,
    image: [absolutePhotoUrl(post.cover.src)],
    datePublished: post.publishedAt,
    dateModified: post.updatedAt,
    author: { '@type': 'Organization', name: post.author },
    mainEntityOfPage: siteUrl(`/cam-nang/${post.slug}`),
  };
  return (
    <>
      <Seo title={post.seo?.title ?? post.title} description={post.seo?.description ?? post.excerpt} image={absolutePhotoUrl(post.cover.src)} jsonLd={[ld, breadcrumbLd([{ name: 'Trang chủ', path: '/' }, { name: 'Cẩm nang', path: '/cam-nang' }, { name: post.title, path: `/cam-nang/${post.slug}` }])]} />
      <article className="pb-20">
        <header className="container-page pt-6 sm:pt-10">
          <Breadcrumb items={[{ label: 'Trang chủ', to: '/' }, { label: 'Cẩm nang', to: '/cam-nang' }, { label: POST_CATEGORY_LABEL[post.category], to: `/cam-nang?chu-de=${post.category}` }]} />
          <div className="mx-auto mt-6 max-w-3xl text-center">
            <p className="text-[12.5px] font-semibold uppercase tracking-[0.14em] text-teal">{POST_CATEGORY_LABEL[post.category]}</p>
            <h1 className="mt-3 font-serif font-medium text-[34px] leading-[1.15] text-navy sm:text-[46px]">{post.title}</h1>
            <p className="mx-auto mt-4 max-w-2xl text-[17px] leading-relaxed text-muted">{post.excerpt}</p>
            <p className="mt-5 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-[14px] text-muted">
              <span>{post.author}</span>
              <span aria-hidden>·</span>
              <time dateTime={post.publishedAt}>{formatDate(isoDateTimeToLocalDate(post.publishedAt))}</time>
              <span aria-hidden>·</span>
              <span className="inline-flex items-center gap-1">
                <Clock className="size-4" aria-hidden />
                {post.readMinutes} phút đọc
              </span>
            </p>
          </div>
        </header>
        <figure className="container-wide mt-8 sm:mt-10">
          <Img src={post.cover.src} alt={post.cover.alt} priority sizes="(min-width:1440px) 1360px, 100vw" className="aspect-[16/9] w-full rounded-banner sm:aspect-[21/9]" />
          {post.cover.caption && <figcaption className="mt-2 text-center text-[13px] text-muted">{post.cover.caption}</figcaption>}
        </figure>
        <div className="container-page mt-10 grid gap-10 lg:grid-cols-[220px_minmax(0,760px)] lg:justify-center lg:gap-16">
          {toc.length > 2 ? (
            <nav aria-label="Mục lục bài viết" className="hidden lg:block">
              <div className="sticky top-28">
                <p className="text-[12.5px] font-semibold uppercase tracking-[0.12em] text-muted">Trong bài</p>
                <ol className="mt-3 space-y-2 border-l border-line">
                  {toc.map((h) => (
                    <li key={'text' in h ? h.text : ''}>
                      <a href={`#${headingId('text' in h ? h.text : '')}`} className="-ml-px block border-l border-transparent pl-4 text-[14px] leading-snug text-muted hover:border-teal hover:text-navy">
                        {'text' in h ? h.text : ''}
                      </a>
                    </li>
                  ))}
                </ol>
              </div>
            </nav>
          ) : (
            <span className="hidden lg:block" />
          )}
          <div className="min-w-0">
            <Markdown source={post.content} />
            {post.tags.length > 0 && (
              <ul className="mt-8 flex flex-wrap gap-2" aria-label="Thẻ">
                {post.tags.map((t) => (
                  <li key={t} className="rounded-full bg-ivory px-3 py-1 text-[13px] text-muted">
                    #{t}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
        {related.length > 0 && (
          <section className="container-page mt-16" aria-labelledby="rel-title">
            <h2 id="rel-title" className="text-h3">
              Dịch vụ được nhắc tới trong bài
            </h2>
            <ul className="mt-6 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
              {related.map((r) => (
                <li key={r.item.id}>
                  <ProductCard data={r} cat={cat} />
                </li>
              ))}
            </ul>
          </section>
        )}
        <section className="container-page mt-16 border-t border-line pt-12" aria-labelledby="more-title">
          <div className="flex items-end justify-between">
            <h2 id="more-title" className="text-h3">
              Đọc tiếp
            </h2>
            <Link to="/cam-nang" className="text-[14.5px] font-semibold text-teal hover:underline">
              Tất cả bài viết
            </Link>
          </div>
          <ul className="mt-6 grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
            {more.map((p) => (
              <li key={p.id}>
                <PostCard post={p} large />
              </li>
            ))}
          </ul>
        </section>
      </article>
    </>
  );
}
