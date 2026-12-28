import { useLayoutEffect } from 'react';
import { create } from 'zustand';

/** Đếm phần mở đầu toàn chiều rộng đang hiển thị: có thì thanh đầu trang trong suốt nằm đè lên ảnh. */
export const useHeroStore = create<{ count: number; add: (n: 1 | -1) => void }>((set) => ({ count: 0, add: (n) => set((s) => ({ count: s.count + n })) }));

export function useOverlayHeader() {
  const add = useHeroStore((s) => s.add);
  useLayoutEffect(() => {
    add(1);
    return () => add(-1);
  }, [add]);
}
