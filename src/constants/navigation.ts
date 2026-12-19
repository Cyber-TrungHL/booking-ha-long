import type { CatalogIndex } from '@/hooks/useCatalog';
import { ACTIVITY_CATEGORY_LABEL, COMBO_AUDIENCE_LABEL, CRUISE_ROUTE_LABEL } from './labels';
import type { ActivityCategory, ComboAudience, CruiseRoute } from '@/types/models';

export interface NavLink {
  label: string;
  to: string;
  count: number;
}

export interface MegaColumn {
  title: string;
  links: NavLink[];
}

export interface NavItem {
  key: string;
  label: string;
  to: string;
  columns: MegaColumn[];
  feature?: { title: string; text: string; image: string; to: string; cta: string };
}

const col = (title: string, links: NavLink[]): MegaColumn => ({ title, links: links.filter((l) => l.count > 0) });

/** Menu chính, chỉ giữ những liên kết có sản phẩm thực tế. */
export function buildNavigation(c: CatalogIndex, postCategories: { key: string; label: string; count: number }[]): NavItem[] {
  const day = c.cruises.filter((x) => x.type === 'day');
  const night = c.cruises.filter((x) => x.type === 'overnight');
  const hoursOf = (h: number) => day.filter((x) => x.itineraries.some((i) => i.durationHours === h)).length;
  const routes = Object.keys(CRUISE_ROUTE_LABEL) as CruiseRoute[];
  const hotelAreas = c.areas.map((a) => ({ label: a.name, to: `/khach-san?khu-vuc=${a.slug}`, count: c.hotels.filter((h) => h.areaId === a.id).length }));
  const villaAreas = c.areas.map((a) => ({ label: a.name, to: `/villa?khu-vuc=${a.slug}`, count: c.villas.filter((h) => h.areaId === a.id).length }));
  const cats = Object.keys(ACTIVITY_CATEGORY_LABEL) as ActivityCategory[];
  const auds = Object.keys(COMBO_AUDIENCE_LABEL) as ComboAudience[];

  const items: NavItem[] = [
    {
      key: 'hotel',
      label: 'Khách sạn',
      to: '/khach-san',
      columns: [
        col('Loại hình', [
          { label: 'Khách sạn', to: '/khach-san?loai=hotel', count: c.hotels.filter((h) => h.type === 'hotel').length },
          { label: 'Resort', to: '/khach-san?loai=resort', count: c.hotels.filter((h) => h.type === 'resort').length },
          { label: 'Căn hộ', to: '/khach-san?loai=apartment', count: c.hotels.filter((h) => h.type === 'apartment').length },
        ]),
        col('Khu vực', hotelAreas),
        col('Theo nhu cầu', [
          { label: 'View biển', to: '/khach-san?nhu-cau=view-bien', count: c.hotels.filter((h) => h.seaView).length },
          { label: 'Phù hợp gia đình', to: '/khach-san?nhu-cau=gia-dinh', count: c.hotels.filter((h) => h.familyFriendly).length },
          { label: 'Khách sạn 5 sao', to: '/khach-san?sao=5', count: c.hotels.filter((h) => h.stars === 5).length },
          { label: 'Gần khu vui chơi', to: '/khach-san?nhu-cau=gan-khu-vui-choi', count: c.hotels.filter((h) => h.nearAttractions).length },
        ]),
      ],
      feature: { title: 'Nghỉ dưỡng ven vịnh', text: 'Phòng nhìn ra cầu Bãi Cháy và những đảo đá phía xa.', image: 'bai-chay-bridge', to: '/khach-san?nhu-cau=view-bien', cta: 'Xem khách sạn view biển' },
    },
    {
      key: 'cruise',
      label: 'Du thuyền',
      to: '/du-thuyen',
      columns: [
        col('Theo loại hình', [
          { label: 'Du thuyền trong ngày', to: '/du-thuyen?loai=day', count: day.length },
          { label: 'Du thuyền ngủ đêm', to: '/du-thuyen?loai=overnight', count: night.length },
          { label: 'Du thuyền riêng', to: '/du-thuyen?loai=private', count: c.cruises.filter((x) => x.privateCharter).length },
        ]),
        col('Theo hành trình', routes.map((r) => ({ label: CRUISE_ROUTE_LABEL[r], to: `/du-thuyen?tuyen=${r}`, count: c.cruises.filter((x) => x.route === r).length }))),
        col('Theo thời gian', [
          { label: '4 tiếng', to: '/du-thuyen?thoi-gian=4h', count: hoursOf(4) },
          { label: '6 tiếng', to: '/du-thuyen?thoi-gian=6h', count: hoursOf(6) },
          { label: '8 tiếng', to: '/du-thuyen?thoi-gian=8h', count: hoursOf(8) },
          { label: '2 ngày 1 đêm', to: '/du-thuyen?thoi-gian=2d1n', count: night.filter((x) => x.itineraries.some((i) => i.code === '2d1n')).length },
          { label: '3 ngày 2 đêm', to: '/du-thuyen?thoi-gian=3d2n', count: night.filter((x) => x.itineraries.some((i) => i.code === '3d2n')).length },
        ]),
      ],
      feature: { title: 'Signature Collection', text: 'Những đêm ngủ giữa vịnh trên du thuyền 5 sao.', image: 'cruise-sunset', to: '/du-thuyen?loai=overnight&sao=5', cta: 'Khám phá bộ sưu tập' },
    },
    {
      key: 'villa',
      label: 'Villa',
      to: '/villa',
      columns: [
        col('Khu vực', villaAreas),
        col('Tiện ích', [
          { label: 'Có bể bơi riêng', to: '/villa?tien-ich=private_pool', count: c.villas.filter((v) => v.amenityCodes.includes('private_pool')).length },
          { label: 'Có khu BBQ', to: '/villa?tien-ich=bbq', count: c.villas.filter((v) => v.amenityCodes.includes('bbq')).length },
          { label: 'Có karaoke', to: '/villa?tien-ich=karaoke', count: c.villas.filter((v) => v.amenityCodes.includes('karaoke')).length },
          { label: 'Nhóm từ 12 khách', to: '/villa?khach=12', count: c.villas.filter((v) => (v.maxGuests ?? 0) >= 12).length },
        ]),
      ],
      feature: { title: 'Nguyên căn cho cả nhà', text: 'Bể bơi riêng, bếp đủ đồ và khoảng sân cho buổi tối BBQ.', image: 'villa-pool', to: '/villa', cta: 'Xem tất cả villa' },
    },
    {
      key: 'tour',
      label: 'Tour & Vé',
      to: '/tour',
      columns: [
        col('Danh mục', cats.map((k) => ({ label: ACTIVITY_CATEGORY_LABEL[k], to: `/tour?loai=${k}`, count: c.activities.filter((a) => a.category === k).length }))),
        col('Hình thức', [
          { label: 'Vé tham quan, vui chơi', to: '/tour?kieu=ticket', count: c.activities.filter((a) => a.type === 'ticket').length },
          { label: 'Tour có hướng dẫn', to: '/tour?kieu=tour', count: c.activities.filter((a) => a.type === 'tour').length },
          { label: 'Xe đưa đón', to: '/xe-dua-don', count: 1 },
        ]),
      ],
      feature: { title: 'Chèo kayak giữa vịnh', text: 'Len lỏi qua những vách đá vôi khi nắng còn dịu.', image: 'kayak-bay', to: '/tour?loai=kayak', cta: 'Xem trải nghiệm' },
    },
    {
      key: 'combo',
      label: 'Combo',
      to: '/combo',
      columns: [
        col('Dành cho', auds.map((k) => ({ label: COMBO_AUDIENCE_LABEL[k], to: `/combo?doi-tuong=${k}`, count: c.combos.filter((x) => x.audiences.includes(k)).length }))),
        col('Thời gian', [2, 3, 4].map((d) => ({ label: `${d} ngày ${d - 1} đêm`, to: `/combo?so-ngay=${d}`, count: c.combos.filter((x) => x.days === d).length }))),
      ],
    },
    {
      key: 'guide',
      label: 'Cẩm nang',
      to: '/cam-nang',
      columns: [col('Chủ đề', postCategories.map((p) => ({ label: p.label, to: `/cam-nang?chu-de=${p.key}`, count: p.count })))],
    },
  ];
  return items.map((i) => ({ ...i, columns: i.columns.filter((c2) => c2.links.length > 0) }));
}
