import { useEffect } from 'react';

import { addDueRoutinesOnce } from '@/features/routines/dailyRoutines';
import { useRoutineStore } from '@/features/routines/routineStore';
import { usePlanStore } from '@/features/schedule/planStore';
import { useNow } from '@/features/schedule/useNow';
import { useTaskStore } from '@/features/tasks/taskStore';
import { dateKeyOf } from '@/lib/time';
import { useHydrated } from '@/lib/useHydrated';

import { startedIdsOf } from './evolution';
import { useHistoryStore } from './historyStore';

// 지난 날의 계획표가 남아 있으면 기록으로 확정하고 비운다. 그날 제때 시작한 할 일은 목록에서 지우고, 못 한 일은 남긴다.
// 계획을 지우거나 새로 만들기 전에도 반드시 이걸 먼저 부른다(정산 없이 지우면 그날 실패가 사라진다).
// 기기 날짜를 되돌렸거나 시간대가 바뀌어 계획 날짜가 오늘보다 뒤인 계획은 평소엔 그대로 두지만,
// 새 계획이 그 위에 덮어쓰기 직전(includeFuture)에는 그 계획도 기록으로 확정한다(안 하면 그날 실패가 기록 없이 사라진다).
export const settleStalePlan = (todayKey: string, includeFuture = false) => {
  const { plan, clearPlan } = usePlanStore.getState();
  if (plan === null || plan.dateKey === todayKey) return;
  if (plan.dateKey > todayKey && !includeFuture) return;
  useHistoryStore.getState().settle(plan, todayKey);
  useTaskStore.getState().removeMany(startedIdsOf(plan));
  clearPlan();
};

// 날짜가 바뀐 뒤(자정이 지난 뒤) 남아 있는 지난 계획표를 확정한다.
// 앱이 꺼져 있었더라도 다음에 켜질 때 한 번에 처리된다.
export const useSettlement = () => {
  const planReady = useHydrated(usePlanStore);
  const historyReady = useHydrated(useHistoryStore);
  const tasksReady = useHydrated(useTaskStore);
  const routinesReady = useHydrated(useRoutineStore);
  const now = useNow(30_000);
  const todayKey = dateKeyOf(now);

  useEffect(() => {
    if (!planReady || !historyReady || !tasksReady || !routinesReady) return;
    // 처음 쓴 날을 한 번 기억해 둔다(달력의 "계획 없음" 표시 기준).
    useHistoryStore.getState().markStarted(todayKey);
    settleStalePlan(todayKey);
    // 지난 계획을 먼저 확정한 뒤, 계획 없이 지나간 쉬는 날을 지킨 날로 채운다.
    useHistoryStore.getState().fillRest(todayKey);
    // AUTO-01: 지난 날을 정리한 뒤에 오늘 요일의 반복 할 일을 하루 한 번 넣는다(순서가 중요하다).
    const [year = 0, month = 1, day = 1] = todayKey.split('-').map(Number);
    addDueRoutinesOnce(todayKey, new Date(year, month - 1, day).getDay());
  }, [planReady, historyReady, tasksReady, routinesReady, todayKey]);
};
