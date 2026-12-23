import { dueRoutineTasks } from '@/features/tasks/rollover';
import { useTaskStore } from '@/features/tasks/taskStore';

import { useRoutineStore } from './routineStore';
import { mergeSavedRoutines } from './saveRoutine';

// AUTO-01(사용자 승인): 오늘 요일의 반복 할 일을 하루에 한 번 자동으로 오늘 할 일 목록에 넣는다.
// - 하루에 한 번만(routineStore.lastAddedOn). 그래서 오늘 사용자가 지운 반복 할 일은 다시 넣지 않는다
//   (지운 뒤에는 할 일 화면의 빠른 추가 줄에서 직접 다시 넣을 수 있다).
// - 목록에 같은 반복 할 일이 이미 있으면(어제 못 한 것 등) 또 넣지 않는다(dueRoutineTasks).
// - 지난 날 계획을 정리한 "뒤에" 불러야 한다. 먼저 부르면 어제 시작해서 곧 지워질 반복 할 일이 남아 있어 오늘 것이 빠진다.
export const addDueRoutinesOnce = (todayKey: string) => {
  if (useRoutineStore.getState().lastAddedOn === todayKey) return;
  mergeSavedRoutines();
  const { routines, markAdded } = useRoutineStore.getState();
  const [year = 0, month = 1, day = 1] = todayKey.split('-').map(Number);
  const weekday = new Date(year, month - 1, day).getDay();
  const due = dueRoutineTasks(routines, useTaskStore.getState().tasks, weekday);
  if (due.length > 0) useTaskStore.getState().addMany(due);
  markAdded(todayKey);
};
