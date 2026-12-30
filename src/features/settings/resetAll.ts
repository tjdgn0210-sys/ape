import { useFrequentStore } from '@/features/frequent/frequentStore';
import { useHistoryStore } from '@/features/history/historyStore';
import { useRoutineStore } from '@/features/routines/routineStore';
import { useDraftStore } from '@/features/schedule/draftStore';
import { useLastPlanStore } from '@/features/schedule/lastPlanStore';
import { usePlanStore } from '@/features/schedule/planStore';
import { usePrefsStore } from '@/features/schedule/prefsStore';
import { useStartEffectStore } from '@/features/schedule/startEffectStore';
import { usePreviousPlanStore } from '@/features/tasks/previousPlanStore';
import { useTaskStore } from '@/features/tasks/taskStore';
import { clearKeptDrafts } from '@/lib/keptDraft';
import { dateKeyOf } from '@/lib/time';

import { useSettingsStore } from './settingsStore';

// 설정의 [초기화]: 앱을 처음 설치한 상태로 되돌린다(할 일, 계획표, 달력 기록, 반복 할 일, 자주 한 일, 쉬는 시간 설정, 화면 설정).
// 각 저장소를 처음 값으로 바꾸면 저장(AsyncStorage)도 그 값으로 덮어써진다.
// 알림과 잠금화면 카드는 계획표가 비면 각자 알아서 지운다(useReminders, useLiveActivity).
export const resetAll = () => {
  clearKeptDrafts();
  const stores = [
    useTaskStore,
    usePreviousPlanStore,
    useLastPlanStore,
    usePlanStore,
    useHistoryStore,
    useRoutineStore,
    useFrequentStore,
    usePrefsStore,
    useSettingsStore,
    useDraftStore,
    useStartEffectStore,
  ] as const;
  for (const store of stores) {
    // 두 번째 인자 true = 합치지 않고 통째로 바꾼다(처음 값에 동작 함수도 들어 있다).
    (store.setState as (state: unknown, replace: true) => void)(store.getInitialState(), true);
  }
  const now = new Date();
  const todayKey = dateKeyOf(now);
  // 1단계 시간의 처음 값은 앱을 켠 순간에 만들어진 것이라 지금 기준으로 다시 맞춘다.
  useDraftStore.getState().resetToDefault(now);
  // 오늘 반복은 이미 넣은 것으로 둔다. 비워 두면 다시 켤 때 오늘 만든 반복이 (지웠어도) 목록에 또 들어온다.
  useRoutineStore.getState().markAdded(todayKey);
  // 초기화한 날이 다시 "처음 쓴 날"이다(달력의 "계획 없음" 점 기준). 안 하면 다음에 앱을 켤 때까지 비어 있다.
  useHistoryStore.getState().markStarted(todayKey);
};
