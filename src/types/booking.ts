import type { BookingItem, ISODate, PaymentMethod, PaymentPlan, PriceBreakdown, ServiceKind, ServiceSnapshot } from './models';

/** Lựa chọn của khách ở trang sản phẩm, gửi sang checkout (lưu trong URL + store). */
export type BookingRequest =
  | {
      kind: 'stay';
      propertyId: string;
      unitId: string;
      ratePlanId: string;
      checkIn: ISODate;
      checkOut: ISODate;
      quantity: number;
      adults: number;
      childAges: number[];
    }
  | {
      kind: 'cruise';
      cruiseId: string;
      itineraryCode: 'day' | '2d1n' | '3d2n';
      date: ISODate;
      /** Du thuyền ngủ đêm: hạng cabin + số cabin */
      unitId?: string;
      ratePlanId?: string;
      quantity?: number;
      /** Du thuyền trong ngày: gói vé + khung giờ */
      packageId?: string;
      slot?: string;
      adults: number;
      childAges: number[];
      seniors?: number;
    }
  | {
      kind: 'activity';
      activityId: string;
      packageId: string;
      date: ISODate;
      slot: string;
      adults: number;
      childAges: number[];
      seniors?: number;
    }
  | {
      kind: 'combo';
      comboId: string;
      date: ISODate;
      adults: number;
      childAges: number[];
      upgradeIds: string[];
    }
  | {
      kind: 'transfer';
      vehicleId: string;
      routeId: string;
      /** true = đi theo chiều ngược của tuyến (to → from) */
      reverse: boolean;
      tripType: 'one_way' | 'round_trip';
      date: ISODate;
      time: string;
      returnDate?: ISODate | null;
      returnTime?: string | null;
      passengers: number;
      luggage: number;
    };

export type DraftItem = Omit<BookingItem, 'id' | 'bookingId' | 'createdAt' | 'updatedAt' | 'createdBy'>;

export interface Quote {
  kind: ServiceKind;
  partnerId: string;
  serviceId: string;
  snapshot: ServiceSnapshot;
  title: string;
  /** Các dòng mô tả: ngày, khách, lựa chọn */
  details: string[];
  startDate: ISODate;
  endDate: ISODate;
  time: string | null;
  adults: number;
  children: number;
  childAges: number[];
  seniors: number;
  breakdown: PriceBreakdown;
  items: DraftItem[];
  depositRate: number;
  /** Cho phép đặt cọc (villa, du thuyền, combo) */
  depositAllowed: boolean;
  /** Cho phép thanh toán sau (gói giá "thanh toán tại nơi lưu trú", xe) */
  payLaterAllowed: boolean;
  instantConfirm: boolean;
  /** Ngày cuối được huỷ miễn phí (nếu có) */
  freeCancelUntil: ISODate | null;
}

export interface AddonPick {
  addonId: string;
  quantity: number;
}

export interface CheckoutInput {
  request: BookingRequest;
  addons: AddonPick[];
  guest: { fullName: string; email: string; phone: string; nationality?: string };
  bookingForOther: boolean;
  traveler?: { fullName: string; phone?: string } | null;
  arrivalTime?: string | null;
  specialRequest?: string;
  transfer?: { pickupAddress: string; dropoffAddress: string; flightNumber?: string; driverNote?: string } | null;
  couponCode?: string | null;
  paymentMethod: PaymentMethod;
  paymentPlan: PaymentPlan;
  /** Tổng khách đã thấy trên màn hình – dùng phát hiện giá thay đổi */
  expectedTotal: number;
  idempotencyKey: string;
}

export type OnlineScenario = 'success' | 'failed' | 'pending' | 'expired';
