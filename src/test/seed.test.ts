import { describe, expect, it } from 'vitest';
import { generateSeed } from '@/data/seed/generate';
import { PHOTOS } from '@/data/photos';
import { DEFAULT_CMS } from '@/data/defaults';
import { db } from '@/database/db';
import { ensureSeeded } from '@/database/seed';

const TODAY = '2026-12-19';
const data = generateSeed(TODAY, 'hash');

function collectImageIds(value: unknown, out = new Set<string>()): Set<string> {
  if (Array.isArray(value)) value.forEach((v) => collectImageIds(v, out));
  else if (value && typeof value === 'object') {
    const o = value as Record<string, unknown>;
    if (typeof o.src === 'string' && typeof o.alt === 'string') out.add(o.src);
    Object.values(o).forEach((v) => collectImageIds(v, out));
  }
  return out;
}

describe('dữ liệu mẫu', () => {
  it('mọi ảnh tham chiếu đều có trong thư viện ảnh', () => {
    const ids = collectImageIds(data);
    const cmsImages = [...JSON.stringify(DEFAULT_CMS).matchAll(/"(?:image|heroImage)":"([^"]+)"/g)].map((m) => m[1]);
    const missing = [...ids, ...cmsImages].filter((id) => !PHOTOS[id]);
    expect(missing).toEqual([]);
  });

  it('ảnh trong nội dung bài viết đều tồn tại', () => {
    const refs = data.posts.flatMap((p) => [...p.content.matchAll(/!\[[^\]]*\]\(([^ )]+)/g)].map((m) => m[1]));
    expect(refs.filter((r) => !PHOTOS[r])).toEqual([]);
  });

  it('khoá ngoại hợp lệ', () => {
    const partnerIds = new Set(data.partners.map((p) => p.id));
    const areaIds = new Set(data.areas.map((a) => a.id));
    const parents = new Set([...data.properties, ...data.cruises, ...data.activities].map((x) => x.id));
    for (const l of [...data.properties, ...data.cruises, ...data.activities, ...data.combos]) {
      expect(partnerIds.has(l.partnerId), l.id).toBe(true);
      expect(areaIds.has(l.areaId), l.id).toBe(true);
    }
    for (const u of [...data.units, ...data.packages]) expect(parents.has(u.parentId), u.id).toBe(true);
    const unitIds = new Set(data.units.map((u) => u.id));
    const pkgIds = new Set(data.packages.map((p) => p.id));
    const vehicleIds = new Set(data.vehicles.map((v) => v.id));
    const routeIds = new Set(data.transferRoutes.map((r) => r.id));
    for (const c of data.combos)
      for (const comp of c.components) {
        const ok = comp.kind === 'transfer' ? vehicleIds.has(comp.refId) && routeIds.has(comp.routeId ?? '') : unitIds.has(comp.refId) || pkgIds.has(comp.refId);
        expect(ok, `${c.id}/${comp.refId}`).toBe(true);
      }
    for (const r of data.transferRoutes) for (const v of Object.keys(r.prices)) expect(vehicleIds.has(v)).toBe(true);
  });

  it('slug duy nhất trong từng bảng', () => {
    for (const rows of [data.properties, data.cruises, data.activities, data.combos, data.posts, data.areas, data.promotions]) {
      const slugs = rows.map((r) => r.slug);
      expect(new Set(slugs).size).toBe(slugs.length);
    }
  });

  it('đánh giá luôn gắn với đơn đã hoàn thành và điểm trung bình được tính từ đánh giá', () => {
    const byId = new Map(data.bookings.map((b) => [b.id, b]));
    for (const r of data.reviews) expect(byId.get(r.bookingId ?? '')?.status).toBe('Completed');
    for (const p of [...data.properties, ...data.cruises, ...data.activities]) {
      const mine = data.reviews.filter((r) => r.serviceId === p.id);
      expect(p.ratingCount).toBe(mine.length);
    }
  });

  it('mọi bản ghi kinh doanh đều đánh dấu dữ liệu mẫu', () => {
    for (const rows of [data.properties, data.cruises, data.activities, data.combos, data.bookings, data.reviews, data.users]) expect(rows.every((r) => r.isDemo)).toBe(true);
  });

  it('tổng tiền đơn khớp với các dòng giá', () => {
    for (const b of data.bookings) {
      const sum = b.price.lines.reduce((s, l) => s + l.amount, 0);
      expect(sum).toBe(b.price.total);
      expect(b.code).toMatch(/^HL-\d{6}$/);
    }
    expect(new Set(data.bookings.map((b) => b.code)).size).toBe(data.bookings.length);
  });

  it('khởi tạo vào IndexedDB một lần', async () => {
    await ensureSeeded();
    await ensureSeeded();
    expect(await db.properties.count()).toBe(data.properties.length);
    expect(await db.users.where('email').equals('admin@demo.local').count()).toBe(1);
  });
});
