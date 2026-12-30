import { useEffect } from 'react';

import { useOpenWindows } from '@/lib/openWindows';

// 저절로 흐려지며 닫히는 창(Modal의 fade)이 화면에서 다 사라질 때까지(Estimate).
const FADE_OUT_MS = 400;

// 흐려지며 닫히는 창을 "떠 있는 창"에 넣는다(lib/openWindows). 아이폰은 창 하나가 떠 있거나 닫히는 중에 다른 창을 열면 안 떠서,
// 다음 창이 이 창이 다 사라질 때까지 기다리게 한다.
export const useFadeWindow = (open: boolean) => {
  useEffect(() => {
    if (!open) return;
    useOpenWindows.setState((state) => ({ count: state.count + 1 }));
    return () => {
      setTimeout(() => useOpenWindows.setState((state) => ({ count: Math.max(0, state.count - 1) })), FADE_OUT_MS);
    };
  }, [open]);
};
