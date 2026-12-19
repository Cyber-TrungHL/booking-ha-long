import type { Area } from '@/types/models';
import { img, PLACES, stamp } from './helpers';

export const AREA_IDS = {
  baiChay: 'ar_baichay',
  honGai: 'ar_hongai',
  tuanChau: 'ar_tuanchau',
  hungThang: 'ar_hungthang',
  vinhHaLong: 'ar_vinhhalong',
  lanHa: 'ar_lanha',
  baiTuLong: 'ar_baitulong',
} as const;

export function seedAreas(): Area[] {
  const a = (x: Omit<Area, 'createdAt' | 'updatedAt' | 'status'>): Area => ({ ...stamp, status: 'published', ...x });
  return [
    a({
      id: AREA_IDS.baiChay,
      slug: 'bai-chay',
      name: 'Bãi Cháy',
      kind: 'ward',
      shortDescription: 'Trung tâm du lịch sôi động, bãi tắm, cáp treo và khu vui chơi trên đồi.',
      description:
        'Bãi Cháy nằm ở bờ tây cửa Lục, nối với Hòn Gai bằng cầu Bãi Cháy. Đây là nơi tập trung nhiều khách sạn, nhà hàng, bãi tắm nhân tạo và khu vui chơi trên đồi Ba Đèo – thuận tiện cho gia đình và khách lần đầu đến Hạ Long.',
      highlights: ['Bãi tắm và đường dạo ven biển', 'Cáp treo ngắm vịnh', 'Nhiều lựa chọn ăn uống, mua sắm', 'Gần cảng tàu khách quốc tế'],
      cover: img('bai-chay-panorama', 'view'),
      location: PLACES.baiChay,
      sortOrder: 1,
    }),
    a({
      id: AREA_IDS.honGai,
      slug: 'hon-gai',
      name: 'Hòn Gai',
      kind: 'ward',
      shortDescription: 'Khu phố cũ, chợ hải sản và nhịp sống địa phương bên kia cầu.',
      description:
        'Hòn Gai là khu đô thị lâu đời của Hạ Long, nơi có chợ Hạ Long, núi Bài Thơ và nhiều quán ăn địa phương. Phù hợp với du khách muốn trải nghiệm ẩm thực và đời sống thường nhật của người Quảng Ninh.',
      highlights: ['Ẩm thực địa phương, hải sản', 'Núi Bài Thơ', 'Chợ Hạ Long', 'Ít đông đúc hơn Bãi Cháy'],
      cover: img('hon-gai-aerial', 'view'),
      location: PLACES.honGai,
      sortOrder: 2,
    }),
    a({
      id: AREA_IDS.tuanChau,
      slug: 'tuan-chau',
      name: 'Tuần Châu',
      kind: 'island',
      shortDescription: 'Đảo nối đất liền bằng đường bao biển, cảng xuất phát của nhiều du thuyền.',
      description:
        'Tuần Châu là hòn đảo được nối với đất liền, có cảng tàu du lịch – điểm xuất phát của nhiều du thuyền ngủ đêm. Khu vực yên tĩnh, nhiều resort và villa, thuận tiện cho khách kết hợp nghỉ dưỡng và đi vịnh.',
      highlights: ['Cảng du thuyền Tuần Châu', 'Bãi biển và hàng cọ', 'Resort, villa yên tĩnh'],
      cover: img('tuan-chau', 'view'),
      location: PLACES.tuanChau,
      sortOrder: 3,
    }),
    a({
      id: AREA_IDS.hungThang,
      slug: 'hung-thang',
      name: 'Hùng Thắng',
      kind: 'ward',
      shortDescription: 'Khu đô thị mới ven biển, nhiều villa và căn hộ cho nhóm đông người.',
      description:
        'Hùng Thắng nằm giữa Bãi Cháy và Tuần Châu, có nhiều khu đô thị mới với villa nguyên căn, căn hộ dịch vụ và đường ven biển rộng. Phù hợp với gia đình nhiều thế hệ và nhóm bạn.',
      highlights: ['Villa có bể bơi riêng', 'Đường ven biển thoáng', 'Di chuyển 10 phút tới Bãi Cháy'],
      cover: img('bai-chay-ward', 'view'),
      location: PLACES.hungThang,
      sortOrder: 4,
    }),
    a({
      id: AREA_IDS.vinhHaLong,
      slug: 'vinh-ha-long',
      name: 'Vịnh Hạ Long',
      kind: 'bay',
      shortDescription: 'Di sản thiên nhiên thế giới với gần 2.000 đảo đá vôi.',
      description:
        'Vịnh Hạ Long được UNESCO công nhận là Di sản thiên nhiên thế giới năm 1994. Tuyến tham quan phổ biến đi qua hang Sửng Sốt, đảo Ti Tốp, hòn Trống Mái, khu vực hang Luồn – nơi có thể chèo kayak hoặc đi thuyền nan.',
      highlights: ['Hang Sửng Sốt', 'Đảo Ti Tốp', 'Hang Luồn', 'Làng chài trên vịnh'],
      cover: img('ti-top-aerial', 'view'),
      location: PLACES.bayCenter,
      sortOrder: 5,
    }),
    a({
      id: AREA_IDS.lanHa,
      slug: 'vinh-lan-ha',
      name: 'Vịnh Lan Hạ',
      kind: 'bay',
      shortDescription: 'Vịnh yên tĩnh phía nam, nước xanh ngọc, nhiều bãi cát nhỏ.',
      description:
        'Vịnh Lan Hạ thuộc quần đảo Cát Bà (Hải Phòng), tiếp giáp vịnh Hạ Long. Vịnh có ít tàu hơn, nhiều bãi cát nhỏ và lagoon kín gió – phù hợp với chèo kayak, bơi lội và du thuyền ngủ đêm muốn tránh đông đúc.',
      highlights: ['Ít tàu, yên tĩnh', 'Chèo kayak, bơi lội', 'Làng chài Cát Bà'],
      cover: img('lan-ha-3', 'view'),
      location: PLACES.lanHa,
      sortOrder: 6,
    }),
    a({
      id: AREA_IDS.baiTuLong,
      slug: 'vinh-bai-tu-long',
      name: 'Vịnh Bái Tử Long',
      kind: 'bay',
      shortDescription: 'Vùng vịnh hoang sơ phía đông bắc, làng chài và hang động ít người.',
      description:
        'Vịnh Bái Tử Long nằm ở phía đông bắc vịnh Hạ Long, cảnh quan tương tự nhưng hoang sơ và vắng hơn. Du thuyền thường ghé làng chài, hang động nhỏ và bãi tắm riêng.',
      highlights: ['Cảnh quan hoang sơ', 'Làng chài trên vịnh', 'Ít tàu du lịch'],
      cover: img('bai-tu-long', 'view'),
      location: PLACES.baiTuLong,
      sortOrder: 7,
    }),
  ];
}
