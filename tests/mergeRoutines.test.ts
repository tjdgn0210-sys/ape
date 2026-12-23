import { beforeEach, describe, expect, it } from 'vitest';

import { addDueRoutinesOnce } from '@/features/routines/dailyRoutines';
import { useRoutineStore } from '@/features/routines/routineStore';
import { addDailyTask, saveRoutine } from '@/features/routines/saveRoutine';
import { usePlanStore } from '@/features/schedule/planStore';
import { resetAll } from '@/features/settings/resetAll';
import { useTaskStore } from '@/features/tasks/taskStore';
import type { TaskDraft } from '@/features/tasks/types';

import { planOf, taskItem } from './helpers';

const draft = (title: string, minutes = 30): TaskDraft => ({ title, importance: 'medium', minutes });
const routines = () => useRoutineStore.getState().routines;
const tasks = () => useTaskStore.getState().tasks;
const TODAY = '2026-10-23';

beforeEach(() => resetAll());

describe('제목이 같은 반복 할 일은 하나로 합친다', () => {
  it('새로 만들면 요일을 더하고 시간은 새 것을 쓴다(띄어쓰기·대소문자 차이는 같은 제목)', () => {
    saveRoutine(null, draft('Run', 30), [1, 3]);
    saveRoutine(null, draft('독서'), [1]);
    saveRoutine(null, draft(' run ', 50), [2, 3]);
    expect(routines().map(({ minutes, days }) => ({ minutes, days }))).toEqual([
      { minutes: 50, days: [1, 2, 3] },
      { minutes: 30, days: [1] },
    ]);
  });

  it('제목을 다른 반복과 같게 고치면 합치고, 목록에도 하나만 남긴다', () => {
    const run = saveRoutine(null, draft('운동'), [1]);
    const walk = saveRoutine(null, draft('걷기'), [2]);
    useTaskStore.getState().addTask(draft('운동'), run);
    useTaskStore.getState().addTask(draft('걷기'), walk);
    saveRoutine(walk, draft('운동', 20), [2]);
    expect(routines()).toEqual([{ id: walk, ...draft('운동', 20), days: [1, 2] }]);
    expect(tasks()).toHaveLength(1);
    expect(tasks()[0]).toMatchObject({ title: '운동', minutes: 20, routineId: walk });
  });

  it('계획표에 들어 있는 할 일은 합칠 때 지우지 않는다', () => {
    useRoutineStore.setState({ lastAddedOn: null, routines: [{ id: 'r1', ...draft('운동'), days: [5] }, { id: 'r2', ...draft('운동', 40), days: [5] }] });
    useTaskStore.setState({ tasks: [{ id: 'a', ...draft('운동'), routineId: 'r1' }, { id: 'b', ...draft('운동'), routineId: 'r2' }] });
    usePlanStore.getState().setPlan(planOf([taskItem('a', 600, 630), taskItem('b', 640, 670)]));
    addDueRoutinesOnce(TODAY);
    expect(tasks().map((item) => [item.id, item.routineId])).toEqual([['a', 'r2'], ['b', 'r2']]);
  });

  it('예전에 겹쳐 저장된 반복은 하루 한 번 넣을 때 합쳐서 하나만 넣는다', () => {
    useRoutineStore.setState({ lastAddedOn: null, routines: [{ id: 'r1', ...draft('운동'), days: [5] }, { id: 'r2', ...draft('운동', 40), days: [5, 6] }] });
    addDueRoutinesOnce(TODAY);
    expect(routines()).toEqual([{ id: 'r2', ...draft('운동', 40), days: [5, 6] }]);
    expect(tasks().map((item) => item.minutes)).toEqual([40]);
  });

  it('매일 반복을 켜고 같은 제목을 또 넣으면 목록의 것을 고치고, 이미 시작했으면 새로 넣는다', () => {
    addDailyTask(draft('운동'), TODAY);
    addDailyTask(draft('운동', 45), TODAY);
    expect(tasks().map((item) => item.minutes)).toEqual([45]);
    const id = tasks()[0]?.id ?? '';
    usePlanStore.getState().setPlan(planOf([taskItem(id, 600, 645)], { completedTaskIds: [id] }));
    addDailyTask(draft('운동', 45), TODAY);
    expect(tasks()).toHaveLength(2);
  });
});
