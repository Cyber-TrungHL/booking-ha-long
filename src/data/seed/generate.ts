import type { Activity, Combo, Cruise, Property, Review } from '@/types/models';
import { PLATFORM_ADDONS } from '@/data/defaults';
import { seedCustomers, seedPartners, seedUsers } from './accounts';
import { seedActivities, seedActivityPackages } from './activities';
import { seedAreas } from './areas';
import { seedCoupons, seedPosts, seedPromotions } from './content';
import { seedCabins, seedCruises, seedDayCruisePackages } from './cruises';
import { stamp } from './helpers';
import { generateHistory, type Bookable } from './history';
import { seedProperties, seedStayUnits } from './stays';
import { seedCombos, seedTransferRoutes, seedVehicles } from './transport-combos';

/** Tăng khi cấu trúc dữ liệu mẫu thay đổi để trình duyệt tự tạo lại dữ liệu. */
export const SEED_VERSION = 2;

function applyRatings<T extends { id: string; ratingAvg: number; ratingCount: number }>(rows: T[], reviews: Review[]): T[] {
  return rows.map((r) => {
    const mine = reviews.filter((v) => v.serviceId === r.id && v.status === 'published');
    if (!mine.length) return r;
    const avg = mine.reduce((s, v) => s + v.rating, 0) / mine.length;
    return { ...r, ratingAvg: Math.round(avg * 10) / 10, ratingCount: mine.length };
  });
}

export function generateSeed(today: string, passwordHash: string) {
  const partners = seedPartners();
  const properties = seedProperties();
  const stayUnits = seedStayUnits();
  const cruises = seedCruises();
  const cabins = seedCabins();
  const activities = seedActivities();
  const packages = [...seedDayCruisePackages(), ...seedActivityPackages()];
  const combos = seedCombos(today);

  const bookables: Bookable[] = [
    ...properties.flatMap((p: Property) =>
      stayUnits
        .filter((u) => u.parentId === p.id)
        .slice(0, 2)
        .map((u) => ({ kind: 'stay' as const, serviceId: p.id, partnerId: p.partnerId, name: p.name, slug: p.slug, vertical: p.vertical, address: p.address, image: p.images[0].src, cancellationPolicy: p.cancellationPolicy, unit: u })),
    ),
    ...cruises.flatMap((c: Cruise): Bookable[] =>
      c.type === 'overnight'
        ? cabins.filter((u) => u.parentId === c.id).slice(0, 2).map((u) => ({ kind: 'cruise' as const, serviceId: c.id, partnerId: c.partnerId, name: c.name, slug: c.slug, vertical: 'cruise' as const, address: c.address, image: c.images[0].src, cancellationPolicy: c.cancellationPolicy, unit: u, nights: 1 }))
        : packages.filter((p) => p.parentId === c.id).map((p) => ({ kind: 'cruise' as const, serviceId: c.id, partnerId: c.partnerId, name: c.name, slug: c.slug, vertical: 'cruise' as const, address: c.address, image: c.images[0].src, cancellationPolicy: c.cancellationPolicy, pkg: p })),
    ),
    ...activities.flatMap((a: Activity) =>
      packages.filter((p) => p.parentId === a.id).slice(0, 1).map((p) => ({ kind: 'activity' as const, serviceId: a.id, partnerId: a.partnerId, name: a.name, slug: a.slug, vertical: 'tour' as const, address: a.address, image: a.images[0].src, cancellationPolicy: a.cancellationPolicy, pkg: p })),
    ),
  ];

  const history = generateHistory(today, bookables, partners);

  return {
    users: seedUsers(passwordHash),
    customers: [...seedCustomers(), ...history.customers],
    partners,
    areas: seedAreas(),
    properties: applyRatings(properties, history.reviews),
    cruises: applyRatings(cruises, history.reviews),
    activities: applyRatings(activities, history.reviews),
    combos: applyRatings<Combo>(combos, history.reviews),
    units: [...stayUnits, ...cabins],
    packages,
    vehicles: seedVehicles(),
    transferRoutes: seedTransferRoutes(),
    addons: PLATFORM_ADDONS.map((a) => ({ ...a, ...stamp })),
    coupons: seedCoupons(today),
    promotions: seedPromotions(today),
    posts: seedPosts(today),
    bookings: history.bookings,
    bookingItems: history.bookingItems,
    bookingHistory: history.bookingHistory,
    payments: history.payments,
    reviews: history.reviews,
    commissions: history.commissions,
  };
}

export type SeedData = ReturnType<typeof generateSeed>;
