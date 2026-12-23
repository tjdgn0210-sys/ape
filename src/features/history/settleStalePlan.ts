import { usePlanStore } from '@/features/schedule/planStore';
import { useTaskStore } from '@/features/tasks/taskStore';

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
