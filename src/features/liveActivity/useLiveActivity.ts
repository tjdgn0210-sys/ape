import { useEffect } from 'react';
import { AppState, Platform } from 'react-native';

import { useLatest } from '@/lib/useLatest';
import { useHistoryStore } from '@/features/history/historyStore';
import { useEvolution } from '@/features/history/useEvolution';
import { usePlanStore } from '@/features/schedule/planStore';
import { useNow } from '@/features/schedule/useNow';
import { dateKeyOf, secondOfDayOf } from '@/lib/time';
import { useHydrated } from '@/lib/useHydrated';
import { useLanguage } from '@/i18n';

import { activityViewFor } from './activityView';
import { syncLiveActivity } from './syncActivity';

// 오늘 계획표의 지금 상태를 잠금화면(Live Activity)에 보여 준다. iOS 개발 빌드에서만 동작한다.
// 앱이 켜져 있는 동안 일정이 바뀔 때마다 내용을 바꾼다. 앱이 꺼진 사이에는 남은 시간 줄어듦만 저절로 이어진다.
export const useLiveActivity = () => {
  const planReady = useHydrated(usePlanStore);
  // 기록을 읽기 전에는 단계를 몰라서 엉뚱한 그림이 뜬다.
  const historyReady = useHydrated(useHistoryStore);
  const ready = planReady && historyReady;
  const plan = usePlanStore((state) => state.plan);
  const { stageIndex } = useEvolution();
  // 언어가 바뀌면 잠금화면 글자도 새 언어로 바꾼다.
  const language = useLanguage();
  const now = useNow(1000);

  const view = activityViewFor(plan, secondOfDayOf(now), now.getTime(), dateKeyOf(now));
  const key = view === null ? null : `${view.key}|${stageIndex}|${language}`;

  const latest = useLatest({ view, stageIndex });

  useEffect(() => {
    if (Platform.OS !== 'ios' || !ready) return;
    void syncLiveActivity(latest.current.view, latest.current.stageIndex);
  }, [ready, key, latest]);

  // 앱으로 돌아올 때도 맞춘다: 오래된 표시를 새로 띄우는 일은 앱이 앞에 있을 때만 된다(syncActivity).
  useEffect(() => {
    if (Platform.OS !== 'ios' || !ready) return;
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') void syncLiveActivity(latest.current.view, latest.current.stageIndex);
    });
    return () => subscription.remove();
  }, [ready, latest]);
};

// 화면을 그리지 않고 위 훅만 돌리는 자리. 루트에 훅을 바로 두면 매초 도는 시계 때문에 앱 전체가 매초 다시 그려진다.
export const LiveActivityHost = () => {
  useLiveActivity();
  return null;
};
