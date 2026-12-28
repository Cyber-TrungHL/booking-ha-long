import type { GeoPoint } from '@/types/models';
import type { BayPoint } from './stage';

/** Khung bản đồ vịnh (bay-height.webp): kinh độ, vĩ độ bốn cạnh, chiếu Mercator */
const [W, E, S, N] = [106.8, 107.44, 20.62, 21.07];
const merc = (lat: number) => Math.asinh(Math.tan((lat * Math.PI) / 180));

/** Đổi vĩ độ / kinh độ sang toạ độ trên bản đồ vịnh 3D. Trả về null nếu nằm ngoài vùng bản đồ (ví dụ Yên Tử). */
export function bayPoint(p: Pick<GeoPoint, 'lat' | 'lng'>): BayPoint | null {
  const u = (p.lng - W) / (E - W);
  const v = (merc(N) - merc(p.lat)) / (merc(N) - merc(S));
  return u > 0.03 && u < 0.97 && v > 0.03 && v < 0.97 ? [u, v] : null;
}
