import { Link } from 'react-router-dom';
import { db } from '@/database/db';
import { Badge } from '@/components/ui/primitives';
import { BAY_PLACES, type BayPin } from '@/features/scene/BayCanvas';
import { bayPoint } from '@/features/scene/bayGeo';
import { BOOKING_STATUS_LABEL, BOOKING_STATUS_TONE } from '@/constants/labels';
import type { Booking } from '@/types/models';
import { formatDate, weekdayShort } from '@/utils/date';
import { Thumb } from './ui';

export interface ArrivalPlace extends BayPin {
  ids: string[];
}

/** Gom các đơn sắp đến theo nơi đón khách trên bản đồ vịnh. Xe đưa đón và nơi nằm ngoài bản đồ thì không có ghim. */
export async function arrivalPlaces(list: Booking[]): Promise<ArrivalPlace[]> {
  const table = { stay: db.properties, cruise: db.cruises, activity: db.activities, combo: db.combos };
  const out: (ArrivalPlace & { names: Set<string> })[] = [];
  for (const b of list) {
    const service = b.kind === 'transfer' ? undefined : await table[b.kind].get(b.serviceId);
    const at = service && bayPoint(service.location);
    if (!at) continue;
    const near = out.find((p) => Math.hypot(p.at[0] - at[0], p.at[1] - at[1]) < 0.02);
    if (near) {
      near.ids.push(b.id);
      near.names.add(b.serviceSnapshot.name);
    } else out.push({ id: `p${out.length}`, name: '', at, ids: [b.id], names: new Set([b.serviceSnapshot.name]) });
  }
  return out.map(({ names, ...p }) => {
    const far = (x: (typeof BAY_PLACES)[number]) => Math.hypot(x.uv[0] - p.at[0], x.uv[1] - p.at[1]);
    const place = names.size === 1 ? [...names][0] : [...BAY_PLACES].sort((a, b) => far(a) - far(b))[0].name;
    return { ...p, name: p.ids.length > 1 ? `${place} · ${p.ids.length} đơn` : place };
  });
}

/** Tâm khung bao các ghim */
export function centerOf(places: BayPin[]): [number, number] | undefined {
  if (!places.length) return undefined;
  const xs = places.map((p) => p.at[0]);
  const ys = places.map((p) => p.at[1]);
  return [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
}

export function arrivalDay(date: string, today: string): string {
  return date === today ? 'Hôm nay' : `${weekdayShort(date)}, ${formatDate(date).slice(0, 5)}`;
}

/** Một lượt khách sắp đến. `lead`: dòng đậm là tên khách (đối tác) hay tên dịch vụ (quản trị). */
export function ArrivalRow({ b, to, today, lead, onHot }: { b: Booking; to: string; today: string; lead: 'guest' | 'service'; onHot?: (on: boolean) => void }) {
  const [main, sub] = lead === 'guest' ? [b.guest.fullName, b.serviceSnapshot.name] : [b.serviceSnapshot.name, b.guest.fullName];
  return (
    <Link to={to} className="office-arrival" onMouseEnter={() => onHot?.(true)} onMouseLeave={() => onHot?.(false)} onFocus={() => onHot?.(true)} onBlur={() => onHot?.(false)}>
      <Thumb src={b.serviceSnapshot.image} />
      <span className="min-w-0">
        <span className="flex items-center justify-between gap-3 text-[14px]">
          <span className="font-semibold text-teal">{arrivalDay(b.startDate, today)}</span>
          {b.status !== 'Confirmed' && <Badge tone={BOOKING_STATUS_TONE[b.status]}>{BOOKING_STATUS_LABEL[b.status]}</Badge>}
        </span>
        <span className="block truncate text-[15.5px] font-bold text-navy">{main}</span>
        <span className="block truncate text-[14px] text-muted">
          {sub} · {b.code}
        </span>
      </span>
    </Link>
  );
}
