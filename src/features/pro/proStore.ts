import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

// Pro(편의·꾸미기 기능 평생 이용권) 보유 여부.
// - 값은 스토어 결제 결과를 기기에 기억해 둔 것이다. 실제 구매 확인과 복원은 결제 모듈(purchases.ts)이 한다.
// - 앱 [초기화](resetAll)는 이 저장소를 건드리지 않는다. 산 것은 기록을 지워도 남아야 한다.
type ProState = {
  pro: boolean;
  setPro: (pro: boolean) => void;
};

type PersistedProState = Pick<ProState, 'pro'>;

export const useProStore = create<ProState>()(
  persist(
    (set) => ({
      pro: false,
      setPro: (pro) => set({ pro }),
    }),
    {
      name: 'yuinwon.pro',
      version: 0,
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state): PersistedProState => ({ pro: state.pro }),
    },
  ),
);
