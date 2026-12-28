import { useEffect, useRef, useState } from 'react';
import { MapPin, UtensilsCrossed } from 'lucide-react';
import { Img } from '@/components/media/Img';
import { useMotion } from '@/features/scene/scene3d';
import { useTilt } from '@/features/scene/useTilt';
import type { ItineraryDay, ItineraryStop } from '@/types/models';
import { isIllustrative } from './Gallery';
import type { DayShot } from './comboParts';
import { splitDayTitle } from './tripText';
import '@/styles/cruise.css';

const MEAL: Record<NonNullable<ItineraryStop['meal']>, string> = { breakfast: 'Bữa sáng', brunch: 'Brunch', lunch: 'Bữa trưa', dinner: 'Bữa tối', snack: 'Ăn nhẹ' };

/** Hành trình combo theo ngày: ảnh thật của các dịch vụ dùng trong ngày xếp lớp bên cạnh các mốc giờ. */
export function ComboStory({ days, shots }: { days: ItineraryDay[]; shots: DayShot[][] }) {
  return (
    <ol>
      {days.map((d, i) => {
        const [label, title] = splitDayTitle(d.title);
        return (
          <li key={d.title} className="combo-day" data-photo={!!shots[i]?.length}>
            {!!shots[i]?.length && <Stack shots={shots[i]} />}
            <div className="min-w-0">
              {label && <p className="text-[16px] font-bold text-teal">{label}</p>}
              <h3 className="mt-0.5 font-serif text-[24px] font-medium leading-[1.2] text-navy lg:text-[29px]">{title}</h3>
              {d.meals.length > 0 && (
                <p className="mt-2 flex items-center gap-2 text-[15px] text-muted">
                  <UtensilsCrossed className="size-4 shrink-0" aria-hidden />
                  {d.meals.join(', ')}
                </p>
              )}
              <ol className="mt-6">
                {d.stops.map((s) => (
                  <li key={s.time + s.title} className="trip-stop combo-stop" data-place={!!s.place}>
                    <span className="trip-time">{s.time}</span>
                    <div>
                      <p className="text-[16px] font-bold leading-[28px] text-navy">{s.title}</p>
                      {s.description && <p className="mt-1 text-[15px] leading-relaxed text-ink">{s.description}</p>}
                      {(s.place || s.meal) && (
                        <p className="mt-1 flex flex-wrap gap-x-4 text-[15px] text-muted">
                          {s.place && (
                            <span className="inline-flex items-center gap-1.5">
                              <MapPin className="size-4 shrink-0" aria-hidden />
                              {s.place}
                            </span>
                          )}
                          {s.meal && <span>{MEAL[s.meal]}</span>}
                        </p>
                      )}
                    </div>
                  </li>
                ))}
              </ol>
              {d.note && <p className="mt-5 text-[15px] text-muted">{d.note}</p>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

/** Ảnh phụ trượt ra khỏi ảnh chính khi cuộn tới, sau đó cả hai nghiêng theo chuột ở hai độ sâu khác nhau. */
function Stack({ shots }: { shots: DayShot[] }) {
  const tilt = useTilt();
  const motion = useMotion();
  const ref = useRef<HTMLElement>(null);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && (setSeen(true), io.disconnect()), { rootMargin: '0px 0px -18% 0px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const names = shots.flatMap((s) => s.label ?? []).join(', ');
  const demo = shots.some((s) => isIllustrative(s.image.src));
  const caption = names && demo ? `${names} (có ảnh minh hoạ)` : names || (demo ? 'Ảnh minh hoạ' : '');
  return (
    <figure ref={ref} className="min-w-0" {...tilt}>
      <div className="combo-stack" data-n={shots.length} data-in={seen || !motion}>
        <div className="combo-stack-in">
          {shots.map((s, i) => (
            <div key={s.image.src} className="combo-shot" data-at={i}>
              <Img src={s.image.src} alt={s.image.alt} sizes={i ? '(min-width: 768px) 300px, 60vw' : '(min-width: 768px) 560px, 110vw'} />
            </div>
          ))}
        </div>
      </div>
      {caption && <figcaption className="mt-3.5 text-[14px] leading-relaxed text-muted">{caption}</figcaption>}
    </figure>
  );
}
