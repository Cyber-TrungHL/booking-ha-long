import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { MapPin, Search, X } from 'lucide-react';
import { db } from '@/database/db';
import { useLive } from '@/hooks/useData';
import { useCatalog } from '@/hooks/useCatalog';
import { Seo } from '@/components/seo/Seo';
import { Img } from '@/components/media/Img';
import { PostCard } from '@/components/content/PostCard';
import { ProductCard, type CardItem } from '@/components/product/ProductCard';
import { EmptyState, Tabs } from '@/components/ui/primitives';
import { PageSkeleton } from '@/components/ui/PageSkeleton';
import { slugify } from '@/utils/format';

type Group = 'all' | 'stay' | 'cruise' | 'activity' | 'combo' | 'post';

const SUGGEST = ['du thuyền ngủ đêm', 'Bãi Cháy', 'villa hồ bơi', 'kayak', 'Tuần Châu', 'cáp treo'];

/** So khớp không dấu, mọi từ khoá đều phải xuất hiện. */
function matcher(q: string) {
  const words = slugify(q).split('-').filter(Boolean);
  return (...fields: (string | undefined | null)[]) => {
    if (!words.length) return false;
    const hay = `-${slugify(fields.filter(Boolean).join(' '))}-`;
    return words.every((w) => hay.includes(w));
  };
}

export default function SearchPage() {
  const [params, setParams] = useSearchParams();
  const q = params.get('q') ?? '';
  const [text, setText] = useState(q);
  const [tab, setTab] = useState<Group>('all');
  useEffect(() => setText(q), [q]);
  const cat = useCatalog();
  const posts = useLive(() => db.posts.where('status').equals('published').toArray(), []);

  const res = useMemo(() => {
    const m = matcher(q);
    const area = (id: string) => cat.areas.find((a) => a.id === id)?.name;
    const stays: CardItem[] = cat.properties.filter((p) => m(p.name, p.address, p.shortDescription, area(p.areaId), p.vertical === 'villa' ? 'villa homestay' : 'khach san resort')).map((item) => ({ kind: 'stay', item }));
    const cruises: CardItem[] = cat.cruises.filter((c) => m(c.name, c.shortDescription, c.route, area(c.areaId), 'du thuyen')).map((item) => ({ kind: 'cruise', item }));
    const acts: CardItem[] = cat.activities.filter((a) => m(a.name, a.shortDescription, a.address, area(a.areaId), a.type === 'ticket' ? 've' : 'tour')).map((item) => ({ kind: 'activity', item }));
    const combos: CardItem[] = cat.combos.filter((c) => m(c.name, c.shortDescription, 'combo')).map((item) => ({ kind: 'combo', item }));
    const articles = (posts ?? []).filter((p) => m(p.title, p.excerpt, p.tags.join(' ')));
    const areas = cat.areas.filter((a) => m(a.name, a.shortDescription));
    return { stays, cruises, acts, combos, articles, areas };
  }, [q, cat, posts]);

  const counts: Record<Group, number> = { all: 0, stay: res.stays.length, cruise: res.cruises.length, activity: res.acts.length, combo: res.combos.length, post: res.articles.length };
  counts.all = counts.stay + counts.cruise + counts.activity + counts.combo + counts.post;
  const products = tab === 'all' ? [...res.cruises, ...res.stays, ...res.acts, ...res.combos] : tab === 'stay' ? res.stays : tab === 'cruise' ? res.cruises : tab === 'activity' ? res.acts : tab === 'combo' ? res.combos : [];

  const submit = (v: string) => {
    setTab('all');
    setParams(v.trim() ? { q: v.trim() } : {}, { replace: false });
  };

  return (
    <>
      <Seo title={q ? `Kết quả cho “${q}”` : 'Tìm kiếm'} noindex />
      <div className="container-wide pb-20 pt-6 sm:pt-10">
        <form
          role="search"
          onSubmit={(e) => {
            e.preventDefault();
            submit(text);
          }}
          className="mx-auto max-w-2xl"
        >
          <label htmlFor="site-q" className="text-h2 block text-center">
            Bạn muốn tìm gì?
          </label>
          <div className="relative mt-5">
            <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-muted" aria-hidden />
            <input id="site-q" type="search" autoFocus={!q} value={text} onChange={(e) => setText(e.target.value)} placeholder="Tên du thuyền, khách sạn, khu vực, hoạt động…" className="h-14 w-full rounded-input border border-line-strong bg-white pl-12 pr-24 text-[16px] shadow-soft focus:border-teal focus:outline-none focus:ring-2 focus:ring-teal/20 [&::-webkit-search-cancel-button]:hidden" />
            {text && (
              <button type="button" onClick={() => setText('')} aria-label="Xoá từ khoá" className="absolute right-[76px] top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-full text-muted hover:bg-ivory">
                <X className="size-4" />
              </button>
            )}
            <button type="submit" className="absolute right-2 top-1/2 h-10 -translate-y-1/2 rounded-button bg-teal px-4 text-[14.5px] font-semibold text-white hover:bg-teal-hover">
              Tìm
            </button>
          </div>
          {!q && (
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              {SUGGEST.map((s) => (
                <button key={s} type="button" onClick={() => submit(s)} className="h-10 rounded-full border border-line bg-white px-4 text-[14px] text-navy hover:border-teal">
                  {s}
                </button>
              ))}
            </div>
          )}
        </form>

        {q && !cat.ready ? (
          <PageSkeleton />
        ) : q ? (
          <div className="mt-10">
            <p className="text-[15px] text-muted" aria-live="polite">
              {counts.all} kết quả cho <strong className="text-navy">“{q}”</strong>
            </p>
            {res.areas.length > 0 && (
              <ul className="mt-5 flex flex-wrap gap-3">
                {res.areas.map((a) => (
                  <li key={a.id}>
                    <Link to={`/khu-vuc/${a.slug}`} className="flex items-center gap-3 rounded-full border border-line bg-white py-1.5 pl-1.5 pr-4 hover:border-teal">
                      <Img src={a.cover.src} alt="" sizes="40px" className="size-9 rounded-full" />
                      <span className="text-[14.5px] font-semibold text-navy">{a.name}</span>
                      <MapPin className="size-4 text-muted" aria-hidden />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            {counts.all === 0 ? (
              <EmptyState
                className="mt-8"
                title="Chưa tìm thấy kết quả phù hợp"
                description={
                  <>
                    Thử từ khoá ngắn hơn, bỏ dấu hoặc tìm theo khu vực như “Bãi Cháy”. Cần tư vấn?{' '}
                    <Link to="/lien-he" className="font-semibold text-teal underline">
                      Liên hệ chúng tôi
                    </Link>
                  </>
                }
              />
            ) : (
              <>
                <Tabs
                  className="mt-6"
                  ariaLabel="Loại kết quả"
                  value={tab}
                  onChange={setTab}
                  items={(
                    [
                      ['all', 'Tất cả'],
                      ['cruise', 'Du thuyền'],
                      ['stay', 'Nơi lưu trú'],
                      ['activity', 'Tour & vé'],
                      ['combo', 'Combo'],
                      ['post', 'Cẩm nang'],
                    ] as [Group, string][]
                  )
                    .filter(([k]) => k === 'all' || counts[k])
                    .map(([k, l]) => ({ value: k, label: `${l} (${counts[k]})` }))}
                />
                {products.length > 0 && (
                  <ul className="mt-8 grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
                    {products.map((r) => (
                      <li key={r.item.id}>
                        <ProductCard data={r} cat={cat} />
                      </li>
                    ))}
                  </ul>
                )}
                {(tab === 'all' || tab === 'post') && res.articles.length > 0 && (
                  <section className="mt-12" aria-labelledby="sr-posts">
                    <h2 id="sr-posts" className="text-h3">
                      Bài viết cẩm nang
                    </h2>
                    <ul className="mt-6 grid gap-6 md:grid-cols-2">
                      {res.articles.map((p) => (
                        <li key={p.id}>
                          <PostCard post={p} />
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
              </>
            )}
          </div>
        ) : null}
      </div>
    </>
  );
}
