import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, Search, X } from 'lucide-react';
import { db } from '@/database/db';
import { useLive } from '@/hooks/useData';
import { useCatalog } from '@/hooks/useCatalog';
import { Seo } from '@/components/seo/Seo';
import { Img } from '@/components/media/Img';
import { PostCard } from '@/components/content/PostCard';
import { ProductCard, type CardItem } from '@/components/product/ProductCard';
import { Button } from '@/components/ui/button';
import { CardSkeleton, Tabs } from '@/components/ui/primitives';
import { PhotoEmpty } from '@/features/listing/PhotoEmpty';
import { PageHero } from '@/features/scene/PageHero';
import type { Area } from '@/types/models';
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
  const groups = [
    { key: 'cruise', label: 'Du thuyền', word: 'du thuyền', rows: res.cruises },
    { key: 'stay', label: 'Nơi lưu trú', word: 'nơi lưu trú', rows: res.stays },
    { key: 'activity', label: 'Tour & vé', word: 'tour và vé', rows: res.acts },
    { key: 'combo', label: 'Combo', word: 'combo', rows: res.combos },
  ] satisfies { key: Group; label: string; word: string; rows: CardItem[] }[];
  const tabsRef = useRef<HTMLDivElement>(null);
  const showAll = (g: Group) => {
    setTab(g);
    tabsRef.current?.scrollIntoView({ block: 'start' });
    requestAnimationFrame(() => tabsRef.current?.querySelector<HTMLButtonElement>('[aria-selected="true"]')?.focus({ preventScroll: true }));
  };

  const ready = cat.ready && !!posts;

  const submit = (v: string) => {
    setTab('all');
    setParams(v.trim() ? { q: v.trim() } : {}, { replace: false });
  };

  return (
    <>
      <Seo title={q ? `Kết quả cho “${q}”` : 'Tìm kiếm'} noindex />
      <PageHero
        size="short"
        photo="cruise-fleet"
        title={q ? <span className="line-clamp-2 break-words pb-[0.12em]">Kết quả cho “{q}”</span> : 'Bạn muốn tìm gì?'}
        intro={<span aria-live="polite">{q ? (ready ? `${counts.all} kết quả` : 'Đang tìm…') : 'Tên du thuyền, khách sạn, khu vực hay hoạt động đều được, có thể gõ không dấu.'}</span>}
        dock={
          <form
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              submit(text);
            }}
            className="dock flex max-w-3xl items-center gap-1 p-2 -outline-offset-2 has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-teal"
          >
            <label htmlFor="site-q" className="sr-only">
              Từ khoá tìm kiếm
            </label>
            <Search className="ml-3 size-[22px] shrink-0 text-teal max-sm:hidden" aria-hidden />
            <input id="site-q" type="search" autoFocus={!q} value={text} onChange={(e) => setText(e.target.value)} placeholder="Du thuyền, khu vực, tour…" className="h-[56px] min-w-0 flex-1 rounded-[12px] bg-transparent px-3 text-[17px] font-semibold text-navy outline-none placeholder:font-normal placeholder:text-muted sm:text-[18px] [&::-webkit-search-cancel-button]:hidden" />
            {text && (
              <button type="button" onClick={() => setText('')} aria-label="Xoá từ khoá" className="grid size-11 shrink-0 place-items-center rounded-full text-muted hover:bg-mist hover:text-navy">
                <X className="size-5" />
              </button>
            )}
            <Button type="submit" variant="cta" size="lg" className="shrink-0">
              Tìm<span className="-ml-1 max-sm:sr-only"> kiếm</span>
            </Button>
          </form>
        }
      />

      <div className="container-wide pb-24 pt-[72px] sm:pt-20">
        {!q ? (
          <>
            <Suggest onPick={submit} />
            {cat.areas.length > 0 && (
              <section className="mt-14" aria-labelledby="sr-areas">
                <h2 id="sr-areas" className="text-h2">
                  Tìm theo khu vực
                </h2>
                <Areas areas={cat.areas} />
              </section>
            )}
          </>
        ) : !ready ? (
          <div className="grid gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <CardSkeleton key={i} ratio="aspect-[3/2]" />
            ))}
          </div>
        ) : counts.all === 0 && !res.areas.length ? (
          <PhotoEmpty
            as="h2"
            photo="cruise-mist"
            title="Chưa tìm thấy kết quả phù hợp"
            description={
              <>
                Thử từ khoá ngắn hơn, bỏ dấu hoặc tìm theo khu vực như “Bãi Cháy”. Cần tư vấn?{' '}
                <Link to="/lien-he" className="font-semibold text-teal underline underline-offset-4">
                  Liên hệ chúng tôi
                </Link>
              </>
            }
            action={<Suggest onPick={submit} />}
          />
        ) : (
          <>
            {counts.all > 0 && (
              <div ref={tabsRef}>
                <Tabs
                  ariaLabel="Loại kết quả"
                  value={tab}
                  onChange={setTab}
                  items={[{ value: 'all' as Group, label: 'Tất cả' }, ...groups.filter((g) => g.rows.length).map((g) => ({ value: g.key as Group, label: g.label })), ...(counts.post ? [{ value: 'post' as Group, label: 'Cẩm nang' }] : [])]}
                />
              </div>
            )}
            <div className="mt-10 grid gap-16">
              {tab === 'all' && res.areas.length > 0 && (
                <section aria-labelledby="sr-areas">
                  <h2 id="sr-areas" className="text-h2">
                    Khu vực
                  </h2>
                  <Areas areas={res.areas} />
                </section>
              )}
              {groups
                .filter((g) => g.rows.length && (tab === 'all' || tab === g.key))
                .map((g) => {
                  const rows = tab === 'all' ? g.rows.slice(0, 3) : g.rows;
                  return (
                    <section key={g.key} aria-labelledby={`sr-${g.key}`}>
                      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1">
                        <h2 id={`sr-${g.key}`} className="text-h2">
                          {g.label}
                        </h2>
                        {rows.length < g.rows.length && (
                          <button type="button" onClick={() => showAll(g.key)} className="inline-flex min-h-11 items-center gap-1.5 text-[15px] font-semibold text-teal hover:underline">
                            Xem cả {g.rows.length} {g.word} <ArrowRight className="size-4" aria-hidden />
                          </button>
                        )}
                      </div>
                      <ul className="mt-6 grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
                        {rows.map((r) => (
                          <li key={r.item.id}>
                            <ProductCard data={r} cat={cat} sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 110vw" />
                          </li>
                        ))}
                      </ul>
                    </section>
                  );
                })}
              {(tab === 'all' || tab === 'post') && res.articles.length > 0 && (
                <section aria-labelledby="sr-posts">
                  <h2 id="sr-posts" className="text-h2">
                    Bài viết cẩm nang
                  </h2>
                  <ul className="mt-6 grid gap-x-10 gap-y-8 md:grid-cols-2">
                    {res.articles.map((p) => (
                      <li key={p.id}>
                        <PostCard post={p} />
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </div>
          </>
        )}
      </div>
    </>
  );
}

function Suggest({ onPick }: { onPick: (s: string) => void }) {
  return (
    <ul className="flex flex-wrap gap-2.5" aria-label="Từ khoá gợi ý">
      {SUGGEST.map((s) => (
        <li key={s}>
          <button type="button" onClick={() => onPick(s)} className="min-h-11 rounded-full bg-mist px-5 text-[15px] font-semibold text-teal transition-colors hover:bg-teal hover:text-white">
            {s}
          </button>
        </li>
      ))}
    </ul>
  );
}

function Areas({ areas }: { areas: Area[] }) {
  return (
    <ul className="mt-6 grid gap-x-8 gap-y-6 sm:grid-cols-2 lg:grid-cols-3">
      {areas.map((a) => (
        <li key={a.id}>
          <Link to={`/khu-vuc/${a.slug}`} className="group grid grid-cols-[128px_1fr] items-center gap-4">
            <span className="block aspect-[4/3] overflow-hidden rounded-[14px] bg-mist">
              <Img src={a.cover.src} alt="" sizes="160px" className="size-full img-zoom" />
            </span>
            <span className="min-w-0">
              <span className="block text-[18px] font-bold leading-snug text-navy underline-offset-4 group-hover:underline">{a.name}</span>
              <span className="mt-1 line-clamp-2 text-[15px] leading-normal text-muted">{a.shortDescription}</span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
