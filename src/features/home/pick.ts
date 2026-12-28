/** Ưu tiên sản phẩm được ghim trong CMS, sau đó tới sản phẩm nổi bật, rồi theo điểm đánh giá. */
export function pick<T extends { id: string; featured: boolean; ratingAvg: number; ratingCount: number }>(rows: T[], pinned?: string[]): T[] {
  const pins = pinned ?? [];
  return [...rows].sort((a, b) => {
    const pa = pins.indexOf(a.id);
    const pb = pins.indexOf(b.id);
    if (pa !== pb) return (pa === -1 ? 999 : pa) - (pb === -1 ? 999 : pb);
    if (a.featured !== b.featured) return Number(b.featured) - Number(a.featured);
    return b.ratingAvg * Math.log(b.ratingCount + 1) - a.ratingAvg * Math.log(a.ratingCount + 1);
  });
}
