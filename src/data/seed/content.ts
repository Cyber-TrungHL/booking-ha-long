import type { Coupon, Post, Promotion } from '@/types/models';
import { addDays } from '@/utils/date';
import { PARTNER_IDS } from './accounts';
import { img, stamp } from './helpers';

export function seedCoupons(today: string): Coupon[] {
  const c = (x: Omit<Coupon, 'createdAt' | 'updatedAt' | 'usedCount' | 'active'> & { usedCount?: number }): Coupon => ({ ...stamp, usedCount: 0, active: true, ...x });
  return [
    c({ id: 'cp_welcome', code: 'CHAOHALONG', name: 'Ưu đãi đơn đầu tiên', description: 'Giảm 8% tối đa 400.000 ₫ cho đơn từ 1.500.000 ₫.', partnerId: null, discountType: 'percent', value: 8, maxDiscount: 400_000, minOrder: 1_500_000, startDate: addDays(today, -30), endDate: addDays(today, 180), usageLimit: 500, appliesTo: ['stay', 'cruise', 'activity', 'combo', 'transfer'], public: true }),
    c({ id: 'cp_cruise', code: 'DUTHUYEN500', name: 'Giảm 500.000 ₫ du thuyền ngủ đêm', description: 'Áp dụng cho đơn du thuyền từ 6.000.000 ₫.', partnerId: null, discountType: 'amount', value: 500_000, maxDiscount: null, minOrder: 6_000_000, startDate: addDays(today, -10), endDate: addDays(today, 90), usageLimit: 200, appliesTo: ['cruise'], public: true }),
    c({ id: 'cp_combo', code: 'COMBOGIADINH', name: 'Combo gia đình giảm 5%', description: 'Giảm 5% tối đa 1.000.000 ₫ cho combo.', partnerId: null, discountType: 'percent', value: 5, maxDiscount: 1_000_000, minOrder: 5_000_000, startDate: addDays(today, -5), endDate: addDays(today, 120), usageLimit: 100, appliesTo: ['combo'], public: true }),
    c({ id: 'cp_lamky', code: 'LAMKY10', name: 'Ưu đãi riêng của Lam Kỳ', description: 'Giảm 10% tối đa 800.000 ₫ cho dịch vụ của Lam Kỳ Hospitality.', partnerId: PARTNER_IDS.lamKy, discountType: 'percent', value: 10, maxDiscount: 800_000, minOrder: 2_000_000, startDate: addDays(today, -20), endDate: addDays(today, 60), usageLimit: 50, appliesTo: ['stay', 'cruise'], public: false }),
    c({ id: 'cp_expired', code: 'HE2026', name: 'Ưu đãi hè (đã hết hạn)', description: 'Mã mẫu đã hết hạn để kiểm thử.', partnerId: null, discountType: 'percent', value: 10, maxDiscount: 500_000, minOrder: 1_000_000, startDate: addDays(today, -200), endDate: addDays(today, -100), usageLimit: 100, appliesTo: ['stay'], public: false, usedCount: 100 }),
  ];
}

export function seedPromotions(today: string): Promotion[] {
  const p = (x: Omit<Promotion, 'createdAt' | 'updatedAt' | 'active'>): Promotion => ({ ...stamp, active: true, ...x });
  return [
    p({
      id: 'pm_cruise',
      slug: 'uu-dai-du-thuyen-ngu-dem',
      title: 'Ngủ một đêm giữa vịnh, giảm 500.000 ₫',
      subtitle: 'Áp dụng cho du thuyền ngủ đêm từ 6.000.000 ₫',
      description: 'Nhập mã DUTHUYEN500 ở bước thanh toán. Mỗi đơn áp dụng một mã, số lượng có hạn.',
      terms: ['Áp dụng cho đơn du thuyền ngủ đêm từ 6.000.000 ₫', 'Không cộng dồn với mã khác', 'Không quy đổi thành tiền mặt'],
      image: img('cruise-sunset'),
      theme: 'image',
      couponCode: 'DUTHUYEN500',
      verticals: ['cruise'],
      ctaLabel: 'Chọn du thuyền',
      ctaLink: '/du-thuyen?loai=overnight',
      startDate: addDays(today, -10),
      endDate: addDays(today, 90),
      showOnHome: true,
      sortOrder: 1,
    }),
    p({
      id: 'pm_family',
      slug: 'combo-gia-dinh',
      title: 'Combo gia đình: giảm thêm 5%',
      subtitle: 'Resort, du thuyền và xe đưa đón trong một đơn',
      description: 'Nhập mã COMBOGIADINH khi đặt combo. Giảm tối đa 1.000.000 ₫.',
      terms: ['Áp dụng cho combo từ 5.000.000 ₫', 'Giảm tối đa 1.000.000 ₫'],
      image: img('bai-chay-beach'),
      theme: 'ivory',
      couponCode: 'COMBOGIADINH',
      verticals: ['combo'],
      ctaLabel: 'Xem combo',
      ctaLink: '/combo?doi-tuong=family',
      startDate: addDays(today, -5),
      endDate: addDays(today, 120),
      showOnHome: true,
      sortOrder: 2,
    }),
    p({
      id: 'pm_welcome',
      slug: 'uu-dai-don-dau-tien',
      title: 'Lần đầu đặt? Giảm 8%',
      subtitle: 'Cho mọi dịch vụ từ 1.500.000 ₫',
      description: 'Nhập mã CHAOHALONG ở bước thanh toán, giảm tối đa 400.000 ₫.',
      terms: ['Đơn từ 1.500.000 ₫', 'Giảm tối đa 400.000 ₫'],
      image: img('kayak-bay'),
      theme: 'navy',
      couponCode: 'CHAOHALONG',
      verticals: ['hotel', 'villa', 'cruise', 'tour', 'combo', 'transfer'],
      ctaLabel: 'Bắt đầu tìm kiếm',
      ctaLink: '/tim-kiem',
      startDate: addDays(today, -30),
      endDate: addDays(today, 180),
      showOnHome: true,
      sortOrder: 3,
    }),
  ];
}

const AUTHOR = 'Ban biên tập Booking Hạ Long';

export function seedPosts(today: string): Post[] {
  const p = (x: Omit<Post, 'createdAt' | 'updatedAt' | 'status' | 'author' | 'publishedAt'> & { daysAgo: number }): Post => {
    const { daysAgo, ...rest } = x;
    const at = `${addDays(today, -daysAgo)}T02:00:00.000Z`;
    return { ...stamp, status: 'published', author: AUTHOR, ...rest, publishedAt: at, createdAt: at, updatedAt: at };
  };
  return [
    p({
      id: 'po_chon_tuyen',
      slug: 'ha-long-lan-ha-hay-bai-tu-long',
      title: 'Hạ Long, Lan Hạ hay Bái Tử Long: nên chọn tuyến vịnh nào?',
      category: 'du-thuyen',
      excerpt: 'Ba vùng vịnh nằm liền nhau nhưng trải nghiệm khá khác: nơi sôi động với những điểm kinh điển, nơi yên tĩnh để bơi và chèo kayak.',
      readMinutes: 6,
      tags: ['du thuyền', 'lan hạ', 'bái tử long'],
      cover: img('lan-ha-3'),
      related: [
        { kind: 'cruise', id: 'cr_lamky_signature' },
        { kind: 'cruise', id: 'cr_ngoctrai_lanha' },
        { kind: 'cruise', id: 'cr_haiyen_btl' },
      ],
      featured: true,
      daysAgo: 6,
      content: `Khi tìm du thuyền, bạn sẽ thấy ba cái tên xuất hiện liên tục: vịnh Hạ Long, vịnh Lan Hạ và vịnh Bái Tử Long. Ba vùng vịnh nằm liền kề, cùng cảnh quan đảo đá vôi, nhưng mỗi nơi phù hợp với một kiểu chuyến đi khác nhau.

## Vịnh Hạ Long: những điểm kinh điển

Vịnh Hạ Long được UNESCO ghi danh là Di sản thiên nhiên thế giới năm 1994. Tuyến tham quan phổ biến nhất đi qua hang Sửng Sốt, đảo Ti Tốp và khu vực hang Luồn – nơi bạn có thể chèo kayak hoặc ngồi đò nan qua vòm hang.

![Toàn cảnh vịnh nhìn từ đỉnh Ti Tốp](ti-top-aerial "Vịnh Hạ Long nhìn từ đỉnh đảo Ti Tốp")

- Phù hợp với khách lần đầu tới Hạ Long
- Nhiều lựa chọn du thuyền, cả ngủ đêm và trong ngày
- Mùa cao điểm khá đông tàu tại các điểm dừng

## Vịnh Lan Hạ: yên tĩnh và nhiều bãi cát nhỏ

Lan Hạ thuộc quần đảo Cát Bà (Hải Phòng), nằm phía nam vịnh Hạ Long. Vùng vịnh này có ít tàu hơn, nhiều lagoon kín gió và bãi cát nhỏ – rất hợp để bơi và chèo kayak.

![Thuyền buồm trên vịnh Lan Hạ](lan-ha-boats "Vịnh Lan Hạ có ít tàu hơn vào giữa ngày")

- Phù hợp cặp đôi, nhóm bạn thích vận động
- Thời gian di chuyển từ cảng Tuần Châu dài hơn

## Vịnh Bái Tử Long: hoang sơ, nhiều làng chài

Bái Tử Long nằm ở phía đông bắc, cảnh quan tương tự Hạ Long nhưng vắng hơn. Điểm nhấn của tuyến này thường là chuyến đò nan thăm làng chài Vung Viêng vào sáng sớm.

> Nếu bạn đã từng đi Hạ Long, Bái Tử Long hoặc Lan Hạ là cách tốt để thấy một vùng vịnh quen thuộc theo góc nhìn khác.

## Chọn nhanh theo nhu cầu

- **Lần đầu, đi cùng ông bà hoặc trẻ nhỏ:** vịnh Hạ Long, du thuyền 2 ngày 1 đêm
- **Muốn bơi, kayak, ít người:** vịnh Lan Hạ
- **Thích văn hoá làng chài, chụp ảnh bình minh:** vịnh Bái Tử Long`,
    }),
    p({
      id: 'po_thoi_diem',
      slug: 'thoi-diem-dep-nhat-di-vinh-ha-long',
      title: 'Thời điểm nào đẹp nhất để đi vịnh Hạ Long?',
      category: 'kinh-nghiem',
      excerpt: 'Mỗi mùa ở Hạ Long có một vẻ riêng. Dưới đây là những gì bạn nên biết về thời tiết, biển và lượng khách theo từng thời điểm trong năm.',
      readMinutes: 5,
      tags: ['thời tiết', 'mùa du lịch'],
      cover: img('cruise-mist'),
      related: [{ kind: 'cruise', id: 'cr_lamky_signature' }],
      featured: true,
      daysAgo: 14,
      content: `Hạ Long đón khách quanh năm, nhưng trải nghiệm trên vịnh thay đổi khá rõ theo mùa.

## Tháng 3 đến tháng 5: dễ chịu, trời bắt đầu trong

Nhiệt độ ấm dần, biển êm, lượng khách chưa đông như mùa hè. Đây là thời điểm dễ chịu cho cả du thuyền ngủ đêm lẫn các hoạt động trên đảo.

## Tháng 6 đến tháng 8: mùa hè, mùa tắm biển

Trời nắng, nóng, phù hợp tắm biển và chèo kayak. Đây cũng là mùa cao điểm của gia đình nên giá phòng và du thuyền thường cao hơn. Mùa hè trùng với mùa mưa bão ở miền Bắc – nên theo dõi dự báo và chọn dịch vụ có chính sách đổi ngày khi có lệnh cấm tàu.

![Hoàng hôn trên vịnh](bay-sunset "Những buổi chiều mùa hè thường có hoàng hôn rất đẹp")

## Tháng 9 đến tháng 11: trời cao, biển đẹp

Sau những đợt mưa bão cuối hè, mùa thu thường mang lại bầu trời trong và biển êm – nhiều người coi đây là thời điểm đẹp nhất để ngủ đêm trên vịnh.

## Tháng 12 đến tháng 2: se lạnh và sương mờ

Trời lạnh, có những ngày sương phủ các đảo đá tạo khung cảnh huyền ảo. Không phù hợp tắm biển, nhưng giá thường dễ chịu hơn và vịnh vắng hơn.

## Mẹo nhỏ

- Đặt du thuyền có chính sách huỷ linh hoạt nếu đi vào mùa bão
- Tránh các kỳ nghỉ lễ dài nếu muốn vịnh yên tĩnh
- Luôn mang áo khoác mỏng cho buổi tối trên boong, kể cả mùa hè`,
    }),
    p({
      id: 'po_lich_trinh_gia_dinh',
      slug: 'lich-trinh-ha-long-3-ngay-2-dem-cho-gia-dinh',
      title: 'Lịch trình Hạ Long 3 ngày 2 đêm cho gia đình có trẻ nhỏ',
      category: 'lich-trinh',
      excerpt: 'Một lịch trình nhẹ nhàng: biển Bãi Cháy, một ngày trên vịnh, cáp treo ngắm hoàng hôn – không phải dậy quá sớm, không di chuyển quá nhiều.',
      readMinutes: 7,
      tags: ['gia đình', 'lịch trình'],
      cover: img('bai-chay-beach'),
      related: [
        { kind: 'combo', id: 'cb_family_3n2d' },
        { kind: 'stay', id: 'pr_lamky_bay' },
        { kind: 'activity', id: 'ac_cablecar' },
      ],
      featured: false,
      daysAgo: 21,
      content: `Đi cùng trẻ nhỏ, điều quan trọng nhất là nhịp độ: ít di chuyển, có chỗ nghỉ trưa và mỗi ngày chỉ một hoạt động chính.

## Ngày 1: Hà Nội – Bãi Cháy

- **Buổi sáng:** khởi hành từ Hà Nội, khoảng 2 giờ 30 phút theo cao tốc
- **Buổi chiều:** nhận phòng, tắm biển Bãi Cháy
- **Buổi tối:** dạo bộ ven biển, ăn hải sản

![Bãi biển Bãi Cháy](bai-chay-beach "Bãi tắm Bãi Cháy thuận tiện cho gia đình")

## Ngày 2: một ngày trên vịnh

Chọn du thuyền trong ngày khoảng 6 tiếng – đủ để thăm hang Sửng Sốt, đảo Ti Tốp và đi đò nan qua hang Luồn mà trẻ không bị mệt. Buổi chiều, đi cáp treo lên đồi ngắm hoàng hôn.

> Với trẻ dưới 5 tuổi, nhiều du thuyền và khách sạn miễn phí khi ngủ chung giường với bố mẹ – hãy nhập đúng tuổi trẻ khi đặt để hệ thống tính giá chính xác.

## Ngày 3: thong thả trở về

Ngủ dậy muộn, bơi ở hồ bơi khách sạn rồi trả phòng. Trên đường về có thể ghé Hòn Gai ăn bánh cuốn chả mực.

## Chuẩn bị

- Kem chống nắng, mũ, áo phao trẻ em (nếu bé rất nhỏ)
- Giấy khai sinh của trẻ khi làm thủ tục lên tàu
- Thuốc chống say sóng cho cả nhà`,
    }),
    p({
      id: 'po_am_thuc',
      slug: 'an-gi-o-ha-long',
      title: 'Ăn gì ở Hạ Long: chả mực, sá sùng và những món nên thử',
      category: 'am-thuc',
      excerpt: 'Chả mực giã tay, bánh cuốn chả mực, sá sùng, ngán, bề bề… Những món làm nên hương vị biển Quảng Ninh.',
      readMinutes: 5,
      tags: ['ẩm thực', 'hải sản'],
      cover: img('seafood-plate'),
      related: [{ kind: 'activity', id: 'ac_food_tour' }],
      featured: false,
      daysAgo: 30,
      content: `Hạ Long là thành phố biển, nên phần lớn đặc sản đều đến từ biển – và được chế biến khá giản dị để giữ vị tươi.

## Chả mực

Món nổi tiếng nhất. Mực được giã tay chứ không xay, nên miếng chả dai, giòn và thơm. Ăn nóng với xôi trắng hoặc bánh cuốn là cách phổ biến của người địa phương.

## Bánh cuốn chả mực

Bữa sáng quen thuộc ở Hòn Gai: bánh cuốn mỏng, nước chấm thanh và vài miếng chả mực vừa rán.

## Sá sùng

Sá sùng có vị ngọt đậm, thường được dùng để nấu nước dùng cho phở, bún hoặc chiên giòn ăn kèm. Món này nổi tiếng ở vùng Vân Đồn, Quan Lạn.

## Ngán, bề bề, cù kỳ

- **Ngán:** loại ngao nhỏ, thường hấp sả hoặc nấu cháo
- **Bề bề:** hấp hoặc rang muối
- **Cù kỳ:** một loài cua đá vỏ cứng, thịt chắc

![Bể hải sản tươi sống](seafood-tanks "Ảnh minh hoạ: nhiều nhà hàng cho khách chọn hải sản tại bể")

## Mẹo khi ăn hải sản

- Hỏi giá theo cân trước khi chọn
- Ưu tiên quán có bảng giá niêm yết rõ ràng
- Báo trước nếu có người dị ứng hải sản`,
    }),
    p({
      id: 'po_check_in',
      slug: 'nhung-diem-check-in-dep-o-ha-long',
      title: 'Những điểm ngắm cảnh và chụp ảnh đẹp ở Hạ Long',
      category: 'check-in',
      excerpt: 'Từ đỉnh Ti Tốp, cầu Bãi Cháy lúc lên đèn đến đồi Ba Đèo khi hoàng hôn – những nơi nên mang theo máy ảnh.',
      readMinutes: 4,
      tags: ['check-in', 'ngắm cảnh'],
      cover: img('bai-chay-bridge-night'),
      related: [
        { kind: 'activity', id: 'ac_cablecar' },
        { kind: 'activity', id: 'ac_sunset_titop' },
      ],
      featured: false,
      daysAgo: 38,
      content: `Ngoài vịnh, Hạ Long còn nhiều góc nhìn đẹp ngay trong thành phố.

## Đỉnh đảo Ti Tốp

Khoảng 400 bậc đá đưa bạn lên đài ngắm cảnh trên đỉnh đảo, nhìn xuống bãi cát hình vầng trăng và những đoàn tàu neo xung quanh.

![Toàn cảnh từ đỉnh Ti Tốp](ti-top-panorama "Đài ngắm cảnh trên đỉnh đảo Ti Tốp")

## Cầu Bãi Cháy

Cầu dây văng nối Bãi Cháy và Hòn Gai, đẹp nhất khi lên đèn buổi tối. Góc chụp đẹp là từ đường ven biển Bãi Cháy hoặc từ cabin cáp treo.

## Đồi Ba Đèo và cáp treo

Cáp treo vượt vịnh Cửa Lục đưa bạn lên đồi Ba Đèo – nơi nhìn được cả cầu Bãi Cháy, thành phố và một phần vịnh. Nên đi vào cuối buổi chiều.

## Núi Bài Thơ

Ngọn núi giữa lòng Hòn Gai, gắn với bài thơ khắc trên vách đá từ thời Lê Thánh Tông. Từ trên cao có thể nhìn bao quát vịnh và khu phố cũ.

## Hang Sửng Sốt

Một trong những hang rộng và đẹp nhất trên vịnh, lối đi đã được lát đá và chiếu sáng.`,
    }),
    p({
      id: 'po_chon_du_thuyen',
      slug: 'kinh-nghiem-chon-du-thuyen-ngu-dem',
      title: 'Du thuyền ngủ đêm hay trong ngày? 7 điều cần biết trước khi đặt',
      category: 'du-thuyen',
      excerpt: 'Hạng cabin, lịch trình, phụ thu trẻ em, chính sách thời tiết – những điểm nên kiểm tra để không bất ngờ khi lên tàu.',
      readMinutes: 6,
      tags: ['du thuyền', 'kinh nghiệm'],
      cover: img('cruise-night'),
      related: [
        { kind: 'cruise', id: 'cr_lamky_signature' },
        { kind: 'cruise', id: 'cr_vinhxanh_day6' },
      ],
      featured: false,
      daysAgo: 45,
      content: `Du thuyền là trải nghiệm đáng tiền nhất ở Hạ Long, nhưng cũng là dịch vụ dễ khiến khách bất ngờ nếu không đọc kỹ.

## 1. Ngủ đêm hay trong ngày?

Du thuyền trong ngày (4–8 tiếng) phù hợp khi bạn có ít thời gian hoặc đi cùng người lớn tuổi. Ngủ đêm cho bạn hoàng hôn, bình minh trên vịnh và những điểm tham quan vắng hơn vào sáng sớm.

## 2. Giá tính theo cabin hay theo người?

Nhiều nơi báo giá theo người nhưng tính phụ thu khi chỉ có một người ở cabin. Trên Booking Hạ Long, giá cabin hiển thị theo cabin mỗi đêm và phụ thu được tính rõ trước khi thanh toán.

## 3. Cabin có ban công không?

Ban công riêng tạo khác biệt lớn khi ngắm bình minh. Kiểm tra mục "ban công" trong thông tin hạng cabin.

![Cabin có ban công](cabin-balcony "Ảnh minh hoạ cabin có ban công riêng")

## 4. Lịch trình đi tuyến nào?

Cùng là "2 ngày 1 đêm" nhưng tuyến Hạ Long, Lan Hạ hay Bái Tử Long rất khác nhau.

## 5. Trẻ em tính thế nào?

Thường trẻ dưới 5 tuổi miễn phí, 5–11 tuổi phụ thu, từ 12 tuổi tính như người lớn.

## 6. Thời tiết xấu thì sao?

Hỏi rõ chính sách khi có lệnh cấm tàu: đổi ngày hay hoàn tiền?

## 7. Đã gồm xe đưa đón chưa?

Phần lớn du thuyền không gồm xe từ Hà Nội. Bạn có thể đặt thêm xe limousine khi thanh toán.`,
    }),
  ];
}
