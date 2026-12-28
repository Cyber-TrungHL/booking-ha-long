import { describe, expect, it } from 'vitest';
import { DEFAULT_CMS, type HomeSection } from '@/data/defaults';
import { upgradeCmsRow, upgradeHomeSections } from '@/data/homeUpgrade';

const keys = (s: HomeSection[]) => s.map((x) => x.key);
const old: HomeSection[] = [
  { key: 'trust', enabled: true, title: 'Cam kết dịch vụ', subtitle: '' },
  { key: 'discover', enabled: true, title: 'Một Hạ Long, muôn trải nghiệm', subtitle: '' },
  { key: 'offers', enabled: false, title: 'Ưu đãi cho kỳ nghỉ sắp tới', subtitle: '' },
  { key: 'cruises', enabled: true, eyebrow: 'Du thuyền', title: 'Đội tàu của chúng tôi', subtitle: '' },
  { key: 'hotels', enabled: true, eyebrow: 'Khách sạn & Resort', title: 'Những điểm nghỉ dưỡng đáng nhớ', subtitle: '' },
  { key: 'signature', enabled: true, title: 'Signature Collection', subtitle: '' },
  { key: 'villas', enabled: true, eyebrow: 'Villa & Homestay', title: 'Không gian riêng cho những người thân yêu', subtitle: '' },
  { key: 'activities', enabled: true, eyebrow: 'Tour & Vé', title: 'Chơi gì ở Hạ Long?', subtitle: '' },
  { key: 'areas', enabled: true, eyebrow: 'Khu vực', title: 'Chọn nơi bạn muốn đến', subtitle: '' },
  { key: 'reviews', enabled: true, title: 'Những chuyến đi được kể lại', subtitle: '' },
  { key: 'journal', enabled: true, eyebrow: 'Cẩm nang', title: 'Cảm hứng cho hành trình của bạn', subtitle: '' },
  { key: 'consult', enabled: true, title: 'Bạn cần một hành trình riêng?', subtitle: '' },
];

describe('nâng cấp nội dung trang chủ lên bản 3D', () => {
  it('chưa ai sắp xếp lại: dùng thứ tự mới, giữ tiêu đề và trạng thái đã sửa', () => {
    const next = upgradeHomeSections(old);
    expect(keys(next)).toEqual(keys(DEFAULT_CMS.homeSections));
    expect(next.find((s) => s.key === 'cruises')?.title).toBe('Đội tàu của chúng tôi');
    expect(next.find((s) => s.key === 'offers')?.enabled).toBe(false);
  });

  it('không để hai khối trùng tiêu đề', () => {
    const titles = upgradeHomeSections(old).map((s) => s.title);
    expect(new Set(titles).size).toBe(titles.length);
  });

  it('đã tự sắp xếp: giữ nguyên thứ tự, chỉ thêm bản đồ lên đầu', () => {
    const custom = [...old].reverse();
    expect(keys(upgradeHomeSections(custom))).toEqual(['baymap', ...keys(custom)]);
  });

  it('chạy lại không đổi gì thêm', () => {
    const once = upgradeHomeSections(old);
    expect(upgradeHomeSections(once)).toBe(once);
  });

  it('chỉ thay câu chữ còn mặc định của ảnh bìa và khối hoàng hôn', () => {
    const sig = { ...DEFAULT_CMS.signature, eyebrow: 'Signature Collection', ctaLabel: 'Đặt ngay' };
    expect(upgradeCmsRow({ id: 'signature', value: sig }).value).toEqual({ ...sig, eyebrow: '' });
    const hero = { ...DEFAULT_CMS.hero, eyebrow: 'Tết 2027' };
    expect(upgradeCmsRow({ id: 'hero', value: hero }).value).toEqual(hero);
  });
});
