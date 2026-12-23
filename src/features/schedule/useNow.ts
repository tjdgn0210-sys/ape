import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

// 일정 시간마다 현재 시각을 새로 읽는다. 화면이 보이는 동안만 돌린다. 앱이 다시 앞으로 나오면 바로 새로 읽는다.
export const useNow = (intervalMs = 1000) => {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), intervalMs);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') setNow(new Date());
    });
    return () => {
      clearInterval(id);
      subscription.remove();
    };
  }, [intervalMs]);

  return now;
};
