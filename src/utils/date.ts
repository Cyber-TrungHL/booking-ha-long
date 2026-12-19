import type { ISODate } from '@/types/models';

export const TIME_ZONE = 'Asia/Ho_Chi_Minh';

const pad = (n: number) => String(n).padStart(2, '0');

/** Ngày hiện tại theo múi giờ Asia/Ho_Chi_Minh dạng yyyy-MM-dd. */
export function todayISO(now: Date = new Date()): ISODate {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '00';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

/** Parse yyyy-MM-dd thành Date UTC (tránh lệch múi giờ khi cộng ngày). */
export function parseISODate(d: ISODate): Date {
  const [y, m, day] = d.split('-').map(Number);
  return new Date(Date.UTC(y, (m ?? 1) - 1, day ?? 1));
}

export function toISODate(d: Date): ISODate {
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

export function addDays(d: ISODate, days: number): ISODate {
  const dt = parseISODate(d);
  dt.setUTCDate(dt.getUTCDate() + days);
  return toISODate(dt);
}

export function addMonths(d: ISODate, months: number): ISODate {
  const dt = parseISODate(d);
  dt.setUTCMonth(dt.getUTCMonth() + months);
  return toISODate(dt);
}

export function diffDays(from: ISODate, to: ISODate): number {
  return Math.round((parseISODate(to).getTime() - parseISODate(from).getTime()) / 86_400_000);
}

/** Danh sách các đêm lưu trú [checkIn, checkOut). */
export function eachNight(checkIn: ISODate, checkOut: ISODate): ISODate[] {
  const n = diffDays(checkIn, checkOut);
  return Array.from({ length: Math.max(0, n) }, (_, i) => addDays(checkIn, i));
}

export function eachDay(from: ISODate, to: ISODate): ISODate[] {
  const n = diffDays(from, to);
  return Array.from({ length: Math.max(0, n + 1) }, (_, i) => addDays(from, i));
}

/** 0 = CN ... 6 = T7 */
export function dayOfWeek(d: ISODate): number {
  return parseISODate(d).getUTCDay();
}

/** Đêm cuối tuần: tối thứ 6 và thứ 7. */
export function isWeekendNight(d: ISODate): boolean {
  const w = dayOfWeek(d);
  return w === 5 || w === 6;
}

/** dd/MM/yyyy */
export function formatDate(d: ISODate | string | null | undefined): string {
  if (!d) return '—';
  const iso = d.length > 10 ? isoDateTimeToLocalDate(d) : d;
  const [y, m, day] = iso.split('-');
  return `${day}/${m}/${y}`;
}

export function isoDateTimeToLocalDate(dt: string): ISODate {
  return todayISO(new Date(dt));
}

/** dd/MM/yyyy HH:mm theo giờ Việt Nam */
export function formatDateTime(dt: string | null | undefined): string {
  if (!dt) return '—';
  const d = new Date(dt);
  const s = new Intl.DateTimeFormat('vi-VN', {
    timeZone: TIME_ZONE,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(d);
  return s.replace(',', '');
}

const WEEKDAYS = ['CN', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7'];
export function weekdayShort(d: ISODate): string {
  return WEEKDAYS[dayOfWeek(d)];
}

export function monthKey(d: ISODate | string): string {
  return d.slice(0, 7);
}

export function formatMonthKey(k: string): string {
  const [y, m] = k.split('-');
  return `T${Number(m)}/${y.slice(2)}`;
}

/** MM-dd nằm trong khoảng [start, end] (hỗ trợ khoảng vắt qua năm). */
export function inMonthDayRange(d: ISODate, start: string, end: string): boolean {
  const md = d.slice(5);
  return start <= end ? md >= start && md <= end : md >= start || md <= end;
}

export function nowISO(): string {
  return new Date().toISOString();
}

/** Giờ hiện tại HH:mm theo giờ Việt Nam. */
export function nowHHmm(now: Date = new Date()): string {
  return new Intl.DateTimeFormat('en-GB', { timeZone: TIME_ZONE, hour: '2-digit', minute: '2-digit', hour12: false }).format(now);
}
