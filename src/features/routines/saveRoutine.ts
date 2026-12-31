import { settledMarksOf, settledTodayIds } from '@/features/schedule/carryOver';
import { usePlanStore } from '@/features/schedule/planStore';
import { useTaskStore } from '@/features/tasks/taskStore';
import type { TaskDraft } from '@/features/tasks/types';
import { createId } from '@/lib/id';
import { dateKeyOf, secondOfDayOf } from '@/lib/time';

import { putRoutine, relinkTasks, titleKey } from './mergeRoutines';
import { useRoutineStore } from './routineStore';
import { ALL_DAYS, type Routine } from './types';

const relink = (mergedIds: readonly string[], routineId: string) => {
  if (mergedIds.length === 0) return;
  const plan = usePlanStore.getState().plan;
  const plannedIds = new Set([
    ...(plan?.items ?? []).flatMap((item) => (item.kind === 'task' ? [item.taskId] : [])),
    ...(plan?.carried ?? []).map((task) => task.taskId),
  ]);
  const { tasks, replaceAll } = useTaskStore.getState();
  replaceAll(relinkTasks(tasks, mergedIds, routineId, plannedIds));
};

// 반복 할 일을 저장한다(id가 null이면 새로 만들기). 제목이 같은 반복은 하나로 합치고, 목록에 있는 그 반복의 할 일도 같이 고친다.
// 오늘 이미 시작한 일([늦었어도 시작] 포함)은 그대로 둔다(사용자 결정 2026-12-31).
export const saveRoutine = (id: string | null, draft: TaskDraft, days: readonly number[]): string => {
  const routineId = id ?? createId();
  const { routines, setRoutines } = useRoutineStore.getState();
  const result = putRoutine(routines, { ...draft, id: routineId, days: [...days] });
  setRoutines(result.routines);
  relink(result.mergedIds, routineId);
  const { tasks, updateTask } = useTaskStore.getState();
  const now = new Date();
  const marks = settledMarksOf(usePlanStore.getState().plan, dateKeyOf(now), secondOfDayOf(now));
  const isStarted = (id: string) => marks.get(id) === 'started' || marks.get(id) === 'late';
  tasks.filter((task) => task.routineId === routineId && !isStarted(task.id)).forEach((task) => updateTask(task.id, draft));
  return routineId;
};

// 할 일 화면에서 "매일 반복"을 켜고 넣을 때. 같은 반복의 할 일이 아직 시작 시각 전으로 목록에 있으면 그것을 고치고 또 넣지 않는다.
// 반복 없이 먼저 적어 둔 같은 이름의 할 일도 마찬가지다(반복으로 바꾸려고 다시 적은 것이라 둘로 남지 않게 잇는다).
export const addDailyTask = (draft: TaskDraft, todayKey: string) => {
  const routineId = saveRoutine(null, draft, ALL_DAYS);
  const { tasks, addTask, updateTask } = useTaskStore.getState();
  const settled = settledTodayIds(usePlanStore.getState().plan, todayKey, secondOfDayOf(new Date()));
  const open = tasks.filter((task) => !settled.has(task.id));
  if (open.some((task) => task.routineId === routineId)) return;
  const twin = open.find((task) => task.routineId === undefined && titleKey(task.title) === titleKey(draft.title));
  if (twin === undefined) addTask(draft, routineId);
  else updateTask(twin.id, draft, routineId);
};

// 예전 버전에서 이미 겹쳐 저장된 반복을 합친다(나중에 만든 것의 중요도·시간을 쓴다).
export const mergeSavedRoutines = () => {
  const { routines, setRoutines } = useRoutineStore.getState();
  let merged: Routine[] = [];
  const links: { mergedIds: string[]; routineId: string }[] = [];
  for (const routine of routines) {
    const result = putRoutine(merged, routine);
    merged = result.routines;
    if (result.mergedIds.length > 0) links.push({ mergedIds: result.mergedIds, routineId: routine.id });
  }
  if (links.length === 0) return;
  setRoutines(merged);
  links.forEach(({ mergedIds, routineId }) => relink(mergedIds, routineId));
};
