import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { Vertical } from '@/types/models';

/** Tiêu chí tìm kiếm gần nhất – giữ khi chuyển trang và giữa các lần truy cập. */
export interface SearchCriteria {
  where: string;
  checkIn: string;
  checkOut: string;
  date: string;
  adults: number;
  childAges: number[];
  rooms: number;
  bedrooms: number;
  duration: string;
  from: string;
  to: string;
  time: string;
}

export const EMPTY_CRITERIA: SearchCriteria = {
  where: '',
  checkIn: '',
  checkOut: '',
  date: '',
  adults: 2,
  childAges: [],
  rooms: 1,
  bedrooms: 0,
  duration: '',
  from: '',
  to: '',
  time: '08:00',
};

interface SearchState {
  tab: Vertical;
  criteria: SearchCriteria;
  setTab: (t: Vertical) => void;
  set: (p: Partial<SearchCriteria>) => void;
}

export const useSearchStore = create<SearchState>()(
  persist(
    (set) => ({
      tab: 'hotel',
      criteria: EMPTY_CRITERIA,
      setTab: (tab) => set({ tab }),
      set: (p) => set((s) => ({ criteria: { ...s.criteria, ...p } })),
    }),
    { name: 'hl.search', version: 1 },
  ),
);
