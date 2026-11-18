import type { Task } from '@/features/tasks/types';

import { deadlineOf } from './resolveNow';
import type { CarriedTask, Plan } from './types';

// 오늘 계획을 다시 만들 때 지금 계획에서 결과가 이미 정해진 할 일을 넘겨받는다.
// - 제때 시작한 일 → 성공으로 남는다(새 계획에는 다시 넣지 않는다).
// - 시작 마감(5분)이 지났는데 안 누른 일 → 실패로 남는다(새 계획에 다시 넣어도 그날 실패는 그대로).
// - 아직 마감 전인 일은 넘기지 않는다(새 계획에서 다시 정해진다).
// 같은 할 일이 이미 넘겨받은 목록에 있으면 먼저 정해진 결과를 그대로 둔다.
export const carryOverOf = (plan: Plan, nowSec: number): CarriedTask[] => {
  const carried = [...(plan.carried ?? [])];
  const known = new Set(carried.map((task) => task.taskId));
  const started = new Set(plan.completedTaskIds);
  for (const item of plan.items) {
    if (item.kind !== 'task' || known.has(item.taskId)) continue;
    const done = started.has(item.taskId);
    if (!done && nowSec < deadlineOf(item)) continue;
    carried.push({
      taskId: item.taskId,
      title: item.title,
      minutes: item.endMin - item.startMin,
      done,
      ...(plan.lateStartedAt?.[item.taskId] !== undefined ? { late: true } : {}),
    });
    known.add(item.taskId);
  }
  return carried;
};

// 오늘 이미 제때 시작한 할 일 id(지금 계획 + 예전에 넘겨받은 것). 계획을 다시 만들 때 이 일들은 빼고 짠다.
export const startedTodayIds = (plan: Plan | null, todayKey: string): Set<string> => {
  if (plan === null || plan.dateKey !== todayKey) return new Set();
  return new Set([...plan.completedTaskIds, ...(plan.carried ?? []).filter((task) => task.done).map((task) => task.taskId)]);
};

// 계획을 짤 할 일 = 목록에서 오늘 이미 시작에 성공한 일을 뺀 것.
export const planningTasksOf = (tasks: readonly Task[], plan: Plan | null, todayKey: string): Task[] => {
  const startedIds = startedTodayIds(plan, todayKey);
  return startedIds.size === 0 ? [...tasks] : tasks.filter((task) => !startedIds.has(task.id));
};
