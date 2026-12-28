import { useCallback, useEffect, useRef, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { toast } from 'sonner';
import { db } from '@/database/db';
import { DEFAULT_CMS, DEFAULT_SETTINGS, type CmsKey, type CmsValue } from '@/data/defaults';
import type { ServiceKind, SystemSetting } from '@/types/models';
import { useAuthStore } from '@/stores/authStore';
import { useLocalFavorites } from '@/stores/favoriteStore';
import { toggleFavorite } from '@/services/favoriteService';

/** Đọc dữ liệu reactive từ IndexedDB (tự cập nhật khi dữ liệu đổi, kể cả từ tab khác). */
export function useLive<T>(query: () => Promise<T> | T, deps: unknown[] = [], initial?: T): T | undefined {
  return useLiveQuery(query, deps, initial);
}

export function useSettings(): SystemSetting {
  const row = useLiveQuery(() => db.settings.get('system'), []);
  return row ? { ...DEFAULT_SETTINGS, ...row, bank: { ...DEFAULT_SETTINGS.bank, ...row.bank } } : DEFAULT_SETTINGS;
}

export function useCms<K extends CmsKey>(key: K): CmsValue<K> {
  const row = useLiveQuery(() => db.cms.get(key), [key]);
  return (row?.value as CmsValue<K>) ?? DEFAULT_CMS[key];
}

/** Danh sách id yêu thích (tài khoản nếu đã đăng nhập, ngược lại trình duyệt) + hàm bật / tắt. */
export function useFavorites() {
  const userId = useAuthStore((s) => s.user?.id);
  const local = useLocalFavorites();
  const remote = useLiveQuery(() => (userId ? db.favorites.where('userId').equals(userId).toArray() : []), [userId]) ?? [];
  const ids = new Set(userId ? remote.map((f) => f.refId) : local.items.map((f) => f.refId));
  const items = userId ? remote.map((f) => ({ kind: f.kind, refId: f.refId, at: Date.parse(f.createdAt) })) : local.items;
  const toggle = useCallback(
    async (kind: ServiceKind, refId: string, name?: string) => {
      const added = userId ? await toggleFavorite(userId, kind, refId) : local.toggle(kind, refId);
      toast(added ? `Đã lưu ${name ?? 'vào yêu thích'}` : 'Đã bỏ khỏi yêu thích', { duration: 1800 });
    },
    [userId, local],
  );
  return { ids, items, toggle, has: (id: string) => ids.has(id) };
}

export function useNotifications(audience: 'customer' | 'partner' | 'admin') {
  const user = useAuthStore((s) => s.user);
  return (
    useLiveQuery(async () => {
      if (!user) return [];
      const all = await db.notifications.where('audience').equals(audience).toArray();
      return all
        .filter((n) => (audience === 'partner' ? n.partnerId === user.partnerId : audience === 'customer' ? n.userId === user.id : true))
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    }, [user?.id, audience]) ?? []
  );
}

/** Theo dõi phần tử xuất hiện trong viewport để chạy hiệu ứng reveal (tôn trọng reduced-motion qua CSS). */
export function useReveal<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === 'undefined') {
      el.dataset.in = 'true';
      return;
    }
    const io = new IntersectionObserver(
      (entries) => {
        for (const e of entries)
          if (e.isIntersecting) {
            (e.target as HTMLElement).dataset.in = 'true';
            io.unobserve(e.target);
          }
      },
      { rootMargin: '0px 0px -8% 0px' },
    );
    el.querySelectorAll<HTMLElement>('[data-reveal]').forEach((n) => io.observe(n));
    if (el.hasAttribute('data-reveal')) io.observe(el);
    return () => io.disconnect();
  }, []);
  return ref;
}

export function useMediaQuery(query: string): boolean {
  const [match, setMatch] = useState(() => (typeof window !== 'undefined' ? window.matchMedia(query).matches : false));
  useEffect(() => {
    const mq = window.matchMedia(query);
    const on = () => setMatch(mq.matches);
    on();
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, [query]);
  return match;
}

/** Đã cuộn qua phần mở đầu (phần tử gắn data-hero). Trang không có phần mở đầu, hoặc `early`, thì tính theo ngưỡng px. */
export function usePastHero(threshold: number, early = false): boolean {
  const [s, setS] = useState(false);
  useEffect(() => {
    const on = () => {
      const hero = document.querySelector<HTMLElement>('[data-hero]');
      setS(window.scrollY > (hero && !early ? hero.offsetHeight - 90 : threshold));
    };
    on();
    window.addEventListener('scroll', on, { passive: true });
    window.addEventListener('resize', on);
    return () => {
      window.removeEventListener('scroll', on);
      window.removeEventListener('resize', on);
    };
  }, [threshold, early]);
  return s;
}

/** Đang đọc xuống: true khi khách cuộn xuống, về false khi cuộn ngược lên hoặc tới cuối trang. */
export function useReadingDown(): boolean {
  const [down, setDown] = useState(false);
  useEffect(() => {
    let y = window.scrollY;
    const on = () => {
      const now = window.scrollY;
      const end = now + window.innerHeight > document.documentElement.scrollHeight - 120;
      if (end) setDown(false);
      else if (Math.abs(now - y) > 6) setDown(now > y);
      y = now;
    };
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);
  return down;
}

/** Hành động async có trạng thái loading + toast lỗi nghiệp vụ. */
export function useAsyncAction() {
  const [pending, setPending] = useState(false);
  const run = useCallback(async <T,>(fn: () => Promise<T>, success?: string): Promise<T | undefined> => {
    setPending(true);
    try {
      const r = await fn();
      if (success) toast.success(success);
      return r;
    } catch (e) {
      toast.error(e instanceof Error ? e.message : 'Đã có lỗi xảy ra, vui lòng thử lại.');
      return undefined;
    } finally {
      setPending(false);
    }
  }, []);
  /** Như run nhưng trả về true/false – dùng khi cần biết thao tác thành công (đóng hộp thoại…) */
  const attempt = useCallback(
    async (fn: () => Promise<unknown>, success?: string): Promise<boolean> => {
      let ok = false;
      await run(async () => {
        await fn();
        ok = true;
      }, success);
      return ok;
    },
    [run],
  );
  return { pending, run, attempt };
}
