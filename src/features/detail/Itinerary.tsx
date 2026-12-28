import { useState } from 'react';
import { ChevronDown, MapPin, UtensilsCrossed } from 'lucide-react';
import { Img } from '@/components/media/Img';
import { useTilt } from '@/features/scene/useTilt';
import type { ImageRef, ItineraryDay } from '@/types/models';
import { cn } from '@/utils/format';
import { splitDayTitle } from './tripText';
import '@/styles/cruise.css';

const MEAL: Record<string, string> = { breakfast: 'Bữa sáng', brunch: 'Brunch', lunch: 'Bữa trưa', dinner: 'Bữa tối', snack: 'Ăn nhẹ' };

/**
 * Lịch trình theo ngày dạng dòng thời gian, mỗi ngày gập lại được.
 * `photos`: ảnh dùng cho ngày không có ảnh riêng (tối đa 2, xếp chồng).
 */
export function ItineraryTimeline({ days, photos }: { days: ItineraryDay[]; photos?: ImageRef[] }) {
  const [open, setOpen] = useState<Set<number>>(() => new Set(days.map((_, i) => i)));
  const toggle = (i: number) =>
    setOpen((s) => {
      const n = new Set(s);
      if (n.has(i)) n.delete(i);
      else n.add(i);
      return n;
    });
  return (
    <ol className="space-y-12 lg:space-y-16">
      {days.map((d, i) => {
        const isOpen = open.has(i);
        const [label, title] = splitDayTitle(d.title);
        const pics = d.image ? [d.image] : days.length === 1 ? (photos ?? []).slice(0, 2) : [];
        return (
          <li key={d.title}>
            <h3>
              <button type="button" onClick={() => toggle(i)} aria-expanded={isOpen} className="group flex w-full items-start justify-between gap-5 text-left">
                <span className="min-w-0">
                  {label && <span className="block text-[16px] font-bold text-teal">{label}</span>}
                  <span className="mt-0.5 block font-serif text-[23px] font-medium leading-[1.25] text-navy lg:text-[28px]">{title}</span>
                  {d.meals.length > 0 && (
                    <span className="mt-2 flex items-center gap-2 text-[15px] font-normal tracking-normal text-muted">
                      <UtensilsCrossed className="size-4 shrink-0" aria-hidden />
                      {d.meals.join(', ')}
                    </span>
                  )}
                </span>
                <span className="grid size-11 shrink-0 place-items-center rounded-full bg-mist text-teal transition-colors group-hover:bg-teal group-hover:text-white">
                  <ChevronDown className={cn('size-5 transition-transform', isOpen && 'rotate-180')} aria-hidden />
                </span>
              </button>
            </h3>
            {isOpen && (
              <div className="trip-day mt-7 lg:mt-9" data-photo={pics.length > 0}>
                <div>
                  <ol>
                    {d.stops.map((s) => {
                      // Tên hoạt động đã nói rõ bữa ăn thì không lặp lại nhãn
                      const meal = s.meal && !s.title.toLowerCase().includes(MEAL[s.meal].toLowerCase()) ? MEAL[s.meal] : null;
                      return (
                        <li key={s.time + s.title} className="trip-stop" data-place={!!s.place}>
                          <span className="trip-time">{s.time}</span>
                          <div>
                            <p className="text-[17px] font-bold leading-[28px] text-navy">{s.title}</p>
                            {s.description && <p className="mt-1 text-[16px] leading-relaxed text-ink">{s.description}</p>}
                            {(s.place || meal) && (
                              <p className="mt-1 flex flex-wrap gap-x-4 text-[15px] text-muted">
                                {s.place && (
                                  <span className="inline-flex items-center gap-1.5">
                                    <MapPin className="size-4 shrink-0" aria-hidden />
                                    {s.place}
                                  </span>
                                )}
                                {meal && (
                                  <span className="inline-flex items-center gap-1.5">
                                    <UtensilsCrossed className="size-4 shrink-0" aria-hidden />
                                    {meal}
                                  </span>
                                )}
                              </p>
                            )}
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                  {d.note && <p className="mt-6 text-[15px] text-muted">{d.note}</p>}
                </div>
                {pics.length > 0 && <DayPhotos pics={pics} />}
              </div>
            )}
          </li>
        );
      })}
    </ol>
  );
}

function DayPhotos({ pics }: { pics: ImageRef[] }) {
  const tilt = useTilt();
  const caption = pics.length === 1 ? pics[0].caption : undefined;
  return (
    <figure className="trip-photo card3d" data-stack={pics.length > 1} {...tilt}>
      {pics.map((p) => (
        // Khung dọc cắt từ ảnh ngang nên cần bản ảnh rộng gấp đôi khung
        <div key={p.src} className="home-tilt">
          <Img src={p.src} alt={p.alt} sizes={pics.length > 1 ? '(min-width: 768px) 560px, 80vw' : '(min-width: 768px) 700px, 110vw'} className="home-tilt-img" />
        </div>
      ))}
      {caption && <figcaption className="mt-3 text-[14px] text-muted">{caption}</figcaption>}
    </figure>
  );
}
