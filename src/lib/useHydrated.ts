import { useCallback, useSyncExternalStore } from 'react';

type PersistedStore = {
  persist: {
    hasHydrated: () => boolean;
    onFinishHydration: (listener: () => void) => () => void;
  };
};

// persist 스토어가 저장소에서 값을 다 읽어 왔는지. 읽기 전에 그리면 빈 값이 잠깐 보인다.
export const useHydrated = (store: PersistedStore) => {
  const subscribe = useCallback((listener: () => void) => store.persist.onFinishHydration(listener), [store]);
  const getSnapshot = useCallback(() => store.persist.hasHydrated(), [store]);
  return useSyncExternalStore(subscribe, getSnapshot, () => false);
};
