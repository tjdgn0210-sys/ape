import { useEffect } from 'react';

import { addDueRoutinesOnce } from '@/features/routines/dailyRoutines';
import { useRoutineStore } from '@/features/routines/routineStore';
import { usePlanStore } from '@/features/schedule/planStore';
import { useTodayKey } from '@/features/schedule/useTodayKey';
import { useTaskStore } from '@/features/tasks/taskStore';
import { useHydrated } from '@/lib/useHydrated';

import { useHistoryStore } from './historyStore';
import { settleStalePlan } from './settleStalePlan';
import { useRestoreCheck } from './useRestoreCheck';

// 날짜가 바뀐 뒤(자정이 지난 뒤) 남아 있는 지난 계획표를 확정한다.
// 앱이 꺼져 있었더라도 다음에 켜질 때 한 번에 처리된다.
export const useSettlement = () => {
  const planReady = useHydrated(usePlanStore);
  const historyReady = useHydrated(useHistoryStore);
  const tasksReady = useHydrated(useTaskStore);
  const routinesReady = useHydrated(useRoutineStore);
  // 폰을 바꿔 백업에서 되살린 계획은 정산하기 전에 먼저 고친다(안 하면 지킨 날이 실패로 남는다).
  const ready = useRestoreCheck(planReady && historyReady && tasksReady && routinesReady);
  const todayKey = useTodayKey();

  useEffect(() => {
    if (!ready) return;
    // 처음 쓴 날을 한 번 기억해 둔다(달력의 "계획 없음" 표시 기준).
    useHistoryStore.getState().markStarted(todayKey);
    settleStalePlan(todayKey);
    // 지난 계획을 먼저 확정한 뒤, 계획 없이 지나간 쉬는 날을 지킨 날로 채운다.
    useHistoryStore.getState().fillRest(todayKey);
    // AUTO-01: 지난 날을 정리한 뒤에 오늘 요일의 반복 할 일을 하루 한 번 넣는다(순서가 중요하다).
    addDueRoutinesOnce(todayKey);
  }, [ready, todayKey]);
};
