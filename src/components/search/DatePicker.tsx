import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { addDays, addMonths, dayOfWeek, diffDays, formatDate, todayISO } from '@/utils/date';
import { cn } from '@/utils/format';
import { useMediaQuery } from '@/hooks/useData';

const WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
const MONTHS = ['Tháng 1', 'Tháng 2', 'Tháng 3', 'Tháng 4', 'Tháng 5', 'Tháng 6', 'Tháng 7', 'Tháng 8', 'Tháng 9', 'Tháng 10', 'Tháng 11', 'Tháng 12'];

const monthStart = (iso: string) => `${iso.slice(0, 7)}-01`;

function monthDays(first: string): (string | null)[] {
  const offset = (dayOfWeek(first) + 6) % 7; // Thứ Hai đầu tuần
  const days: (string | null)[] = Array.from({ length: offset }, () => null);
  let d = first;
  while (d.slice(0, 7) === first.slice(0, 7)) {
    days.push(d);
    d = addDays(d, 1);
  }
  return days;
}

export interface DayMeta {
  /** Giá hiển thị dưới ngày (đã định dạng ngắn) */
  label?: string;
  disabled?: boolean;
}

interface BaseProps {
  min?: string;
  max?: string;
  /** Số tháng hiển thị cùng lúc trên desktop (mặc định 2) */
  months?: 1 | 2;
  dayMeta?: (date: string) => DayMeta | undefined;
  className?: string;
}

/** Lịch chọn khoảng ngày (nhận/trả phòng). Ngày kết thúc phải sau ngày bắt đầu. */
export function RangeCalendar({ start, end, onChange, maxNights = 30, ...rest }: BaseProps & { start: string; end: string; onChange: (start: string, end: string) => void; maxNights?: number }) {
  const [hover, setHover] = useState('');
  const pick = (d: string) => {
    if (!start || (start && end) || d <= start) onChange(d, '');
    else if (diffDays(start, d) > maxNights) onChange(d, '');
    else onChange(start, d);
  };
  const inRange = (d: string) => {
    const to = end || hover;
    return !!start && !!to && d > start && d < to;
  };
  return <CalendarGrid {...rest} selected={[start, end]} inRange={inRange} onPick={pick} onHover={setHover} focus={start} />;
}

/** Lịch chọn một ngày (du thuyền, tour, vé, xe). */
export function DateCalendar({ value, onChange, ...rest }: BaseProps & { value: string; onChange: (d: string) => void }) {
  return <CalendarGrid {...rest} selected={[value, '']} inRange={() => false} onPick={onChange} focus={value} />;
}

function CalendarGrid({
  min = todayISO(),
  max = addMonths(todayISO(), 18),
  months = 2,
  dayMeta,
  selected,
  inRange,
  onPick,
  onHover,
  focus,
  className,
}: BaseProps & { selected: [string, string]; inRange: (d: string) => boolean; onPick: (d: string) => void; onHover?: (d: string) => void; focus?: string }) {
  const wide = useMediaQuery('(min-width: 768px)');
  const count = wide ? months : 1;
  const [cursor, setCursor] = useState(() => monthStart(focus && focus >= min ? focus : min));
  const visible = useMemo(() => Array.from({ length: count }, (_, i) => addMonths(cursor, i)), [cursor, count]);
  const canPrev = cursor > monthStart(min);
  const canNext = addMonths(cursor, count) <= monthStart(max);
  const today = todayISO();

  return (
    <div className={cn('select-none', className)}>
      <div className="relative flex gap-8">
        <button type="button" onClick={() => setCursor(addMonths(cursor, -1))} disabled={!canPrev} aria-label="Tháng trước" className="absolute left-0 top-0 grid size-9 place-items-center rounded-full text-navy hover:bg-mist disabled:opacity-30">
          <ChevronLeft className="size-5" />
        </button>
        <button type="button" onClick={() => setCursor(addMonths(cursor, 1))} disabled={!canNext} aria-label="Tháng sau" className="absolute right-0 top-0 grid size-9 place-items-center rounded-full text-navy hover:bg-mist disabled:opacity-30">
          <ChevronRight className="size-5" />
        </button>
        {visible.map((m) => (
          <div key={m} className="min-w-0 flex-1">
            <p className="mb-3 text-center text-[15px] font-semibold leading-9 text-navy" aria-live="polite">
              {MONTHS[Number(m.slice(5, 7)) - 1]}, {m.slice(0, 4)}
            </p>
            <div className="grid grid-cols-7 text-center text-[12px] font-medium text-subtle" aria-hidden>
              {WEEKDAYS.map((w) => (
                <span key={w} className="py-1.5">
                  {w}
                </span>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-y-1" role="grid" aria-label={`${MONTHS[Number(m.slice(5, 7)) - 1]} ${m.slice(0, 4)}`}>
              {monthDays(m).map((d, i) => {
                if (!d) return <span key={`e${i}`} />;
                const meta = dayMeta?.(d);
                const disabled = d < min || d > max || !!meta?.disabled;
                const isStart = d === selected[0];
                const isEnd = d === selected[1];
                const active = isStart || isEnd;
                const ranged = inRange(d);
                return (
                  <button
                    key={d}
                    type="button"
                    disabled={disabled}
                    onClick={() => onPick(d)}
                    onMouseEnter={() => onHover?.(d)}
                    aria-pressed={active}
                    aria-label={`${formatDate(d)}${meta?.label ? `, ${meta.label}` : ''}${disabled ? ', không khả dụng' : ''}`}
                    className={cn(
                      'relative flex h-11 flex-col items-center justify-center text-[14px] tabular transition-colors md:h-12',
                      ranged && 'bg-mist',
                      isStart && selected[1] && 'rounded-l-full bg-mist',
                      isEnd && 'rounded-r-full bg-mist',
                      disabled ? 'cursor-not-allowed text-subtle/50 line-through decoration-subtle/40' : 'text-ink',
                    )}
                  >
                    <span
                      className={cn(
                        'grid size-10 place-items-center rounded-full md:size-11',
                        active ? 'bg-teal font-semibold text-white' : !disabled && 'hover:ring-1 hover:ring-teal',
                        d === today && !active && 'font-semibold text-teal',
                      )}
                    >
                      <span className="leading-none">{Number(d.slice(8))}</span>
                      {meta?.label && !disabled && <span className={cn('mt-0.5 text-[9.5px] leading-none', active ? 'text-white/85' : 'text-muted')}>{meta.label}</span>}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
