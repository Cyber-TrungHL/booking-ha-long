import { create } from 'zustand';
import { persist } from 'zustand/middleware';

const MAX = 50;

/**
 * Quyền xem đơn của khách vãng lai TRÊN TRÌNH DUYỆT NÀY (kế thừa Booking Biển Quỳnh).
 * Ghi nhận khi khách vừa đặt xong hoặc tra cứu đúng mã + email / SĐT. Biết mã đơn thôi không đủ.
 * Giai đoạn backend: thay bằng token truy cập do server cấp.
 */
interface BookingAccessState {
  codes: Record<string, number>;
  grant: (code: string) => void;
  revoke: (code: string) => void;
}

export const useBookingAccessStore = create<BookingAccessState>()(
  persist(
    (set) => ({
      codes: {},
      grant: (code) =>
        set((s) => ({ codes: Object.fromEntries(Object.entries({ ...s.codes, [code]: Date.now() }).sort((a, b) => b[1] - a[1]).slice(0, MAX)) })),
      revoke: (code) =>
        set((s) => {
          const next = { ...s.codes };
          delete next[code];
          return { codes: next };
        }),
    }),
    { name: 'hl.bookingAccess' },
  ),
);
