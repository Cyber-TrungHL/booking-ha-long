import { CANCELLATION_LABEL } from '@/constants/labels';
import { cancellationSummary } from '@/services/pricing';
import type { CancellationPolicy, ItineraryDay, SystemSetting } from '@/types/models';

/** Dữ liệu cũ nối các ý bằng dấu chấm giữa; trên trang đọc bằng dấu phẩy. */
export const comma = (s: string) => s.replaceAll(' · ', ', ');

/** "Ngày 1 · Cảng – hang Sửng Sốt" -> ["Ngày 1", "Cảng – hang Sửng Sốt"] */
export function splitDayTitle(title: string): [string | null, string] {
  const i = title.indexOf(' · ');
  return i < 0 ? [null, title] : [title.slice(0, i), comma(title.slice(i + 3))];
}

/** Lịch trình có ghé mọi điểm dừng này không (bỏ qua chữ "Hang", "Đảo", "Vịnh" đứng đầu). */
export function visits(days: ItineraryDay[], stops: string[]): boolean {
  const text = days.flatMap((d) => [d.title, ...d.stops.flatMap((s) => [s.title, s.place ?? ''])]).join(' ').toLowerCase();
  return stops.every((s) => text.includes(s.toLowerCase().replace(/^(hang|đảo|vịnh) /, '')));
}

/** Điều kiện huỷ thành một câu, mốc tính là ngày khởi hành hoặc ngày sử dụng. */
export function cancelTerms(policy: CancellationPolicy, settings: Pick<SystemSetting, 'cancellation'>, from: string): string {
  const label = CANCELLATION_LABEL[policy];
  return policy === 'non_refundable' ? `${label}.` : `${label}: ${cancellationSummary(policy, settings).toLowerCase()}, tính đến ${from}.`;
}
