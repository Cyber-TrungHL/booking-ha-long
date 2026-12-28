import type { Vertical } from '@/types/models';
import type { SearchCriteria } from '@/stores/searchStore';
import { VERTICAL_PATH } from '@/constants/labels';

/** Tên tham số URL tiếng Việt, dùng thống nhất giữa ô tìm kiếm và trang danh sách. */
export const Q = {
  where: 'khu-vuc',
  checkIn: 'nhan-phong',
  checkOut: 'tra-phong',
  date: 'ngay',
  adults: 'nguoi-lon',
  children: 'tre-em',
  rooms: 'phong',
  from: 'tu',
  to: 'den',
  time: 'gio',
  type: 'loai',
  duration: 'thoi-gian',
  audience: 'doi-tuong',
  route: 'tuyen',
} as const;

export function parseChildAges(v: string | null): number[] {
  if (!v) return [];
  return v
    .split(',')
    .map((x) => Number(x))
    .filter((n) => Number.isInteger(n) && n >= 0 && n <= 11)
    .slice(0, 10);
}

export function parseIntParam(v: string | null, def: number, min = 0, max = 99): number {
  const n = Number(v);
  return Number.isFinite(n) && v !== null && v !== '' ? Math.min(max, Math.max(min, Math.round(n))) : def;
}

export const isISODate = (v: string | null | undefined): v is string => !!v && /^\d{4}-\d{2}-\d{2}$/.test(v);

/** Tạo URL trang danh sách theo tab tìm kiếm + tiêu chí. */
export function searchUrl(tab: Vertical, c: SearchCriteria): string {
  const p = new URLSearchParams();
  const guests = () => {
    p.set(Q.adults, String(c.adults));
    if (c.childAges.length) p.set(Q.children, c.childAges.join(','));
  };
  if (tab === 'hotel' || tab === 'villa') {
    if (c.where) p.set(Q.where, c.where);
    if (c.checkIn) p.set(Q.checkIn, c.checkIn);
    if (c.checkOut) p.set(Q.checkOut, c.checkOut);
    guests();
    if (tab === 'hotel' && c.rooms > 1) p.set(Q.rooms, String(c.rooms));
  } else if (tab === 'transfer') {
    if (c.from) p.set(Q.from, c.from);
    if (c.to) p.set(Q.to, c.to);
    if (c.date) p.set(Q.date, c.date);
    if (c.time) p.set(Q.time, c.time);
    p.set(Q.adults, String(c.adults + c.childAges.length));
  } else {
    if (c.duration) p.set(tab === 'combo' ? Q.audience : Q.type, c.duration);
    if (tab === 'cruise' && c.route) p.set(Q.route, c.route);
    if (c.date) p.set(Q.date, c.date);
    guests();
  }
  const qs = p.toString();
  return `${VERTICAL_PATH[tab]}${qs ? `?${qs}` : ''}`;
}
