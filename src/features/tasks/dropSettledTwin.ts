import { titleKey } from '@/features/routines/mergeRoutines';
import { settledMarksOf } from '@/features/schedule/carryOver';
import { usePlanStore } from '@/features/schedule/planStore';
import { dateKeyOf, secondOfDayOf } from '@/lib/time';

import { useTaskStore } from './taskStore';

// 놓쳤거나 늦게 시작해 흐리게 남은 일을 같은 이름으로 다시 적으면 흐린 것을 목록에서 지운다(같은 이름이 둘로 남지 않게).
// 실패 기록은 계획에 있어서 그대로다. 지운 것이 반복 할 일이면 그 연결을 돌려줘 새 할 일이 이어받는다(내일 반복이 또 들어와 겹치지 않게).
export const dropSettledTwin = (title: string, now: Date): string | undefined => {
  const marks = settledMarksOf(usePlanStore.getState().plan, dateKeyOf(now), secondOfDayOf(now));
  const { tasks, removeMany } = useTaskStore.getState();
  const twins = tasks.filter((task) => titleKey(task.title) === titleKey(title) && (marks.get(task.id) ?? 'started') !== 'started');
  if (twins.length === 0) return undefined;
  removeMany(twins.map((task) => task.id));
  return twins.find((task) => task.routineId !== undefined)?.routineId;
};
