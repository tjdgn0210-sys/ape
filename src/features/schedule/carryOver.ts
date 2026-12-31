import { isRestDay } from '@/features/holidays/holidays';
import type { Task } from '@/features/tasks/types';

import { deadlineOf } from './resolveNow';
import type { CarriedTask, Plan, PlanItem, PlanTaskItem } from './types';
import { MAX_REBUILDS_PER_DAY } from './types';

// 오늘 계획을 다시 만들 때 지금 계획에서 결과가 이미 정해진 할 일을 넘겨받는다.
// - 제때 시작한 일 → 성공으로 남는다(새 계획에는 다시 넣지 않는다).
// - 시작 시각이 된 일(시작 시각 이후)인데 시작하지 않은 일 → 실패로 남는다(새 계획에는 다시 넣지 않는다, 사용자 결정 2026-12-24).
//   예전에는 시작 마감(5분)이 지난 일만 실패로 넘겨서, 마감 직전에 계획을 다시 만들면 시작을 계속 미룰 수 있었다.
// - 아직 시작 시각이 안 된 일은 넘기지 않는다(새 계획에서 다시 정해진다).
// 같은 할 일이 이미 넘겨받은 목록에 있으면 먼저 정해진 결과를 그대로 둔다.
export const carryOverOf = (plan: Plan, nowSec: number): CarriedTask[] => {
  const carried = [...(plan.carried ?? [])];
  const known = new Set(carried.map((task) => task.taskId));
  const started = new Set(plan.completedTaskIds);
  for (const item of plan.items) {
    if (item.kind !== 'task' || known.has(item.taskId)) continue;
    const done = started.has(item.taskId);
    if (!done && nowSec < item.startMin * 60) continue;
    carried.push({
      taskId: item.taskId,
      title: item.title,
      minutes: item.endMin - item.startMin,
      startMin: item.startMin,
      done,
      ...(plan.lateStartedAt?.[item.taskId] !== undefined ? { late: true } : {}),
    });
    known.add(item.taskId);
  }
  return carried;
};

// 지금 진행 중인, 시작을 누른 일(제때 시작 또는 [늦었어도 시작]). 계획을 바꾸면 새 계획은 이 일이 끝난 뒤부터 짠다(사용자 결정 2026-12-31).
export const runningItemOf = (plan: Plan | null, todayKey: string, nowSec: number): PlanTaskItem | null => {
  if (plan === null || plan.dateKey !== todayKey) return null;
  const pressed = new Set([...plan.completedTaskIds, ...Object.keys(plan.lateStartedAt ?? {})]);
  const running = plan.items.find(
    (item): item is PlanTaskItem => item.kind === 'task' && pressed.has(item.taskId) && item.startMin * 60 <= nowSec && nowSec < item.endMin * 60,
  );
  return running ?? null;
};

// 새 계획의 첫 할 일이 시작할 분. 진행 중인 일이 있으면 그 일이 끝나고 쉬는 시간(breakMin)을 둔 뒤다(할 일 사이에는 쉬는 시간).
export const startAfterRunning = (fromMin: number, running: PlanTaskItem | null, breakMin: number): number =>
  running === null ? fromMin : Math.max(fromMin, running.endMin + breakMin);

// 새 계획 맨 앞에 그대로 두는 것: 진행 중인 일(카드·알림에 계속 보이게)과, 바로 이어 시작할 때 그 뒤의 쉬는 시간.
export const keptItemsOf = (running: PlanTaskItem | null, firstStartMin: number, breakMin: number): PlanItem[] => {
  if (running === null) return [];
  const followsOn = breakMin > 0 && firstStartMin === running.endMin + breakMin;
  return followsOn ? [running, { kind: 'break', startMin: running.endMin, endMin: firstStartMin }] : [running];
};

// 새 계획에 다시 넣지 않는 오늘 할 일과 할 일 화면에 보일 표시.
// started = 제때 시작, late = [늦었어도 시작], missed = 마감이 지나 놓침, passed = 시작 시각은 지났지만 놓쳤다고 말하지 않음(마감 전이거나 쉬는 날).
export type SettledMark = 'started' | 'late' | 'missed' | 'passed';

export const settledMarksOf = (plan: Plan | null, todayKey: string, nowSec: number): Map<string, SettledMark> => {
  const marks = new Map<string, SettledMark>();
  if (plan === null || plan.dateKey !== todayKey) return marks;
  const rest = isRestDay(todayKey);
  const carried = plan.carried ?? [];
  // 뒤에 적는 것이 이긴다: 놓친 일 < 늦게 시작 < 제때 시작.
  for (const item of plan.items) {
    if (item.kind !== 'task' || nowSec < item.startMin * 60) continue;
    marks.set(item.taskId, !rest && nowSec >= deadlineOf(item) ? 'missed' : 'passed');
  }
  carried.forEach((task) => !task.done && marks.set(task.taskId, task.late ? 'late' : rest ? 'passed' : 'missed'));
  Object.keys(plan.lateStartedAt ?? {}).forEach((id) => marks.set(id, 'late'));
  [...plan.completedTaskIds, ...carried.filter((task) => task.done).map((task) => task.taskId)].forEach((id) => marks.set(id, 'started'));
  return marks;
};

export const settledTodayIds = (plan: Plan | null, todayKey: string, nowSec: number): Set<string> =>
  new Set(settledMarksOf(plan, todayKey, nowSec).keys());

// 계획을 짤 할 일 = 목록에서 오늘 결과가 정해진 일(시작했거나 시작 시각이 지난 일, 사용자 결정)을 뺀 것.
export const planningTasksOf = (tasks: readonly Task[], plan: Plan | null, todayKey: string, nowSec: number): Task[] => {
  const settledIds = settledTodayIds(plan, todayKey, nowSec);
  return settledIds.size === 0 ? [...tasks] : tasks.filter((task) => !settledIds.has(task.id));
};

// 지금 계획을 바꾸면 실패로 남게 되는, 시작 시각이 됐는데 아직 시작하지 않은 할 일(마감 전이라 아직은 실패가 아닌 것만).
// 확인창에서 "바꾸면 실패로 남아요"를 미리 알리는 데 쓴다.
export const lockedByRebuild = (plan: Plan | null, todayKey: string, nowSec: number): PlanTaskItem[] => {
  if (plan === null || plan.dateKey !== todayKey) return [];
  const started = new Set(plan.completedTaskIds);
  const settled = new Set((plan.carried ?? []).map((task) => task.taskId));
  return plan.items.flatMap((item) =>
    item.kind === 'task' && !started.has(item.taskId) && !settled.has(item.taskId) && item.startMin * 60 <= nowSec && nowSec < deadlineOf(item) ? [item] : [],
  );
};

// 오늘 계획을 더 바꿀 수 있는 횟수(하루 MAX_REBUILDS_PER_DAY번). 오늘 계획이 없으면 제한이 없다.
export const rebuildsLeft = (plan: Plan | null, todayKey: string): number =>
  plan === null || plan.dateKey !== todayKey ? MAX_REBUILDS_PER_DAY : Math.max(0, MAX_REBUILDS_PER_DAY - (plan.rebuilds ?? 0));
