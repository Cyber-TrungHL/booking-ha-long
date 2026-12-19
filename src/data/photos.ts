import generated from './photos.generated.json';

/**
 * Thư viện ảnh của dự án: ảnh thật về Hạ Long – Quảng Ninh lấy từ Wikimedia Commons,
 * giấy phép cho phép dùng thương mại (CC0 / Public domain / CC BY / CC BY-SA), được tối ưu WebP 480/960/1600
 * và lưu trong /public/images. Ghi công tác giả tại trang /ban-quyen-hinh-anh.
 * Ảnh nội thất phòng, cabin, phương tiện, ẩm thực không chụp tại Hạ Long được ghi rõ "ảnh minh hoạ".
 */
export interface Photo {
  id: string;
  place: string;
  alt: string;
  position: string;
  width: number;
  height: number;
  title: string;
  author: string;
  license: string;
  licenseUrl: string;
  source: string;
}

const BASE = import.meta.env.BASE_URL;
export const PHOTOS: Record<string, Photo> = Object.fromEntries(Object.entries(generated as Record<string, Omit<Photo, 'id'>>).map(([id, p]) => [id, { id, ...p }]));
export const PHOTO_IDS = Object.keys(PHOTOS);
export const WIDTHS = [480, 960, 1600] as const;

const isExternal = (src: string) => /^(https?:|data:|blob:)/.test(src);

export function findPhoto(src: string): Photo | undefined {
  return PHOTOS[src];
}

/** URL ảnh theo độ rộng gần nhất (id trong thư viện) hoặc trả nguyên URL ngoài / ảnh người dùng tải lên. */
export function photoUrl(src: string | undefined | null, width = 960): string {
  if (!src) return '';
  if (isExternal(src)) return src;
  if (!PHOTOS[src]) return src.startsWith('/') ? `${BASE}${src.slice(1)}` : src;
  const w = WIDTHS.find((x) => x >= width) ?? 1600;
  return `${BASE}images/${src}-${w}.webp`;
}

export function photoSrcSet(src: string | undefined | null): string | undefined {
  if (!src || !PHOTOS[src]) return undefined;
  const p = PHOTOS[src];
  return WIDTHS.map((w) => `${BASE}images/${src}-${w}.webp ${Math.min(w, p.width)}w`).join(', ');
}

/** URL tuyệt đối (cho OG / JSON-LD). */
export function absolutePhotoUrl(src: string | undefined | null, width = 1600): string {
  const u = photoUrl(src, width);
  if (!u || isExternal(u)) return u;
  const site = (import.meta.env.VITE_SITE_URL as string | undefined)?.replace(/\/$/, '') ?? '';
  return site ? `${site}/${u.replace(BASE, '')}` : u;
}
