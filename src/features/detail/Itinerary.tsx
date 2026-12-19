import { useState } from 'react';
import { ChevronDown, MapPin, UtensilsCrossed } from 'lucide-react';
import { Img } from '@/components/media/Img';
import type { ItineraryDay } from '@/types/models';
import { cn } from '@/utils/format';

const MEAL: Record<string, string> = { breakfast: 'Bữa sáng', brunch: 'Brunch', lunch: 'Bữa trưa', dinner: 'Bữa tối', snack: 'Ăn nhẹ' };

/** Lịch trình theo ngày dạng dòng thời gian; ngày đầu mở sẵn, các ngày sau gập lại trên mobile. */
export function ItineraryTimeline({ days }: { days: ItineraryDay[] }) {
  const [open, setOpen] = useState<Set<number>>(() => new Set(days.map((_, i) => i)));
  const toggle = (i: number) =>
    setOpen((s) => {
      const n = new Set(s);
      if (n.has(i)) n.delete(i);
      else n.add(i);
      return n;
    });
  return (
    <ol className="space-y-4">
      {days.map((d, i) => {
        const isOpen = open.has(i);
        return (
          <li key={d.title} className="overflow-hidden rounded-card border border-line bg-white">
            <h3>
              <button type="button" onClick={() => toggle(i)} aria-expanded={isOpen} className="flex w-full items-center gap-4 px-4 py-4 text-left hover:bg-ivory sm:px-5">
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-navy text-[14px] font-semibold text-white">{days.length > 1 ? i + 1 : <MapPin className="size-4" aria-hidden />}</span>
                <span className="min-w-0 flex-1">
                  <span className="block text-[16px] font-semibold text-navy">{d.title}</span>
                  {d.meals.length > 0 && (
                    <span className="mt-0.5 flex items-center gap-1.5 text-[13px] text-muted">
                      <UtensilsCrossed className="size-3.5" aria-hidden />
                      {d.meals.join(' · ')}
                    </span>
                  )}
                </span>
                <ChevronDown className={cn('size-5 shrink-0 text-muted transition-transform', isOpen && 'rotate-180')} aria-hidden />
              </button>
            </h3>
            {isOpen && (
              <div className={cn('grid gap-6 border-t border-line px-4 py-5 sm:px-5', d.image && 'md:grid-cols-[1fr_220px]')}>
                <ol className="relative">
                  {d.stops.map((s, k) => (
                    <li key={s.time + s.title} className="relative grid grid-cols-[52px_1fr] gap-3 pb-5 last:pb-0">
                      <span className="pt-0.5 text-[13.5px] font-semibold tabular-nums text-teal">{s.time}</span>
                      <div className="relative border-l border-line pl-5">
                        <span className={cn('absolute -left-[5px] top-[7px] size-[9px] rounded-full', k === 0 ? 'bg-teal' : 'border-2 border-teal bg-white')} aria-hidden />
                        <p className="text-[15px] font-medium text-navy">{s.title}</p>
                        {s.description && <p className="mt-0.5 text-[14px] leading-relaxed text-muted">{s.description}</p>}
                        <p className="mt-1 flex flex-wrap gap-x-3 text-[12.5px] text-subtle">
                          {s.place && (
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="size-3.5" aria-hidden />
                              {s.place}
                            </span>
                          )}
                          {s.meal && <span className="font-medium text-gold-700">{MEAL[s.meal]}</span>}
                        </p>
                      </div>
                    </li>
                  ))}
                </ol>
                {d.image && (
                  <figure className="hidden md:block">
                    <Img src={d.image.src} alt={d.image.alt} sizes="220px" className="aspect-[4/5] w-full rounded-[12px]" />
                    {d.image.caption && <figcaption className="mt-1.5 text-[12px] text-subtle">{d.image.caption}</figcaption>}
                  </figure>
                )}
                {d.note && <p className="text-[13.5px] text-muted md:col-span-2">{d.note}</p>}
              </div>
            )}
          </li>
        );
      })}
    </ol>
  );
}
