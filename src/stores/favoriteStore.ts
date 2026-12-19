import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { ServiceKind } from '@/types/models';

/** Yêu thích của khách chưa đăng nhập (đồng bộ vào tài khoản khi đăng nhập). */
export interface LocalFavorite {
  kind: ServiceKind;
  refId: string;
  at: number;
}

interface FavoriteState {
  items: LocalFavorite[];
  toggle: (kind: ServiceKind, refId: string) => boolean;
  clear: () => void;
}

export const useLocalFavorites = create<FavoriteState>()(
  persist(
    (set, get) => ({
      items: [],
      toggle: (kind, refId) => {
        const exists = get().items.some((i) => i.refId === refId);
        set((s) => ({ items: exists ? s.items.filter((i) => i.refId !== refId) : [{ kind, refId, at: Date.now() }, ...s.items] }));
        return !exists;
      },
      clear: () => set({ items: [] }),
    }),
    { name: 'hl.favorites' },
  ),
);
