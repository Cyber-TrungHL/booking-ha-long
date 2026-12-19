import { db } from '@/database/db';
import type { Activity, Area, Combo, Cruise, Property, TicketPackage, TransferRoute, Unit, Vehicle } from '@/types/models';
import { useLive } from './useData';

const live = <T extends { status: string; moderation: string }>(rows: T[]) => rows.filter((r) => r.status === 'active' && r.moderation === 'approved');

export interface CatalogIndex {
  ready: boolean;
  properties: Property[];
  hotels: Property[];
  villas: Property[];
  cruises: Cruise[];
  activities: Activity[];
  combos: Combo[];
  areas: Area[];
  units: Unit[];
  packages: TicketPackage[];
  vehicles: Vehicle[];
  routes: TransferRoute[];
}

const EMPTY: CatalogIndex = { ready: false, properties: [], hotels: [], villas: [], cruises: [], activities: [], combos: [], areas: [], units: [], packages: [], vehicles: [], routes: [] };

/** Danh mục sản phẩm đang mở bán (đã duyệt + hoạt động), đọc reactive. */
export function useCatalog(): CatalogIndex {
  return (
    useLive(async () => {
      const [properties, cruises, activities, combos, areas, units, packages, vehicles, routes] = await Promise.all([
        db.properties.toArray(),
        db.cruises.toArray(),
        db.activities.toArray(),
        db.combos.toArray(),
        db.areas.orderBy('sortOrder').toArray(),
        db.units.toArray(),
        db.packages.toArray(),
        db.vehicles.toArray(),
        db.transferRoutes.toArray(),
      ]);
      const props = live(properties);
      return {
        ready: true,
        properties: props,
        hotels: props.filter((p) => p.vertical === 'hotel'),
        villas: props.filter((p) => p.vertical === 'villa'),
        cruises: live(cruises),
        activities: live(activities),
        combos: live(combos),
        areas: areas.filter((a) => a.status === 'published'),
        units: units.filter((u) => u.status === 'active'),
        packages: packages.filter((p) => p.status === 'active'),
        vehicles: live(vehicles),
        routes: routes.filter((r) => r.active),
      } satisfies CatalogIndex;
    }, []) ?? EMPTY
  );
}

/** Giá "từ" của một sản phẩm (đơn vị giá đi kèm). */
export function fromPriceOf(kind: 'property' | 'cruise' | 'activity', id: string, cat: Pick<CatalogIndex, 'units' | 'packages'>): number | null {
  if (kind === 'property' || kind === 'cruise') {
    const us = cat.units.filter((u) => u.parentId === id);
    if (us.length) return Math.min(...us.map((u) => Math.max(0, u.basePrice + Math.min(0, ...u.ratePlans.map((p) => p.priceDelta)))));
  }
  const ps = cat.packages.filter((p) => p.parentId === id);
  if (ps.length) return Math.min(...ps.map((p) => p.priceAdult));
  return null;
}
