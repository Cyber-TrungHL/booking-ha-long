import { DEFAULT_CMS, type HomeSection, type HomeSectionKey } from './defaults';

/**
 * Nâng nội dung trang chủ đã lưu trong trình duyệt lên bản có bản đồ 3D (12/2026).
 * Chỉ thay những gì quản trị chưa sửa: câu chữ còn đúng bản mặc định cũ và thứ tự khối còn nguyên.
 */
const OLD_ORDER: HomeSectionKey[] = ['trust', 'discover', 'offers', 'cruises', 'hotels', 'signature', 'villas', 'activities', 'areas', 'reviews', 'journal', 'consult'];

const OLD_TEXT: Partial<Record<HomeSectionKey, Partial<Pick<HomeSection, 'eyebrow' | 'title' | 'subtitle'>>>> = {
  cruises: { eyebrow: 'Du thuyền' },
  hotels: { eyebrow: 'Khách sạn & Resort', subtitle: 'Khách sạn ven biển Bãi Cháy, resort trên đảo Tuần Châu và lựa chọn cho gia đình.' },
  villas: { eyebrow: 'Villa & Homestay' },
  activities: { eyebrow: 'Tour & Vé' },
  areas: { eyebrow: 'Khu vực', title: 'Chọn nơi bạn muốn đến', subtitle: 'Mỗi khu vực một nhịp sống, chọn nơi phù hợp với chuyến đi.' },
  journal: { eyebrow: 'Cẩm nang' },
};

/** Thay từng trường còn đúng giá trị cũ bằng giá trị mặc định mới. */
function refresh<T extends object>(stored: T, old: Partial<T>, next: T): T {
  const out = { ...stored };
  for (const k of Object.keys(old) as (keyof T)[]) if (stored[k] === old[k]) out[k] = next[k];
  return out;
}

export function upgradeHomeSections(stored: HomeSection[]): HomeSection[] {
  if (stored.some((s) => s.key === 'baymap')) return stored;
  const defaults = DEFAULT_CMS.homeSections;
  const byKey = new Map(stored.map((s) => [s.key, refresh<HomeSection>(s, OLD_TEXT[s.key] ?? {}, defaults.find((d) => d.key === s.key) ?? s)]));
  const baymap = defaults.find((d) => d.key === 'baymap')!;
  const untouched = stored.map((s) => s.key).join() === OLD_ORDER.join();
  if (!untouched) return [baymap, ...byKey.values()];
  return defaults.map((d) => byKey.get(d.key) ?? d);
}

export function upgradeCmsRow<R extends { id: string; value: unknown }>(row: R): R {
  if (row.id === 'homeSections' && Array.isArray(row.value)) return { ...row, value: upgradeHomeSections(row.value as HomeSection[]) };
  if (row.id === 'hero') return { ...row, value: refresh(row.value as typeof DEFAULT_CMS.hero, { eyebrow: 'Booking Hạ Long' }, DEFAULT_CMS.hero) };
  if (row.id === 'signature') return { ...row, value: refresh(row.value as typeof DEFAULT_CMS.signature, { eyebrow: 'Signature Collection', ctaLabel: 'Khám phá bộ sưu tập' }, DEFAULT_CMS.signature) };
  return row;
}
