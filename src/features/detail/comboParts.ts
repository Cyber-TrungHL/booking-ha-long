import type { CatalogIndex } from '@/hooks/useCatalog';
import type { Combo, ComboComponent, CruiseRoute, ImageRef } from '@/types/models';

/** Một dịch vụ trong combo kèm trang chi tiết và ảnh thật của chính dịch vụ đó. */
export interface ComboPart {
  comp: ComboComponent;
  href: string | null;
  images: ImageRef[];
  route?: CruiseRoute;
}

export function comboPart(comp: ComboComponent, cat: CatalogIndex): ComboPart {
  const unit = cat.units.find((u) => u.id === comp.refId);
  const parentId = unit?.parentId ?? cat.packages.find((k) => k.id === comp.refId)?.parentId;
  const vehicle = cat.vehicles.find((v) => v.id === comp.refId);
  if (comp.kind === 'transfer' || vehicle) return { comp, href: '/xe-dua-don', images: vehicle?.images ?? [] };
  const own = unit?.images ?? [];
  const stay = cat.properties.find((x) => x.id === parentId);
  if (stay) return { comp, href: `${stay.vertical === 'villa' ? '/villa' : '/khach-san'}/${stay.slug}`, images: [...stay.images.slice(0, 1), ...own] };
  const cruise = cat.cruises.find((x) => x.id === parentId);
  if (cruise) return { comp, href: `/du-thuyen/${cruise.slug}`, images: [...cruise.images.slice(0, 1), ...own], route: cruise.route };
  const act = cat.activities.find((x) => x.id === parentId);
  return { comp, href: act ? `/tour/${act.slug}` : null, images: act?.images ?? own };
}

/** Từ khoá nhận ra dịch vụ trong lời lịch trình */
const HINT: Partial<Record<ComboComponent['kind'], RegExp>> = {
  transfer: /(^|\s)xe(\s|$)/,
  stay: /(nhận|trả) (phòng|villa|căn|nhà)/,
  cruise: /du thuyền|cập cảng|cabin/,
};
const clean = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();

function mentioned(comp: ComboComponent, text: string): boolean {
  if (HINT[comp.kind]?.test(text)) return true;
  const w = clean(comp.label).split(' ');
  return w.some((x, i) => i > 0 && text.includes(`${w[i - 1]} ${x}`));
}

const RANK: ComboComponent['kind'][] = ['stay', 'cruise', 'activity', 'transfer'];

export interface DayShot {
  image: ImageRef;
  /** Tên dịch vụ trong ảnh; không có với ảnh riêng của ngày */
  label?: string;
}

/** Chọn tối đa 2 ảnh cho mỗi ngày từ các dịch vụ ngày đó nhắc tới, không lặp lại ảnh đã dùng. */
export function dayShots(c: Pick<Combo, 'itinerary' | 'images'>, parts: ComboPart[]): DayShot[][] {
  const used = new Set<string>();
  const fresh = (list: ImageRef[]) => list.find((im) => !used.has(im.src));
  return c.itinerary.map((d) => {
    const text = clean([d.title, ...d.stops.flatMap((s) => [s.title, s.description ?? '', s.place ?? ''])].join(' '));
    const shots: DayShot[] = d.image ? [{ image: d.image }] : [];
    if (d.image) used.add(d.image.src);
    for (const p of parts.filter((x) => mentioned(x.comp, text)).sort((a, b) => RANK.indexOf(a.comp.kind) - RANK.indexOf(b.comp.kind))) {
      const image = shots.length < 2 ? fresh(p.images) : undefined;
      if (!image) continue;
      used.add(image.src);
      shots.push({ image, label: p.comp.label });
    }
    if (!shots.length) {
      const image = fresh(c.images);
      if (image) {
        used.add(image.src);
        shots.push({ image });
      }
    }
    return shots;
  });
}
