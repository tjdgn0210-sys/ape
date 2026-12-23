import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { safeStorage } from '@/lib/safeStorage';

type InstallState = {
  // 이 기록을 마지막으로 쓴 설치(lib/installId). 백업에서 되살린 기록이면 지금 설치와 다르다.
  installId: string | null;
  setInstallId: (installId: string) => void;
};

// 설정의 [초기화]로 지우지 않는다(사용자 기록이 아니라 되살린 기록인지 가리는 값이다).
export const useInstallStore = create<InstallState>()(
  persist(
    (set) => ({
      installId: null,
      setInstallId: (installId) => set({ installId }),
    }),
    {
      name: 'yuinwon.install',
      storage: createJSONStorage(() => safeStorage),
      partialize: ({ installId }) => ({ installId }),
    },
  ),
);
