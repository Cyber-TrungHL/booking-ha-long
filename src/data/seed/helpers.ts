import type { GeoPoint, ImageRef, ImageTag } from '@/types/models';
import { PHOTOS } from '@/data/photos';

/** Mốc thời gian tạo bản ghi seed (không phụ thuộc giờ chạy để dữ liệu ổn định). */
export const SEEDED_AT = '2026-01-05T02:00:00.000Z';
export const stamp = { createdAt: SEEDED_AT, updatedAt: SEEDED_AT };

/** ImageRef từ thư viện ảnh (alt mặc định theo mô tả ảnh). */
export function img(id: string, tag?: ImageTag, alt?: string): ImageRef {
  return { src: id, alt: alt ?? PHOTOS[id]?.alt ?? 'Hạ Long', tag };
}

export function geo(lat: number, lng: number, approximate = true): GeoPoint {
  return { lat, lng, approximate };
}

/** Các mốc toạ độ tham khảo (gần đúng) – dùng để định vị sản phẩm mẫu trên bản đồ. */
export const PLACES = {
  baiChay: geo(20.9555, 107.0458),
  baiChayBeach: geo(20.9535, 107.0398),
  baiChayHill: geo(20.9598, 107.0525),
  hungThang: geo(20.9448, 107.0142),
  tuanChau: geo(20.9295, 106.9905),
  honGai: geo(20.9525, 107.0805),
  tuanChauPort: geo(20.9244, 106.9947),
  bayCenter: geo(20.9101, 107.1839),
  lanHa: geo(20.7697, 107.0718),
  baiTuLong: geo(21.0451, 107.3891),
  sungSot: geo(20.8558, 107.0922),
  tiTop: geo(20.8579, 107.0811),
  yenTu: geo(21.1583, 106.7186),
};
