import { failuresIn, isEnded, monthKeyOf } from '@/features/history/evolution';
import { useHistoryStore } from '@/features/history/historyStore';
import { settleStalePlan } from '@/features/history/settleStalePlan';
import { addDueRoutinesOnce } from '@/features/routines/dailyRoutines';
import { breakPolicyOf, buildSchedule } from '@/features/schedule/buildSchedule';
import { carryOverOf, planningTasksOf } from '@/features/schedule/carryOver';
import { dropYesterdayDraft, useDraftStore } from '@/features/schedule/draftStore';
import { lastPlanTasksOf, useLastPlanStore } from '@/features/schedule/lastPlanStore';
import { usePlanStore } from '@/features/schedule/planStore';
import { usePrefsStore } from '@/features/schedule/prefsStore';
import { useStartEffectStore } from '@/features/schedule/startEffectStore';
import { usePreviousPlanStore } from '@/features/tasks/previousPlanStore';
import { useTaskStore } from '@/features/tasks/taskStore';
import { dateKeyOf, minuteOfDayOf, secondOfDayOf } from '@/lib/time';

export type CreatePlanResult =
  // newlyExcluded: 시간이 모자라 빠졌는데 아직 사용자에게 알리지 않은 할 일 제목
  | { ok: true; newlyExcluded: string[] }
  // ended: 지난 계획을 확정하니 이번 달 5번째 실패였다(새 계획을 만들 수 없다)
  | { ok: false; reason: 'noTimeLeft' | 'noTaskFits' | 'ended' };

// [계획 만들기]·[계획 바꾸기]를 누른 순간의 시각으로 시간표를 짜서 저장한다. 알림창과 화면 이동은 부르는 화면이 맡는다.
export const createPlan = (pressed: Date): CreatePlanResult => {
  const todayKey = dateKeyOf(pressed);
  // 자정이 막 지나 아직 정산 전인 지난 계획이 있으면 먼저 확정한다(덮어쓰면 그날 실패가 사라진다).
  settleStalePlan(todayKey, true);
  // 자정 직후라 오늘 반복 할 일이 아직 안 들어왔으면 지금 넣는다(오늘 계획에서 빠지지 않게). 이미 넣었으면 아무 일도 없다.
  addDueRoutinesOnce(todayKey);
  if (isEnded(failuresIn(useHistoryStore.getState().records, monthKeyOf(todayKey)))) return { ok: false, reason: 'ended' };
  dropYesterdayDraft(pressed);
  const previous = usePlanStore.getState().plan;
  const replaced = previous !== null && previous.dateKey === todayKey ? previous : null;

  // 오늘 이미 시작한 할 일은 다시 짜지 않는다(제때 시작했으면 성공, 늦게 시작했으면 실패로 남는다).
  const planTasks = planningTasksOf(useTaskStore.getState().tasks, previous, todayKey);
  const { startMin, endMin, acknowledgedExcluded } = useDraftStore.getState();
  // 첫 할 일은 다음 분부터 시작한다. 지금 분에서 시작하면 이미 지난 초만큼 5분 시작 시간이 줄어든다(최대 59초).
  const from = Math.max(startMin, minuteOfDayOf(pressed) + 1);
  if (endMin <= from) return { ok: false, reason: 'noTimeLeft' };
  const built = buildSchedule({ tasks: planTasks, startMin: from, endMin, breaks: breakPolicyOf(usePrefsStore.getState()) });
  if (built.items.length === 0) return { ok: false, reason: 'noTaskFits' };

  // 오늘 계획을 바꾸는 경우: 이미 시작한 일은 성공으로, 시작을 놓친 일은 실패로 넘겨받는다.
  const carried = replaced === null ? [] : carryOverOf(replaced, secondOfDayOf(pressed));
  // 다음에 "지난 계획"으로 불러올 수 있게 오늘 할 일을 모두 기억한다(바꾸기 전에 이미 시작했거나 놓친 일도).
  const lastTasks = lastPlanTasksOf(useTaskStore.getState().tasks, carried);
  // 놓친 뒤 다시 넣어 시작한 일은 그날 실패로 남아서(carried) 새 계획에서 "시작한 일"로 넘어가지 않는다.
  // 그대로 두면 이미 시작한 일이 할 일 목록에 되살아나므로 여기서 지운다.
  const restarted = carried.filter((item) => !item.done && replaced?.completedTaskIds.includes(item.taskId)).map((item) => item.taskId);
  if (restarted.length > 0) useTaskStore.getState().removeMany(restarted);
  useLastPlanStore.getState().save({ spanMin: endMin - from, tasks: lastTasks });
  // 새 계획을 시작하면 "되살리기"용 보관은 비운다.
  usePreviousPlanStore.getState().clear();
  // 계획표 첫 화면에서 유인원이 떨어지는 효과를 한 번 보여 준다.
  useStartEffectStore.getState().arm();
  usePlanStore.getState().setPlan({
    dateKey: todayKey,
    items: built.items,
    excludedTitles: built.excluded.map((task) => task.title),
    completedTaskIds: [],
    ...(carried.length > 0 ? { carried } : {}),
    // 오늘 계획을 바꾼 횟수(처음 만들 때는 0). 하루 MAX_REBUILDS_PER_DAY번까지만 바꿀 수 있다.
    rebuilds: replaced === null ? 0 : (replaced.rebuilds ?? 0) + 1,
    // 나중에 계획표 맨 뒤에 할 일을 붙일 때 남은 자리를 재는 기준(1단계에서 정한 종료 시각).
    windowEndMin: endMin,
  });

  // REM-01(사용자 승인): "시간이 모자라요"에서 이미 [진행]으로 확인한 일은 다시 알리지 않는다.
  const acknowledged = new Set(acknowledgedExcluded);
  return { ok: true, newlyExcluded: built.excluded.map((task) => task.title).filter((title) => !acknowledged.has(title)) };
};
