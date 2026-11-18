import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { BreakPrefs } from './types';

type PrefsState = BreakPrefs & {
  // SIM-01: 과계획 안내("할 일이 N개예요"/"시간을 N% 써요")에서 [진행]을 누른 날. 같은 날에는 다시 묻지 않는다.
  overloadAckOn: string | null;
  setPrefs: (prefs: BreakPrefs) => void;
  acknowledgeOverload: (dateKey: string) => void;
};

type PersistedPrefs = BreakPrefs & Pick<PrefsState, 'overloadAckOn'>;

// 마지막에 쓴 쉬는 시간·일정 스타일. 바로 시작과 밀린 일 재배치가 이 값을 쓴다.
export const usePrefsStore = create<PrefsState>()(
  persist(
    (set) => ({
      breakMode: 'auto',
      manualBreakMin: 15,
      style: 'balanced',
      overloadAckOn: null,
      setPrefs: ({ breakMode, manualBreakMin, style }) => set({ breakMode, manualBreakMin, style }),
      acknowledgeOverload: (dateKey) => set({ overloadAckOn: dateKey }),
    }),
    {
      name: 'yuinwon.schedulePrefs',
      version: 0,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: ({ breakMode, manualBreakMin, style, overloadAckOn }): PersistedPrefs => ({
        breakMode,
        manualBreakMin,
        style,
        overloadAckOn,
      }),
    },
  ),
);
