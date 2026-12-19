import { describe, expect, it } from 'vitest';
import { comboRetail, type ComboLookups } from '@/services/comboService';
import { generateSeed } from '@/data/seed/generate';

const look: ComboLookups = {
  units: [
    { id: 'room', name: 'Deluxe', basePrice: 1_000_000, stdAdults: 2, ratePlans: [{ id: 'ro', name: 'Chỉ phòng', breakfast: false, cancellationPolicy: null, payment: 'prepay', priceDelta: 0 }, { id: 'bf', name: 'Kèm bữa sáng', breakfast: true, cancellationPolicy: null, payment: 'prepay', priceDelta: 200_000 }] },
    { id: 'villa', name: 'Nguyên căn', basePrice: 8_000_000, stdAdults: 8, ratePlans: [] },
  ],
  packages: [{ id: 'tk', name: 'Vé', priceAdult: 300_000 }],
  vehicles: [{ id: 'car', name: 'Xe 7 chỗ', seats: 6 }],
  routes: [{ id: 'r1', prices: { car: 1_500_000 } }],
};

describe('comboRetail', () => {
  it('sums component retail prices for 2 adults and uses the breakfast plan when included', () => {
    const r = comboRetail(
      {
        pricePerAdult: 2_500_000,
        components: [
          { kind: 'stay', refId: 'room', label: 'KS', detail: '2 đêm, kèm bữa sáng', nights: 2 },
          { kind: 'activity', refId: 'tk', label: 'Vé', detail: '' },
          { kind: 'transfer', refId: 'car', routeId: 'r1', label: 'Xe', detail: '', legs: 2 },
        ],
      },
      look,
    );
    expect(r.party).toBe(2);
    expect(r.lines.map((l) => l.amount)).toEqual([2_400_000, 600_000, 3_000_000]);
    expect(r.retail).toBe(6_000_000);
    expect(r.comboTotal).toBe(5_000_000);
    expect(r.saving).toBe(1_000_000);
    expect(r.percent).toBe(17);
  });

  it('uses the villa standard occupancy as the comparison group and needs more cars for big groups', () => {
    const r = comboRetail({ pricePerAdult: 1_000_000, components: [{ kind: 'stay', refId: 'villa', label: 'V', detail: '', nights: 1 }, { kind: 'transfer', refId: 'car', routeId: 'r1', label: 'Xe', detail: '', legs: 1 }] }, look);
    expect(r.party).toBe(8);
    expect(r.lines[1].amount).toBe(3_000_000); // 2 xe
    expect(r.saving).toBe(3_000_000);
  });

  it('reports no saving when a component price is missing', () => {
    const r = comboRetail({ pricePerAdult: 1, components: [{ kind: 'activity', refId: 'missing', label: 'X', detail: '' }] }, look);
    expect(r.complete).toBe(false);
    expect(r.saving).toBe(0);
  });

  it('every seeded combo resolves all component prices and is cheaper than booking separately', () => {
    const s = generateSeed('2026-12-19', 'x');
    for (const c of s.combos) {
      const r = comboRetail(c, { units: s.units, packages: s.packages, vehicles: s.vehicles, routes: s.transferRoutes });
      expect(r.complete, c.name).toBe(true);
      expect(r.saving, c.name).toBeGreaterThan(0);
    }
  });
});
