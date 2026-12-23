import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { dateKeyOf } from '@/lib/time';

// 자정 알람이 늦거나 기기 시각이 바뀌었을 때를 위한 확인 간격
const CHECK_MS = 30_000;

const msToMidnight = (now: Date) => new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1).getTime() - now.getTime();

// 오늘 날짜. 자정이 되는 순간과 앱이 다시 앞으로 나온 순간에 바로 바뀐다(그 사이 만든 계획이 어제 상태를 보지 않게).
export const useTodayKey = () => {
  const [todayKey, setTodayKey] = useState(() => dateKeyOf(new Date()));

  useEffect(() => {
    const check = () => setTodayKey(dateKeyOf(new Date()));
    const midnight = setTimeout(check, msToMidnight(new Date()) + 50);
    const interval = setInterval(check, CHECK_MS);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') check();
    });
    return () => {
      clearTimeout(midnight);
      clearInterval(interval);
      subscription.remove();
    };
  }, [todayKey]);

  return todayKey;
};
