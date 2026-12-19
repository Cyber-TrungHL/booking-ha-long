import { useMemo, useState } from 'react';
import { Star } from 'lucide-react';
import { db } from '@/database/db';
import { useLive } from '@/hooks/useData';
import { Badge } from '@/components/ui/primitives';
import { Button } from '@/components/ui/button';
import { TRAVELER_TYPE_LABEL } from '@/constants/labels';
import type { Review, TravelerType } from '@/types/models';
import { formatDate } from '@/utils/date';
import { cn, initials } from '@/utils/format';

const SCORE_LABEL: Record<keyof Review['scores'], string> = {
  service: 'Phục vụ',
  cleanliness: 'Sạch sẽ',
  location: 'Vị trí',
  value: 'Đáng giá tiền',
  food: 'Ẩm thực',
  facilities: 'Cơ sở vật chất',
};

const verdict = (v: number) => (v >= 4.7 ? 'Tuyệt hảo' : v >= 4.3 ? 'Rất tốt' : v >= 3.8 ? 'Tốt' : v >= 3 ? 'Khá' : 'Trung bình');
const vn = (v: number) => v.toFixed(1).replace('.', ',');

/** Đánh giá đã xác thực (gắn với đơn đã hoàn thành) của một dịch vụ. */
export function ReviewsBlock({ serviceId }: { serviceId: string }) {
  const data = useLive(async () => {
    const reviews = (await db.reviews.where('serviceId').equals(serviceId).toArray()).filter((r) => r.status === 'published').sort((a, b) => b.stayDate.localeCompare(a.stayDate));
    const replies = await db.reviewReplies.where('reviewId').anyOf(reviews.map((r) => r.id)).toArray();
    return { reviews, replies };
  }, [serviceId]);
  const [type, setType] = useState<TravelerType | 'all'>('all');
  const [sort, setSort] = useState<'new' | 'high' | 'low'>('new');
  const [limit, setLimit] = useState(4);
  const reviews = useMemo(() => data?.reviews ?? [], [data]);

  const stats = useMemo(() => {
    const n = reviews.length;
    const avg = n ? reviews.reduce((s, r) => s + r.rating, 0) / n : 0;
    const dist = [5, 4, 3, 2, 1].map((k) => ({ k, c: reviews.filter((r) => Math.round(r.rating) === k).length }));
    const keys = Object.keys(SCORE_LABEL) as (keyof Review['scores'])[];
    const scores = keys
      .map((k) => {
        const vals = reviews.map((r) => r.scores[k]).filter((x): x is number => typeof x === 'number');
        return { k, v: vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null };
      })
      .filter((s): s is { k: keyof Review['scores']; v: number } => s.v !== null);
    return { n, avg, dist, scores, demo: reviews.some((r) => r.isDemo) };
  }, [reviews]);

  if (!data) return <div className="h-40 skeleton rounded-card" />;
  if (!stats.n)
    return (
      <div className="rounded-card border border-dashed border-line-strong bg-ivory px-6 py-10 text-center">
        <p className="font-semibold text-navy">Chưa có đánh giá</p>
        <p className="mt-1 text-[14.5px] text-muted">Chỉ khách đã sử dụng dịch vụ qua Booking Hạ Long mới có thể viết đánh giá.</p>
      </div>
    );

  const types = [...new Set(reviews.map((r) => r.travelerType))];
  const list = reviews
    .filter((r) => type === 'all' || r.travelerType === type)
    .sort((a, b) => (sort === 'high' ? b.rating - a.rating : sort === 'low' ? a.rating - b.rating : b.stayDate.localeCompare(a.stayDate)));

  return (
    <div>
      <div className="grid gap-8 rounded-card bg-ivory p-5 sm:p-7 md:grid-cols-[220px_1fr_1fr]">
        <div>
          <div className="flex items-baseline gap-2">
            <span className="font-serif font-medium text-[48px] leading-none text-navy">{vn(stats.avg)}</span>
            <span className="text-muted">/ 5</span>
          </div>
          <p className="mt-2 font-semibold text-navy">{verdict(stats.avg)}</p>
          <p className="text-[14px] text-muted">{stats.n} đánh giá đã xác thực</p>
          {stats.demo && (
            <Badge tone="gold" className="mt-3">
              Đánh giá mẫu
            </Badge>
          )}
        </div>
        <ul className="space-y-1.5" aria-label="Phân bố số sao">
          {stats.dist.map(({ k, c }) => (
            <li key={k} className="flex items-center gap-3 text-[13.5px]">
              <span className="w-10 shrink-0 text-muted">{k} sao</span>
              <span className="h-2 flex-1 overflow-hidden rounded-full bg-line">
                <span className="block h-full rounded-full bg-gold" style={{ width: `${(c / stats.n) * 100}%` }} />
              </span>
              <span className="w-6 text-right tabular-nums text-muted">{c}</span>
            </li>
          ))}
        </ul>
        <ul className="grid grid-cols-2 gap-x-5 gap-y-3 self-start">
          {stats.scores.map((s) => (
            <li key={s.k}>
              <div className="flex justify-between text-[13.5px]">
                <span className="text-muted">{SCORE_LABEL[s.k]}</span>
                <span className="font-semibold tabular-nums text-navy">{vn(s.v)}</span>
              </div>
              <span className="mt-1 block h-1.5 overflow-hidden rounded-full bg-line">
                <span className="block h-full rounded-full bg-teal" style={{ width: `${(s.v / 5) * 100}%` }} />
              </span>
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 sm:mx-0 sm:px-0" role="group" aria-label="Lọc theo nhóm khách">
          {(['all', ...types] as const).map((t) => (
            <button
              key={t}
              type="button"
              aria-pressed={type === t}
              onClick={() => {
                setType(t);
                setLimit(4);
              }}
              className={cn('h-10 shrink-0 rounded-full border px-4 text-[14px] font-medium', type === t ? 'border-navy bg-navy text-white' : 'border-line bg-white text-navy hover:border-line-strong')}
            >
              {t === 'all' ? 'Tất cả' : TRAVELER_TYPE_LABEL[t]}
            </button>
          ))}
        </div>
        <label className="flex items-center gap-2 text-[14px] text-muted">
          Sắp xếp
          <select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} className="h-10 rounded-input border border-line bg-white px-3 text-navy">
            <option value="new">Mới nhất</option>
            <option value="high">Điểm cao nhất</option>
            <option value="low">Điểm thấp nhất</option>
          </select>
        </label>
      </div>

      <ul className="mt-6 grid gap-x-10 gap-y-8 md:grid-cols-2">
        {list.slice(0, limit).map((r) => {
          const reply = data.replies.find((x) => x.reviewId === r.id);
          return (
            <li key={r.id}>
              <article>
                <header className="flex items-center gap-3">
                  <span className="grid size-10 shrink-0 place-items-center rounded-full bg-mist text-[14px] font-semibold text-teal" aria-hidden>
                    {initials(r.authorName)}
                  </span>
                  <div className="min-w-0">
                    <p className="font-semibold text-navy">{r.authorName}</p>
                    <p className="text-[13px] text-muted">
                      {TRAVELER_TYPE_LABEL[r.travelerType]} · Sử dụng {formatDate(r.stayDate)}
                    </p>
                  </div>
                </header>
                <div className="mt-3 flex items-center gap-2">
                  <span className="inline-flex" aria-label={`${r.rating} trên 5 sao`}>
                    {[1, 2, 3, 4, 5].map((i) => (
                      <Star key={i} className={cn('size-4', i <= r.rating ? 'fill-gold text-gold' : 'text-line-strong')} aria-hidden />
                    ))}
                  </span>
                  <h3 className="text-[15px] font-semibold text-navy">{r.title}</h3>
                </div>
                <p className="mt-2 text-[15px] leading-relaxed text-ink">{r.content}</p>
                {reply && (
                  <div className="mt-3 rounded-[12px] border-l-2 border-teal bg-mist/60 px-4 py-3 text-[14px]">
                    <p className="font-semibold text-navy">Phản hồi từ đối tác</p>
                    <p className="mt-1 text-ink">{reply.content}</p>
                  </div>
                )}
              </article>
            </li>
          );
        })}
      </ul>
      {list.length > limit && (
        <Button variant="outline" className="mt-8" onClick={() => setLimit((l) => l + 6)}>
          Xem thêm đánh giá ({list.length - limit})
        </Button>
      )}
      <p className="mt-6 text-[13px] text-subtle">Đánh giá chỉ được viết sau khi đơn hoàn thành, mỗi đơn một đánh giá.</p>
    </div>
  );
}
