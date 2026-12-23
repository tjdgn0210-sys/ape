import { isRestDay } from '@/features/holidays/holidays';
import { usePlanStore } from '@/features/schedule/planStore';
import { deadlineOf } from '@/features/schedule/resolveNow';
import type { Plan, PlanItem } from '@/features/schedule/types';
import { useTaskStore } from '@/features/tasks/taskStore';
import { dateKeyOf, secondOfDayOf } from '@/lib/time';

import { isAllDone, startedIdsOf, tasksOfPlan } from './evolution';
import { useInstallStore } from './installStore';

// 백업에서 되살린 계획에는 백업한 뒤에 시작한 일이 빠져 있다. 그대로 정산하면 지킨 날이 실패로 남는다.
// 그래서 "그 뒤에 시작했는지 알 수 없는 일"은 실패로 치지 않는다. 백업할 때 이미 정해진 결과(성공·놓침)는 그대로 둔다.
// - 지난 날 계획: 결과를 알 수 없으면 버린다(null). 그날은 기록 없는 날이 된다.
// - 오늘 계획: 이미 마감이 지난, 시작 기록 없는 일만 뺀다. 남는 할 일이 없으면 버린다(null).
export const planAfterRestore = (plan: Plan, todayKey: string, nowSec: number): Plan | null => {
  if (plan.dateKey > todayKey) return plan;
  const failedForSure = (plan.carried ?? []).some((task) => !task.done) || Object.keys(plan.lateStartedAt ?? {}).length > 0;
  if (failedForSure || isAllDone(tasksOfPlan(plan)) || isRestDay(plan.dateKey)) return plan;
  if (plan.dateKey < todayKey) return null;

  const isUnknown = (item: PlanItem | undefined) =>
    item?.kind === 'task' && !plan.completedTaskIds.includes(item.taskId) && deadlineOf(item) <= nowSec;
  // 뺀 일 바로 뒤의 휴식도 같이 뺀다(휴식만 남으면 카드가 휴식 "시작 전"이 된다).
  const items = plan.items.filter((item, index) => !isUnknown(item) && !(item.kind === 'break' && isUnknown(plan.items[index - 1])));
  if (items.length === plan.items.length) return plan;
  const hasResult = items.some((item) => item.kind === 'task') || (plan.carried ?? []).length > 0;
  return hasResult ? { ...plan, items } : null;
};

// 정산하기 전에 한 번 부른다. 지난번과 다른 설치면(폰을 바꿨거나 백업에서 되살림) 남아 있는 계획을 위 규칙으로 고친다.
export const applyRestore = (installId: string | null, now: Date) => {
  const { installId: savedId, setInstallId } = useInstallStore.getState();
  if (installId === null || installId === savedId) return;
  setInstallId(installId);
  // 이 값이 생기기 전 버전에서 업데이트했거나 처음 설치했다.
  if (savedId === null) return;

  const { plan, setPlan, clearPlan } = usePlanStore.getState();
  if (plan === null) return;
  const next = planAfterRestore(plan, dateKeyOf(now), secondOfDayOf(now));
  if (next === plan) return;
  if (next !== null) {
    setPlan(next);
    return;
  }
  // 정산할 때와 같이, 제때 시작한 일은 목록에서 지우고 나머지는 남긴다.
  useTaskStore.getState().removeMany(startedIdsOf(plan));
  clearPlan();
};
