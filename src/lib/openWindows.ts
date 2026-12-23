import { useEffect } from 'react';
import { create } from 'zustand';

// 지금 떠 있는 창(시트·확인창)의 수. 아이폰은 창(Modal) 하나가 떠 있거나 닫히는 중에 다른 창을 열면 안 뜬다.
// 그래서 다음 창은 시간을 짐작해 기다리지 않고, 앞 창이 화면에서 정말 사라진 뒤에 연다.
export const useOpenWindows = create<{ count: number }>()(() => ({ count: 0 }));

// 창을 화면에서 뗀 뒤 아이폰이 정리를 끝낼 때까지의 여유(Estimate).
const SETTLE_MS = 100;
// 창이 어떤 이유로 닫히지 않아도 기다리던 일이 사라지지 않게 이만큼만 기다린다(Estimate).
const GIVE_UP_MS = 1500;

// 창을 그리는 쪽이 부른다: 닫히는 애니메이션까지 포함해 화면에 올라와 있는 동안 true.
export const useCountWindow = (mounted: boolean) => {
  useEffect(() => {
    if (!mounted) return;
    useOpenWindows.setState((state) => ({ count: state.count + 1 }));
    return () => {
      setTimeout(() => useOpenWindows.setState((state) => ({ count: Math.max(0, state.count - 1) })), SETTLE_MS);
    };
  }, [mounted]);
};

// 떠 있는 창이 모두 사라진 뒤에 한 번 실행한다.
export const afterWindowsClosed = (run: () => void) => {
  if (useOpenWindows.getState().count === 0) {
    run();
    return;
  }
  let done = false;
  const finish = () => {
    if (done) return;
    done = true;
    unsubscribe();
    clearTimeout(timer);
    run();
  };
  const unsubscribe = useOpenWindows.subscribe((state) => {
    if (state.count === 0) finish();
  });
  const timer = setTimeout(finish, GIVE_UP_MS);
};
