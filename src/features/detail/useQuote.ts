import { useEffect, useState } from 'react';
import { quoteRequest } from '@/services/bookingService';
import type { AddonPick, BookingRequest, Quote } from '@/types/booking';

/** Báo giá trực tiếp từ dịch vụ giá (cùng công thức với lúc tạo đơn). */
export function useQuote(req: BookingRequest | null, addons: AddonPick[] = []) {
  const [state, setState] = useState<{ quote: Quote | null; error: string | null; loading: boolean }>({ quote: null, error: null, loading: false });
  const key = req ? JSON.stringify([req, addons]) : '';
  useEffect(() => {
    if (!key) {
      setState({ quote: null, error: null, loading: false });
      return;
    }
    let alive = true;
    setState((s) => ({ ...s, loading: true }));
    const [r, a] = JSON.parse(key) as [BookingRequest, AddonPick[]];
    quoteRequest(r, a)
      .then((q) => alive && setState({ quote: q, error: null, loading: false }))
      .catch((e: unknown) => alive && setState({ quote: null, error: e instanceof Error ? e.message : 'Không tính được giá', loading: false }));
    return () => {
      alive = false;
    };
  }, [key]);
  return state;
}
