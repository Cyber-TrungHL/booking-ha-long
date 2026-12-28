import { useState, type ReactNode } from 'react';
import { CalendarDays, Users } from 'lucide-react';
import { Modal, Popover } from '@/components/ui/overlay';
import { Button } from '@/components/ui/button';
import { DateCalendar, RangeCalendar } from '@/components/search/DatePicker';
import { GuestPicker, guestSummary, type GuestValue } from '@/components/search/GuestPicker';
import { useMediaQuery } from '@/hooks/useData';
import { useSearchStore } from '@/stores/searchStore';
import { diffDays, formatDate } from '@/utils/date';
import { cn } from '@/utils/format';
import { isISODate, parseChildAges, parseIntParam, Q } from '@/utils/searchParams';
import { useUrlFilters } from './filters';

export interface Criteria {
  checkIn: string;
  checkOut: string;
  date: string;
  adults: number;
  childAges: number[];
  rooms: number;
}

/** Tiêu chí ngày / khách đọc từ URL (ưu tiên) hoặc từ lần tìm kiếm gần nhất. */
export function useCriteria(): Criteria & { set: (p: Partial<Criteria>) => void } {
  const f = useUrlFilters();
  const store = useSearchStore();
  const p = f.params;
  const checkIn = isISODate(p.get(Q.checkIn)) ? p.get(Q.checkIn)! : '';
  const checkOut = isISODate(p.get(Q.checkOut)) ? p.get(Q.checkOut)! : '';
  const date = isISODate(p.get(Q.date)) ? p.get(Q.date)! : '';
  const adults = parseIntParam(p.get(Q.adults), store.criteria.adults || 2, 1, 40);
  const childAges = p.has(Q.children) ? parseChildAges(p.get(Q.children)) : p.has(Q.adults) ? [] : store.criteria.childAges;
  const rooms = parseIntParam(p.get(Q.rooms), 1, 1, 10);
  const set = (patch: Partial<Criteria>) => {
    const next = { checkIn, checkOut, date, adults, childAges, rooms, ...patch };
    f.setMany({
      [Q.checkIn]: next.checkIn || null,
      [Q.checkOut]: next.checkOut || null,
      [Q.date]: next.date || null,
      [Q.adults]: String(next.adults),
      [Q.children]: next.childAges.length ? next.childAges.join(',') : null,
      [Q.rooms]: next.rooms > 1 ? String(next.rooms) : null,
    });
    store.set({ checkIn: next.checkIn, checkOut: next.checkOut, date: next.date || store.criteria.date, adults: next.adults, childAges: next.childAges, rooms: next.rooms });
  };
  return { checkIn, checkOut, date, adults, childAges, rooms, set };
}

function Slot({ icon: I, label, value, title, children, grow, align, dock }: { icon: typeof Users; label: string; value: string; title: string; children: (close: () => void) => ReactNode; grow?: boolean; align?: 'start' | 'end'; dock?: boolean }) {
  const [open, setOpen] = useState(false);
  const desktop = useMediaQuery('(min-width: 768px)');
  const btn = (
    <button type="button" onClick={() => setOpen(true)} aria-expanded={open} className={cn('flex items-center gap-3 rounded-[12px] px-4 text-left transition-colors', dock ? 'min-h-[60px] hover:bg-mist' : 'min-h-14 border border-line bg-white hover:border-line-strong', open && (dock ? 'bg-mist' : 'border-teal'), grow ? 'flex-[1.4]' : 'flex-1')}>
      <I className="size-5 shrink-0 text-teal" strokeWidth={1.7} aria-hidden />
      <span className="min-w-0">
        <span className="block text-[13px] font-medium text-muted">{label}</span>
        <span className="block truncate text-[15px] font-semibold text-navy">{value}</span>
      </span>
    </button>
  );
  const close = () => setOpen(false);
  if (desktop)
    return (
      <Popover open={open} onOpenChange={setOpen} trigger={btn} align={align} className="max-w-[calc(100vw-32px)] p-5">
        {children(close)}
      </Popover>
    );
  return (
    <>
      {btn}
      <Modal open={open} onOpenChange={setOpen} title={title} footer={<Button block onClick={close}>Xong</Button>}>
        {children(close)}
      </Modal>
    </>
  );
}

/** Thanh chọn ngày + khách gọn. `dock`: khối trắng nổi dùng trong PageHero, `extra` là ô thêm bên phải (nút, bộ chọn). */
export function CriteriaBar({ mode, roomsLabel, className, dateLabel = 'Ngày sử dụng', dayMeta, stacked, dock, extra }: { mode: 'range' | 'date'; roomsLabel?: string; className?: string; dateLabel?: string; dayMeta?: Parameters<typeof DateCalendar>[0]['dayMeta']; stacked?: boolean; dock?: boolean; extra?: ReactNode }) {
  const c = useCriteria();
  const nights = c.checkIn && c.checkOut ? diffDays(c.checkIn, c.checkOut) : 0;
  const guests: GuestValue = { adults: c.adults, childAges: c.childAges, rooms: roomsLabel ? c.rooms : undefined };
  return (
    <div className={cn('flex flex-col', dock ? 'dock gap-1 p-2 sm:flex-row sm:items-center' : 'gap-2', !stacked && !dock && 'sm:flex-row', className)}>
      {mode === 'range' ? (
        <Slot dock={dock} align={stacked ? 'end' : 'start'} icon={CalendarDays} label="Nhận phòng – Trả phòng" grow title="Chọn ngày" value={c.checkIn ? `${formatDate(c.checkIn)} – ${c.checkOut ? formatDate(c.checkOut) : '…'}${nights ? ` · ${nights} đêm` : ''}` : 'Chọn ngày để xem giá chính xác'}>
          {(close) => (
            <div className="md:w-[680px]">
              <RangeCalendar
                start={c.checkIn}
                end={c.checkOut}
                dayMeta={dayMeta}
                onChange={(s, e) => {
                  c.set({ checkIn: s, checkOut: e });
                  if (e) close();
                }}
              />
            </div>
          )}
        </Slot>
      ) : (
        <Slot dock={dock} align={stacked ? 'end' : 'start'} icon={CalendarDays} label={dateLabel} title="Chọn ngày" value={c.date ? formatDate(c.date) : 'Chọn ngày'}>
          {(close) => (
            <DateCalendar
              value={c.date}
              dayMeta={dayMeta}
              className="md:w-[680px]"
              onChange={(d) => {
                c.set({ date: d });
                close();
              }}
            />
          )}
        </Slot>
      )}
      {dock && <span className="mx-2 hidden h-9 w-px shrink-0 bg-line sm:block" aria-hidden />}
      <Slot dock={dock} align={stacked ? 'end' : 'start'} icon={Users} label="Khách" title="Số khách" value={guestSummary(guests, roomsLabel)}>
        {() => (
          <div className="md:w-[340px]">
            <GuestPicker value={guests} roomsLabel={roomsLabel} onChange={(v) => c.set({ adults: v.adults, childAges: v.childAges, rooms: v.rooms ?? 1 })} />
          </div>
        )}
      </Slot>
      {extra}
    </div>
  );
}
