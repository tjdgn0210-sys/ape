type PersistedStore = {
  persist: {
    hasHydrated: () => boolean;
    onFinishHydration: (listener: () => void) => () => void;
  };
};

// 저장소를 다 읽을 때까지 기다린다. 화면 없이 도는 코드(백그라운드 알림 처리)에서 쓴다. 화면에서는 useHydrated를 쓴다.
export const whenHydrated = (store: PersistedStore) =>
  new Promise<void>((resolve) => {
    if (store.persist.hasHydrated()) {
      resolve();
      return;
    }
    const stop = store.persist.onFinishHydration(() => {
      stop();
      resolve();
    });
  });
