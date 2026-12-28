import { useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { BedDouble, CalendarDays, Car, Clock, Gift, Home, MapPin, Route, Sailboat, Search, Ticket, Users } from 'lucide-react';
import { Popover, Modal } from '@/components/ui/overlay';
import { Button } from '@/components/ui/button';

import { DateCalendar, RangeCalendar } from './DatePicker';
import { GuestPicker, guestSummary } from './GuestPicker';
import { useSearchStore } from '@/stores/searchStore';
import { useCatalog } from '@/hooks/useCatalog';
import { useMediaQuery } from '@/hooks/useData';
import { ACTIVITY_CATEGORY_LABEL, COMBO_AUDIENCE_LABEL, CRUISE_ROUTE_LABEL } from '@/constants/labels';
import { TRANSFER_PLACES } from '@/data/defaults';
import { addDays, diffDays, formatDate, todayISO } from '@/utils/date';
import { cn } from '@/utils/format';
import { searchUrl } from '@/utils/searchParams';
import type { Vertical } from '@/types/models';

const TABS: { key: Vertical; label: string; icon: typeof BedDouble }[] = [
  { key: 'cruise', label: 'Du thuyền', icon: Sailboat },
  { key: 'hotel', label: 'Khách sạn', icon: BedDouble },
  { key: 'villa', label: 'Villa', icon: Home },
  { key: 'tour', label: 'Tour & Vé', icon: Ticket },
  { key: 'combo', label: 'Combo', icon: Gift },
  { key: 'transfer', label: 'Xe đưa đón', icon: Car },
];

const TIMES = Array.from({ length: 34 }, (_, i) => {
  const m = 5 * 60 + i * 30;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${m % 60 ? '30' : '00'}`;
});

/**
 * Ô tìm kiếm thông minh 6 tab. Desktop: thanh ngang nhiều trường, mỗi trường mở popover.
 * Mobile: các trường xếp dọc, mở bottom sheet.
 */
export function SmartSearch({ className, variant = 'hero' }: { className?: string; variant?: 'hero' | 'compact' }) {
  const { tab, setTab, criteria: c, set } = useSearchStore();
  const navigate = useNavigate();
  const catalog = useCatalog();
  const [error, setError] = useState('');

  const submit = () => {
    setError('');
    if ((tab === 'hotel' || tab === 'villa') && c.checkIn && !c.checkOut) return setError('Vui lòng chọn ngày trả phòng.');
    if (tab === 'transfer' && (!c.from || !c.to)) return setError('Vui lòng chọn điểm đón và điểm đến.');
    if (tab === 'transfer' && c.from === c.to) return setError('Điểm đón và điểm đến cần khác nhau.');
    navigate(searchUrl(tab, c));
  };

  const nights = c.checkIn && c.checkOut ? diffDays(c.checkIn, c.checkOut) : 0;
  const guests = { adults: c.adults, childAges: c.childAges, rooms: tab === 'hotel' ? c.rooms : undefined };
  const roomsLabel = tab === 'hotel' ? 'Phòng' : undefined;
  const areas = catalog.areas.filter((a) => (tab === 'hotel' ? catalog.hotels : catalog.villas).some((p) => p.areaId === a.id));

  const fields: ReactNode[] = [];
  if (tab === 'hotel' || tab === 'villa') {
    fields.push(
      <Field key="where" icon={MapPin} label="Khu vực" value={areas.find((a) => a.slug === c.where)?.name ?? 'Tất cả khu vực'} title="Chọn khu vực">
        {(close) => (
          <OptionList
            options={[{ value: '', label: 'Tất cả khu vực' }, ...areas.map((a) => ({ value: a.slug, label: a.name, hint: a.shortDescription }))]}
            value={c.where}
            onPick={(v) => {
              set({ where: v });
              close();
            }}
          />
        )}
      </Field>,
      <Field key="dates" icon={CalendarDays} label="Nhận phòng – Trả phòng" value={c.checkIn ? `${formatDate(c.checkIn)} – ${c.checkOut ? formatDate(c.checkOut) : '…'}` : 'Chọn ngày'} hint={nights ? `${nights} đêm` : undefined} wide title="Chọn ngày nhận và trả phòng">
        {(close) => (
          <div className="md:w-[680px]">
            <RangeCalendar
              start={c.checkIn}
              end={c.checkOut}
              onChange={(s, e) => {
                set({ checkIn: s, checkOut: e });
                if (e) close();
              }}
            />
            <CalendarFooter text={c.checkIn && !c.checkOut ? 'Chọn ngày trả phòng' : nights ? `${nights} đêm · ${formatDate(c.checkIn)} – ${formatDate(c.checkOut)}` : 'Chọn ngày nhận phòng'} onClear={() => set({ checkIn: '', checkOut: '' })} />
          </div>
        )}
      </Field>,
    );
  } else if (tab === 'transfer') {
    fields.push(
      <Field key="from" icon={MapPin} label="Điểm đón" value={TRANSFER_PLACES.find((p) => p.id === c.from)?.name ?? 'Chọn điểm đón'} title="Chọn điểm đón">
        {(close) => <OptionList options={TRANSFER_PLACES.map((p) => ({ value: p.id, label: p.name }))} value={c.from} onPick={(v) => (set({ from: v }), close())} />}
      </Field>,
      <Field key="to" icon={MapPin} label="Điểm đến" value={TRANSFER_PLACES.find((p) => p.id === c.to)?.name ?? 'Chọn điểm đến'} title="Chọn điểm đến">
        {(close) => <OptionList options={TRANSFER_PLACES.filter((p) => p.id !== c.from).map((p) => ({ value: p.id, label: p.name }))} value={c.to} onPick={(v) => (set({ to: v }), close())} />}
      </Field>,
      <Field key="date" icon={CalendarDays} label="Ngày đón" value={c.date ? formatDate(c.date) : 'Chọn ngày'} title="Chọn ngày đón">
        {(close) => <DateCalendar months={1} value={c.date} onChange={(d) => (set({ date: d }), close())} className="md:w-[340px]" />}
      </Field>,
      <Field key="time" icon={Clock} label="Giờ đón" value={c.time || 'Chọn giờ'} title="Chọn giờ đón">
        {(close) => (
          <div className="grid max-h-72 grid-cols-4 gap-2 overflow-y-auto md:w-[320px]">
            {TIMES.map((t) => (
              <button key={t} type="button" onClick={() => (set({ time: t }), close())} className={cn('h-10 rounded-button border text-[14px] tabular', c.time === t ? 'border-teal bg-teal text-white' : 'border-line hover:border-teal')}>
                {t}
              </button>
            ))}
          </div>
        )}
      </Field>,
    );
  } else {
    const typeOptions =
      tab === 'cruise'
        ? [
            { value: '', label: 'Tất cả du thuyền' },
            { value: 'overnight', label: 'Du thuyền ngủ đêm' },
            { value: 'day', label: 'Du thuyền trong ngày' },
          ]
        : tab === 'tour'
          ? [{ value: '', label: 'Tất cả trải nghiệm' }, ...Object.entries(ACTIVITY_CATEGORY_LABEL).map(([value, label]) => ({ value, label }))]
          : [{ value: '', label: 'Mọi đối tượng' }, ...Object.entries(COMBO_AUDIENCE_LABEL).map(([value, label]) => ({ value, label }))];
    const routeOptions = [{ value: '', label: 'Tất cả tuyến' }, ...Object.entries(CRUISE_ROUTE_LABEL).map(([value, label]) => ({ value, label }))];
    if (tab === 'cruise')
      fields.push(
        <Field key="route" icon={Route} label="Tuyến vịnh" value={routeOptions.find((o) => o.value === c.route)?.label ?? routeOptions[0].label} title="Chọn tuyến vịnh">
          {(close) => <OptionList options={routeOptions} value={c.route} onPick={(v) => (set({ route: v }), close())} />}
        </Field>,
      );
    fields.push(
      <Field key="type" icon={tab === 'cruise' ? Sailboat : tab === 'tour' ? Ticket : Gift} label={tab === 'cruise' ? 'Loại hành trình' : tab === 'tour' ? 'Loại trải nghiệm' : 'Dành cho'} value={typeOptions.find((o) => o.value === c.duration)?.label ?? typeOptions[0].label} title="Chọn loại">
        {(close) => <OptionList options={typeOptions} value={c.duration} onPick={(v) => (set({ duration: v }), close())} />}
      </Field>,
      <Field key="date" icon={CalendarDays} label={tab === 'tour' ? 'Ngày sử dụng' : 'Ngày khởi hành'} value={c.date ? formatDate(c.date) : 'Chọn ngày'} title="Chọn ngày">
        {(close) => <DateCalendar value={c.date} onChange={(d) => (set({ date: d }), close())} className="md:w-[680px]" />}
      </Field>,
    );
  }
  fields.push(
    <Field key="guests" icon={Users} label={tab === 'transfer' ? 'Số khách' : 'Khách'} value={guestSummary(guests, roomsLabel)} title="Số khách" align="end">
      {() => (
        <div className="md:w-[340px]">
          <GuestPicker value={guests} roomsLabel={roomsLabel} onChange={(v) => set({ adults: v.adults, childAges: v.childAges, rooms: v.rooms ?? c.rooms })} />
        </div>
      )}
    </Field>,
  );

  const hero = variant === 'hero';
  return (
    <section aria-label="Tìm kiếm dịch vụ" className={cn('rounded-banner bg-white shadow-float', className)}>
      <div role="tablist" aria-label="Loại dịch vụ" className="no-scrollbar flex gap-1 overflow-x-auto border-b border-line px-3 pt-2 md:px-5">
        {TABS.map(({ key, label, icon: I }) => (
          <button
            key={key}
            role="tab"
            type="button"
            aria-selected={tab === key}
            onClick={() => {
              setTab(key);
              setError('');
              if (key !== tab) set({ duration: '' });
            }}
            className={cn(
              'relative flex h-12 shrink-0 items-center gap-2 px-3 text-[14.5px] font-medium transition-colors md:px-4',
              tab === key ? 'text-teal' : 'text-muted hover:text-navy',
              'after:absolute after:inset-x-3 after:-bottom-px after:h-0.5 after:rounded-full after:transition-colors',
              tab === key ? 'after:bg-teal' : 'after:bg-transparent',
            )}
          >
            <I className="size-[18px]" strokeWidth={1.7} aria-hidden />
            {label}
          </button>
        ))}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
        className={cn('grid gap-2 p-3 md:p-4 lg:flex lg:items-stretch lg:gap-0', hero && 'lg:p-3')}
      >
        <div className={cn('grid grid-flow-dense grid-cols-2 gap-2 lg:flex lg:flex-1 lg:divide-x lg:divide-line lg:gap-0', tab !== 'cruise' && tab !== 'hotel' && tab !== 'villa' && '[&>*:last-child]:col-span-2')}>{fields}</div>
        <Button type="submit" variant="cta" size="lg" className="h-[52px] lg:ml-3 lg:h-auto lg:min-h-16 lg:px-8">
          <Search className="size-5" aria-hidden /> Tìm kiếm
        </Button>
      </form>
      {error && (
        <p role="alert" className="px-5 pb-4 text-[14px] text-danger">
          {error}
        </p>
      )}
    </section>
  );
}

/* ---------------------------------------------------------------- */

function Field({ icon: I, label, value, hint, title, children, wide, align = 'start' }: { icon: typeof MapPin; label: string; value: string; hint?: string; title: string; children: (close: () => void) => ReactNode; wide?: boolean; align?: 'start' | 'end' }) {
  const [open, setOpen] = useState(false);
  const desktop = useMediaQuery('(min-width: 1024px)');
  const close = () => setOpen(false);
  const trigger = (
    <button
      type="button"
      onClick={() => setOpen(true)}
      aria-haspopup="dialog"
      aria-expanded={open}
      className={cn(
        'flex min-h-14 w-full min-w-0 items-center gap-3 rounded-[12px] border border-line px-3 py-1.5 text-left transition-colors hover:border-line-strong lg:min-h-16 lg:rounded-[10px] lg:border-0 lg:px-4 lg:py-2.5 lg:hover:bg-mist/60 xl:px-5',
        wide ? 'col-span-2 lg:flex-[1.4]' : 'lg:flex-1',
        open && 'border-teal lg:bg-mist/60',
      )}
    >
      <I className="hidden size-5 shrink-0 text-teal sm:block" strokeWidth={1.7} aria-hidden />
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[13px] font-medium text-muted">{label}</span>
        <span className="mt-0.5 block truncate text-[15px] font-semibold text-navy">
          {value}
          {hint && <span className="ml-2 font-normal text-muted">· {hint}</span>}
        </span>
      </span>
    </button>
  );
  if (desktop)
    return (
      <Popover open={open} onOpenChange={setOpen} trigger={<div className={cn('flex', wide ? 'lg:flex-[1.4]' : 'lg:flex-1')}>{trigger}</div>} align={align} className="max-w-[calc(100vw-32px)] p-5">
        {children(close)}
      </Popover>
    );
  return (
    <>
      {trigger}
      <Modal open={open} onOpenChange={setOpen} title={title} footer={<Button block onClick={close}>Xong</Button>}>
        {children(close)}
      </Modal>
    </>
  );
}

function OptionList({ options, value, onPick }: { options: { value: string; label: string; hint?: string }[]; value: string; onPick: (v: string) => void }) {
  return (
    <ul className="max-h-80 min-w-64 overflow-y-auto md:w-80" role="listbox">
      {options.map((o) => (
        <li key={o.value}>
          <button
            type="button"
            role="option"
            aria-selected={value === o.value}
            onClick={() => onPick(o.value)}
            className={cn('w-full rounded-lg px-3 py-2.5 text-left transition-colors hover:bg-mist', value === o.value && 'bg-mist')}
          >
            <span className={cn('block text-[15px]', value === o.value ? 'font-semibold text-teal' : 'text-navy')}>{o.label}</span>
            {o.hint && <span className="mt-0.5 block text-[13px] text-muted">{o.hint}</span>}
          </button>
        </li>
      ))}
    </ul>
  );
}

function CalendarFooter({ text, onClear }: { text: string; onClear: () => void }) {
  return (
    <div className="mt-4 flex items-center justify-between border-t border-line pt-3 text-[14px]">
      <span className="text-muted">{text}</span>
      <button type="button" onClick={onClear} className="font-semibold text-teal hover:underline">
        Xoá ngày
      </button>
    </div>
  );
}

/** Mặc định ngày gợi ý cho các trường hợp chưa chọn (dùng ở trang chi tiết). */
export function defaultStayDates() {
  const d = addDays(todayISO(), 14);
  return { checkIn: d, checkOut: addDays(d, 1) };
}

