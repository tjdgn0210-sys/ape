import type { Task } from '@/features/tasks/types';

import type { Routine } from './types';

export const titleKey = (title: string) => title.trim().normalize('NFC').toLowerCase();

// 반복 할 일을 넣거나 고친다. 제목이 같은 다른 반복은 이것 하나로 합친다(사용자 결정: 겹쳐 쌓이지 않게).
// 요일은 모두 더하고, 중요도·시간은 지금 넣는 것을 쓴다. mergedIds = 합쳐져 사라진 반복의 id.
export const putRoutine = (routines: readonly Routine[], routine: Routine): { routines: Routine[]; mergedIds: string[] } => {
  const same = routines.filter((other) => other.id !== routine.id && titleKey(other.title) === titleKey(routine.title));
  const mergedIds = same.map((other) => other.id);
  const days = [...new Set([...routine.days, ...same.flatMap((other) => other.days)])].sort((a, b) => a - b);
  const replaced = (other: Routine) => other.id === routine.id || mergedIds.includes(other.id);
  const first = routines.findIndex(replaced);
  const rest = routines.filter((other) => !replaced(other));
  const at = first < 0 ? rest.length : first;
  return { routines: [...rest.slice(0, at), { ...routine, days }, ...rest.slice(at)], mergedIds };
};

// 합쳐진 반복에서 나온 할 일을 남은 반복(routineId)에 잇고, 같은 반복이 목록에 여럿이면 하나만 남긴다.
// 계획표에 들어 있는 일(plannedIds)은 결과가 걸려 있어 지우지 않는다.
export const relinkTasks = (tasks: readonly Task[], mergedIds: readonly string[], routineId: string, plannedIds: ReadonlySet<string>): Task[] => {
  const linked = tasks.map((task) => (task.routineId !== undefined && mergedIds.includes(task.routineId) ? { ...task, routineId } : task));
  let kept = linked.some((task) => task.routineId === routineId && plannedIds.has(task.id));
  return linked.filter((task) => {
    if (task.routineId !== routineId || plannedIds.has(task.id)) return true;
    if (kept) return false;
    kept = true;
    return true;
  });
};
