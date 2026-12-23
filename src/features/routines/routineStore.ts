import { safeStorage } from '@/lib/safeStorage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { Routine } from './types';

type RoutineState = {
  routines: Routine[];
  // 반복 할 일을 목록에 마지막으로 넣은 날짜. 같은 날 두 번 넣지 않는다.
  lastAddedOn: string | null;
  // 넣기·고치기는 saveRoutine으로 한다(제목이 같은 반복을 합친다).
  setRoutines: (routines: Routine[]) => void;
  removeRoutine: (id: string) => void;
  markAdded: (dateKey: string) => void;
};

type PersistedRoutineState = Pick<RoutineState, 'routines' | 'lastAddedOn'>;

export const useRoutineStore = create<RoutineState>()(
  persist(
    (set) => ({
      routines: [],
      lastAddedOn: null,
      setRoutines: (routines) => set({ routines }),
      removeRoutine: (id) => set((state) => ({ routines: state.routines.filter((routine) => routine.id !== id) })),
      markAdded: (dateKey) => set({ lastAddedOn: dateKey }),
    }),
    {
      name: 'yuinwon.routines',
      version: 0,
      storage: createJSONStorage(() => safeStorage),
      partialize: (state): PersistedRoutineState => ({ routines: state.routines, lastAddedOn: state.lastAddedOn }),
    },
  ),
);
