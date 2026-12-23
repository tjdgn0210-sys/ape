import { safeStorage } from '@/lib/safeStorage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { DEFAULT_DRAFT, type Task, type TaskDraft } from '@/features/tasks/types';

import type { CarriedTask } from './types';

// 마지막으로 시작한 계획의 모양(쓴 시간 길이 + 할 일 목록). 1단계의 [지난 계획 그대로]가 이것으로 시간과 할 일을 채운다.
// 계획을 [시작하기]할 때마다 덮어쓴다. 반복 연결(routineId)은 저장하지 않는다(반복 할 일은 하루에 한 번 알아서 들어오므로 겹치지 않게).
type LastPlan = {
  // 쓸 수 있는 시간의 길이(분). 시작 시각은 그날의 지금으로 새로 정한다.
  spanMin: number;
  tasks: TaskDraft[];
};

// 그날의 할 일 전부: 지금 목록 + 목록에서는 사라졌지만 바꾸기 전 계획에서 결과가 정해진 일(중요도는 남아 있지 않아 보통으로 둔다).
export const lastPlanTasksOf = (tasks: readonly Task[], carried: readonly CarriedTask[]): TaskDraft[] => {
  const listed = tasks.map(({ title, importance, minutes }) => ({ title, importance, minutes }));
  const ids = new Set(tasks.map((task) => task.id));
  const titles = new Set(tasks.map((task) => task.title));
  const gone = carried.filter((task) => !ids.has(task.taskId) && !titles.has(task.title));
  return [...listed, ...gone.map(({ title, minutes }) => ({ title, importance: DEFAULT_DRAFT.importance, minutes }))];
};

type LastPlanState = {
  lastPlan: LastPlan | null;
  save: (plan: LastPlan) => void;
  // 계획표 맨 뒤에 붙인 할 일도 기억한다(같은 제목이 있으면 그대로).
  append: (task: TaskDraft) => void;
  clear: () => void;
};

export const useLastPlanStore = create<LastPlanState>()(
  persist(
    (set) => ({
      lastPlan: null,
      save: (plan) => set({ lastPlan: plan.tasks.length > 0 && plan.spanMin > 0 ? plan : null }),
      append: ({ title, importance, minutes }) =>
        set(({ lastPlan }) =>
          lastPlan === null || lastPlan.tasks.some((task) => task.title === title)
            ? {}
            : { lastPlan: { ...lastPlan, tasks: [...lastPlan.tasks, { title, importance, minutes }] } },
        ),
      clear: () => set({ lastPlan: null }),
    }),
    {
      name: 'yuinwon.lastPlan',
      storage: createJSONStorage(() => safeStorage),
      partialize: (state) => ({ lastPlan: state.lastPlan }),
    },
  ),
);
