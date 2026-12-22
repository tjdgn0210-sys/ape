import { create } from 'zustand';

import { dateKeyOf } from '@/lib/time';

// 오늘 날짜. 테마(useColors)가 읽는다. 날짜가 바뀔 때만 값이 바뀌어서 화면을 매번 다시 그리지 않는다.
export const useTodayStore = create<{ todayKey: string; refresh: () => void }>((set) => ({
  todayKey: dateKeyOf(new Date()),
  refresh: () =>
    set((state) => {
      const todayKey = dateKeyOf(new Date());
      return todayKey === state.todayKey ? state : { todayKey };
    }),
}));
