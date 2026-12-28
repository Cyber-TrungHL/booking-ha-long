import { useEffect, useMemo, useRef } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { db } from '@/database/db';
import { useLive } from '@/hooks/useData';
import { useCatalog } from '@/hooks/useCatalog';
import { Seo, breadcrumbLd, siteUrl } from '@/components/seo/Seo';
import { EmptyState } from '@/components/ui/primitives';
import { PageSkeleton } from '@/components/ui/PageSkeleton';
import { Markdown, headingId, parseMarkdown } from '@/components/content/Markdown';
import { PostCard } from '@/components/content/PostCard';
import type { CardItem } from '@/components/product/ProductCard';
import { NotFoundDetail } from '@/features/detail/parts';
import { Heading, MoreLink } from '@/features/home/parts';
import { ProductShelf } from '@/features/place/ProductShelf';
import { Toc } from '@/features/place/Toc';
import { PageHero } from '@/features/scene/PageHero';
import { ReliefPhoto } from '@/features/scene/ReliefPhoto';
import { POST_CATEGORY_LABEL } from '@/constants/labels';
import { absolutePhotoUrl } from '@/data/photos';
import type { Post } from '@/types/models';
import { formatDate, isoDateTimeToLocalDate } from '@/utils/date';
import { cn } from '@/utils/format';
import '@/styles/place.css';

type Cat = Post['category'];

function usePosts() {
  return useLive(async () => (await db.posts.where('status').equals('published').toArray()).sort((a, b) => b.publishedAt.localeCompare(a.publishedAt)), []);
}

/** Chia bài thành hàng 2 (7/5) và hàng 3 (4/4/4) xen kẽ, không để hàng cuối bị lẻ */
function spans(n: number): number[] {
  if (n < 4) return [[], [12], [7, 5], [4, 4, 4]][n];
  if (n === 4) return [7, 5, 5, 7];
  return [7, 5, 4, 4, 4, ...spans(n - 5)];
}
const SPAN: Record<number, string> = { 4: 'lg:col-span-4', 5: 'lg:col-span-5', 7: 'lg:col-span-7', 12: 'sm:col-span-2 lg:col-span-12' };

function PostGrid({ posts }: { posts: Post[] }) {
  const layout = spans(posts.length);
  return (
    <ul className="grid gap-x-8 gap-y-11 sm:grid-cols-2 lg:grid-cols-12 lg:gap-y-16">
      {posts.map((p, i) => (
        <li key={p.id} className={SPAN[layout[i]]}>
          <PostCard post={p} large wide={layout[i] === 12} ratio={layout[i] === 7 || layout[i] === 5 ? 'aspect-[3/2] lg:aspect-auto lg:h-[clamp(300px,28vw,410px)]' : 'aspect-[3/2]'} sizes={layout[i] === 4 ? '(min-width: 1024px) 34vw, (min-width: 640px) 50vw, 100vw' : undefined} />
        </li>
      ))}
    </ul>
  );
}

/** Chọn chủ đề. Trên điện thoại hàng nút cuộn ngang, nút đang chọn luôn được đưa vào tầm nhìn. */
function Topics({ cats, value, onChange }: { cats: Cat[]; value: Cat | null; onChange: (c: Cat | null) => void }) {
  const row = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = row.current;
    const on = el?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (el && on) el.scrollLeft = on.offsetLeft - (el.clientWidth - on.offsetWidth) / 2;
  }, [value]);
  return (
    <div className="dock overflow-hidden lg:w-fit">
      <div ref={row} className="no-scrollbar relative flex gap-1.5 overflow-x-auto p-2.5" role="group" aria-label="Chủ đề">
        {[null, ...cats].map((c) => (
          <button
            key={c ?? 'all'}
            type="button"
            aria-pressed={value === c}
            onClick={() => onChange(c)}
            className={cn('min-h-11 shrink-0 rounded-[11px] px-4 text-[15px] font-bold transition-colors sm:px-5', value === c ? 'bg-teal text-white' : 'text-navy hover:bg-mist')}
          >
            {c ? POST_CATEGORY_LABEL[c] : 'Tất cả'}
          </button>
        ))}
      </div>
    </div>
  );
}

export function JournalListPage() {
  const posts = usePosts();
  const [params, setParams] = useSearchParams();
  const cat = params.get('chu-de') as Cat | null;
  if (!posts) return <PageSkeleton />;
  const cats = (Object.keys(POST_CATEGORY_LABEL) as Cat[]).filter((c) => posts.some((p) => p.category === c));
  const list = posts.filter((p) => !cat || p.category === cat);
  const lead = (!cat && list.find((p) => p.featured)) || list[0];
  const rest = list.filter((p) => p !== lead);
  const others = cat ? posts.filter((p) => p.category !== cat) : [];
  const intro = 'Những điều nên biết trước chuyến đi: chọn tuyến vịnh, thời điểm đẹp, lịch trình mẫu và món ngon địa phương.';
  return (
    <>
      <Seo title={cat ? `${POST_CATEGORY_LABEL[cat]} – Cẩm nang Hạ Long` : 'Cẩm nang du lịch Hạ Long'} description="Kinh nghiệm chọn du thuyền, lịch trình, ăn gì và check-in ở Hạ Long – viết bởi người địa phương." jsonLd={breadcrumbLd([{ name: 'Trang chủ', path: '/' }, { name: 'Cẩm nang', path: '/cam-nang' }])} />
      {/* Bài đầu tiên là trang bìa: ảnh của bài phủ hết đầu trang, tên cẩm nang thu nhỏ phía trên */}
      <PageHero
        className={cn('journal-cover', lead && 'journal-lead')}
        photo={(lead ?? posts[0])?.cover.src}
        crumbs={[{ label: 'Trang chủ', to: '/' }, { label: 'Cẩm nang', to: '/cam-nang' }, ...(cat && POST_CATEGORY_LABEL[cat] ? [{ label: POST_CATEGORY_LABEL[cat] }] : [])]}
        title={cat && lead ? `Cẩm nang Hạ Long: ${POST_CATEGORY_LABEL[cat]}` : 'Cẩm nang Hạ Long'}
        intro={lead ? undefined : intro}
        dock={<Topics cats={cats} value={cat} onChange={(c) => setParams(c ? { 'chu-de': c } : {}, { replace: true })} />}
      >
        {lead && (
          <article className="mt-2">
            <h2 className="journal-cover-title">
              <Link to={`/cam-nang/${lead.slug}`} className="underline-offset-[6px] after:absolute after:inset-0 after:content-[''] hover:underline hover:decoration-2">
                {lead.title}
              </Link>
            </h2>
            <p className="page-hero-intro line-clamp-3">{lead.excerpt}</p>
            <p className="mt-3 text-[15px] text-white/85">
              {!cat && `${POST_CATEGORY_LABEL[lead.category]}, `}
              {lead.readMinutes} phút đọc
            </p>
          </article>
        )}
      </PageHero>
      <div className="container-wide pb-20 pt-20 lg:pb-28 lg:pt-28">
        {list.length === 0 ? (
          <EmptyState title="Chưa có bài viết trong chủ đề này" />
        ) : (
          <>
            {!cat && <p className="mb-9 max-w-[34em] text-[18px] leading-relaxed text-navy lg:mb-12 lg:text-[21px]">{intro}</p>}
            <PostGrid posts={rest} />
          </>
        )}
        {others.length > 0 && (
          <section aria-labelledby="others-title" className={cn(rest.length > 0 || !list.length ? 'mt-16 lg:mt-24' : '')}>
            <Heading id="others-title" title="Bài viết chủ đề khác" className="mb-8 lg:mb-10" />
            <PostGrid posts={others} />
          </section>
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
  const toc = useMemo(() => (post ? parseMarkdown(post.content).flatMap((b) => (b.t === 'h2' ? [{ id: headingId(b.text), text: b.text }] : [])) : []), [post]);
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
      <article>
        <PageHero
          key={post.id}
          size="tall"
          className="article-hero"
          scene={<ReliefPhoto src={post.cover.src} alt={post.cover.alt} priority />}
          crumbs={[{ label: 'Trang chủ', to: '/' }, { label: 'Cẩm nang', to: '/cam-nang' }, { label: POST_CATEGORY_LABEL[post.category], to: `/cam-nang?chu-de=${post.category}` }]}
          title={post.title}
          intro={post.excerpt}
        >
          <p className="mt-3 flex flex-wrap items-center gap-x-6 text-[15px] text-white/90">
            <Link to={`/cam-nang?chu-de=${post.category}`} className="inline-flex min-h-11 items-center font-bold text-white underline-offset-4 hover:underline">
              {POST_CATEGORY_LABEL[post.category]}
            </Link>
            <span>{post.author}</span>
            <time dateTime={post.publishedAt}>{formatDate(isoDateTimeToLocalDate(post.publishedAt))}</time>
            <span>{post.readMinutes} phút đọc</span>
          </p>
        </PageHero>
        {post.cover.caption && <p className="container-wide pt-2.5 text-[14px] text-muted lg:text-right">{post.cover.caption}</p>}
        <div className="container-wide grid gap-x-14 gap-y-8 pt-8 lg:grid-cols-[220px_minmax(0,640px)] lg:justify-center lg:pt-20 xl:grid-cols-[minmax(0,1fr)_minmax(0,640px)_minmax(0,1fr)]">
          <div className={toc.length > 2 ? '' : 'max-lg:hidden'}>{toc.length > 2 && <Toc items={toc} />}</div>
          <div className="min-w-0">
            <Markdown source={post.content} className="article-body" />
            {post.tags.length > 0 && (
              <ul className="mt-10 flex flex-wrap gap-x-5 gap-y-1 text-[15px] text-muted" aria-label="Thẻ">
                {post.tags.map((t) => (
                  <li key={t}>#{t}</li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </article>
      <div className="space-y-16 pb-20 pt-16 lg:space-y-28 lg:pb-28 lg:pt-28">
        {related.length > 0 && <ProductShelf id="dich-vu" title="Dịch vụ được nhắc tới trong bài" items={related} cat={cat} />}
        <section className="container-wide" aria-labelledby="more-title">
          <Heading id="more-title" title="Đọc tiếp" action={<MoreLink to="/cam-nang" label="Tất cả bài viết" />} className="mb-7 lg:mb-10" />
          <PostGrid posts={more} />
        </section>
      </div>
    </>
  );
}
