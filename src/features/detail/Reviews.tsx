import { useMemo, useState } from 'react';
import { Star } from 'lucide-react';
import { db } from '@/database/db';
import { useLive } from '@/hooks/useData';
import { Badge } from '@/components/ui/primitives';
import { Button } from '@/components/ui/button';
import { TRAVELER_TYPE_LABEL } from '@/constants/labels';
import type { Review, TravelerType } from '@/types/models';
import { formatDate } from '@/utils/date';
import { cn } from '@/utils/format';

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
      <div className="rounded-[18px] bg-mist px-6 py-12 text-center">
        <p className="font-serif text-[22px] font-medium text-navy">Chưa có đánh giá</p>
        <p className="mx-auto mt-2 max-w-[34em] text-[16px] text-ink">Chỉ khách đã sử dụng dịch vụ qua Booking Hạ Long mới có thể viết đánh giá.</p>
      </div>
    );

  const types = [...new Set(reviews.map((r) => r.travelerType))];
  const list = reviews
    .filter((r) => type === 'all' || r.travelerType === type)
    .sort((a, b) => (sort === 'high' ? b.rating - a.rating : sort === 'low' ? a.rating - b.rating : b.stayDate.localeCompare(a.stayDate)));

  return (
    <div>
      <div className="grid gap-x-12 gap-y-8 sm:grid-cols-[auto_1fr] xl:grid-cols-[auto_1fr_1.2fr]">
        <div className="sm:row-span-2 xl:row-span-1">
          <p className="flex items-baseline gap-2">
            <span className="font-serif text-[80px] font-medium leading-[0.9] text-navy lg:text-[96px]">{vn(stats.avg)}</span>
            <span className="text-[18px] text-muted">/ 5</span>
          </p>
          <p className="mt-4 text-[18px] font-bold text-navy">{verdict(stats.avg)}</p>
          <p className="text-[15px] text-muted">{stats.n} đánh giá đã xác thực</p>
          {stats.demo && (
            <Badge tone="gold" className="mt-3 text-[13px]">
              Đánh giá mẫu
            </Badge>
          )}
        </div>
        <ul className="space-y-2.5 self-center" aria-label="Phân bố số sao">
          {stats.dist.map(({ k, c }) => (
            <li key={k} className="flex items-center gap-3 text-[15px]">
              <span className="w-11 shrink-0 text-ink">{k} sao</span>
              <Bar value={c / stats.n} className="flex-1" fill="bg-gold" />
              <span className="w-5 text-right tabular-nums text-muted">{c}</span>
            </li>
          ))}
        </ul>
        {stats.scores.length > 0 && (
          <ul className="grid grid-cols-2 gap-x-8 gap-y-4 self-center" aria-label="Điểm theo tiêu chí">
            {stats.scores.map((s) => (
              <li key={s.k}>
                <div className="mb-1.5 flex justify-between gap-2 text-[15px]">
                  <span className="text-ink">{SCORE_LABEL[s.k]}</span>
                  <span className="font-bold tabular-nums text-navy">{vn(s.v)}</span>
                </div>
                <Bar value={s.v / 5} className="block" fill="bg-teal" />
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="mt-10 flex flex-wrap items-center justify-between gap-x-6 gap-y-3">
        <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 py-1 sm:mx-0 sm:px-0" role="group" aria-label="Lọc theo nhóm khách">
          {(['all', ...types] as const).map((t) => (
            <button
              key={t}
              type="button"
              aria-pressed={type === t}
              onClick={() => {
                setType(t);
                setLimit(4);
              }}
              className={cn('h-11 shrink-0 rounded-full px-5 text-[15px] font-semibold transition-colors', type === t ? 'bg-teal text-white' : 'bg-mist text-teal hover:bg-teal/15')}
            >
              {t === 'all' ? 'Tất cả' : TRAVELER_TYPE_LABEL[t]}
            </button>
          ))}
        </div>
        <label className="flex items-center gap-3 text-[15px] text-muted">
          Sắp xếp
          <select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} className="h-11 rounded-input border border-line-strong bg-white px-3 text-[15px] text-navy">
            <option value="new">Mới nhất</option>
            <option value="high">Điểm cao nhất</option>
            <option value="low">Điểm thấp nhất</option>
          </select>
        </label>
      </div>

      <ul className="mt-8 grid gap-x-14 gap-y-11 md:grid-cols-2">
        {list.slice(0, limit).map((r) => {
          const reply = data.replies.find((x) => x.reviewId === r.id);
          return (
            <li key={r.id}>
              <article className="flex h-full flex-col">
                <span className="inline-flex gap-0.5" role="img" aria-label={`${r.rating} trên 5 sao`}>
                  {[1, 2, 3, 4, 5].map((i) => (
                    <Star key={i} className={cn('size-[18px]', i <= r.rating ? 'fill-gold text-gold' : 'text-line-strong')} aria-hidden />
                  ))}
                </span>
                <h3 className="mt-3 font-serif text-[21px] font-medium leading-snug lg:text-[23px]">{r.title}</h3>
                <p className="mt-2 text-[16px] leading-[1.7] text-ink">{r.content}</p>
                <p className="mt-4 text-[15px] text-muted">
                  <span className="font-bold text-navy">{r.authorName}</span>
                  <br />
                  {TRAVELER_TYPE_LABEL[r.travelerType]}, sử dụng ngày {formatDate(r.stayDate)}
                </p>
                {reply && (
                  <div className="mt-4 rounded-[14px] bg-mist px-5 py-4 text-[15px] leading-relaxed">
                    <p className="font-bold text-navy">Phản hồi từ đối tác</p>
                    <p className="mt-1 text-ink">{reply.content}</p>
                  </div>
                )}
              </article>
            </li>
          );
        })}
      </ul>
      {list.length > limit && (
        <Button variant="outline" className="mt-10" onClick={() => setLimit((l) => l + 6)}>
          Xem thêm đánh giá ({list.length - limit})
        </Button>
      )}
      <p className="mt-9 text-[14px] text-muted">Đánh giá chỉ được viết sau khi đơn hoàn thành, mỗi đơn một đánh giá.</p>
    </div>
  );
}

function Bar({ value, fill, className }: { value: number; fill: string; className?: string }) {
  return (
    <span className={cn('h-1.5 overflow-hidden rounded-full bg-line', className)} aria-hidden>
      <span className={cn('block h-full rounded-full', fill)} style={{ width: `${value * 100}%` }} />
    </span>
  );
}
