import Dexie, { type Table } from 'dexie';
import { upgradeCmsRow } from '@/data/homeUpgrade';
import type {
  Activity,
  AddonService,
  Area,
  AuditLog,
  Booking,
  BookingItem,
  BookingStatusHistory,
  CmsContent,
  Combo,
  Commission,
  Complaint,
  Coupon,
  Cruise,
  Customer,
  Favorite,
  InventoryOverride,
  Lead,
  MetaRecord,
  Notification,
  Partner,
  PasswordReset,
  Payment,
  Post,
  Promotion,
  Property,
  Refund,
  Review,
  ReviewReply,
  SeasonRate,
  Settlement,
  SystemSetting,
  TicketPackage,
  TransferRoute,
  Unit,
  User,
  Vehicle,
} from '@/types/models';

/**
 * IndexedDB riêng của Booking Hạ Long (không dùng chung với Booking Biển Quỳnh).
 * Mỗi Table tương ứng một bảng SQL ở giai đoạn backend.
 */
export const DB_NAME: string = (import.meta.env?.VITE_DB_NAME as string | undefined) || 'booking-ha-long';

export class HaLongDB extends Dexie {
  meta!: Table<MetaRecord, string>;
  users!: Table<User, string>;
  customers!: Table<Customer, string>;
  passwordResets!: Table<PasswordReset, string>;
  partners!: Table<Partner, string>;
  areas!: Table<Area, string>;
  properties!: Table<Property, string>;
  cruises!: Table<Cruise, string>;
  activities!: Table<Activity, string>;
  combos!: Table<Combo, string>;
  vehicles!: Table<Vehicle, string>;
  transferRoutes!: Table<TransferRoute, string>;
  units!: Table<Unit, string>;
  packages!: Table<TicketPackage, string>;
  inventory!: Table<InventoryOverride, string>;
  seasonRates!: Table<SeasonRate, string>;
  addons!: Table<AddonService, string>;
  bookings!: Table<Booking, string>;
  bookingItems!: Table<BookingItem, string>;
  bookingHistory!: Table<BookingStatusHistory, string>;
  payments!: Table<Payment, string>;
  refunds!: Table<Refund, string>;
  complaints!: Table<Complaint, string>;
  coupons!: Table<Coupon, string>;
  promotions!: Table<Promotion, string>;
  reviews!: Table<Review, string>;
  reviewReplies!: Table<ReviewReply, string>;
  favorites!: Table<Favorite, string>;
  notifications!: Table<Notification, string>;
  leads!: Table<Lead, string>;
  posts!: Table<Post, string>;
  commissions!: Table<Commission, string>;
  settlements!: Table<Settlement, string>;
  settings!: Table<SystemSetting, string>;
  cms!: Table<CmsContent, string>;
  auditLogs!: Table<AuditLog, string>;

  constructor(name = DB_NAME) {
    super(name);
    this.version(1).stores({
      meta: 'key',
      users: 'id, &email, role, status, partnerId',
      customers: 'id, userId, email, phone',
      passwordResets: 'id, userId',
      partners: 'id, ownerUserId, status',
      areas: 'id, &slug, sortOrder',
      properties: 'id, &slug, partnerId, vertical, areaId, status, moderation, featured',
      cruises: 'id, &slug, partnerId, type, route, status, moderation, featured',
      activities: 'id, &slug, partnerId, type, category, areaId, status, moderation, featured',
      combos: 'id, &slug, partnerId, status, moderation, featured',
      vehicles: 'id, &slug, partnerId, status',
      transferRoutes: 'id, from, to',
      units: 'id, parentId, partnerId, parentKind',
      packages: 'id, parentId, partnerId, parentKind',
      inventory: 'id, targetId, parentId, date, [targetId+date]',
      seasonRates: 'id, parentId, unitId',
      addons: 'id, parentId, active',
      bookings: 'id, &code, idempotencyKey, kind, userId, partnerId, serviceId, status, paymentStatus, startDate, createdAt, settlementId',
      bookingItems: 'id, bookingId, refId, type',
      bookingHistory: 'id, bookingId, createdAt',
      payments: 'id, bookingId, status, createdAt',
      refunds: 'id, bookingId, status',
      complaints: 'id, bookingId, userId, status',
      coupons: 'id, &code, partnerId, active',
      promotions: 'id, &slug, active, sortOrder',
      reviews: 'id, bookingId, userId, serviceId, partnerId, status, createdAt',
      reviewReplies: 'id, reviewId, partnerId',
      favorites: 'id, userId, [userId+refId], refId',
      notifications: 'id, userId, audience, partnerId, read, createdAt',
      leads: 'id, status, source, createdAt',
      posts: 'id, &slug, category, status, publishedAt',
      commissions: 'id, bookingId, partnerId, settlementId, status',
      settlements: 'id, partnerId, status, periodStart',
      settings: 'id',
      cms: 'id',
      auditLogs: 'id, createdAt, actorId, entity, action',
    });
    // v2: trang chủ có bản đồ 3D. Cập nhật nội dung đã lưu, không đụng tới đơn hàng và dữ liệu khác
    this.version(2).stores({}).upgrade((tx) =>
      tx.table<CmsContent>('cms').toCollection().modify((row, ref) => {
        ref.value = upgradeCmsRow(row);
      }),
    );
  }
}

export const db = new HaLongDB();

export const ALL_TABLES = [
  'meta', 'users', 'customers', 'passwordResets', 'partners', 'areas', 'properties', 'cruises', 'activities', 'combos', 'vehicles',
  'transferRoutes', 'units', 'packages', 'inventory', 'seasonRates', 'addons', 'bookings', 'bookingItems', 'bookingHistory', 'payments',
  'refunds', 'complaints', 'coupons', 'promotions', 'reviews', 'reviewReplies', 'favorites', 'notifications', 'leads', 'posts',
  'commissions', 'settlements', 'settings', 'cms', 'auditLogs',
] as const;

export type TableName = (typeof ALL_TABLES)[number];
