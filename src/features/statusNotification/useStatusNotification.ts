import { useEffect } from 'react';
import { AppState, Platform } from 'react-native';

import { usePlanStore } from '@/features/schedule/planStore';
import { useHydrated } from '@/lib/useHydrated';
import { useLanguage } from '@/i18n';

import { syncStatusNow } from './syncNow';

// 오늘 계획이 있는 동안 안드로이드 상단바·잠금화면에 진행 상태를 계속 띄운다(앱을 꺼도 유지).
// 계획이 만들어지거나 완료 체크가 바뀌거나 앱으로 돌아올 때 다시 예약한다.
export const useStatusNotification = () => {
  const ready = useHydrated(usePlanStore);
  const plan = usePlanStore((state) => state.plan);
  // 언어가 바뀌면 상단바 글자도 새 언어로 다시 건다.
  const language = useLanguage();

  useEffect(() => {
    if (Platform.OS !== 'android' || !ready) return;
    void syncStatusNow(true);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void syncStatusNow(true);
    });
    return () => subscription.remove();
  }, [ready, plan, language]);
};
