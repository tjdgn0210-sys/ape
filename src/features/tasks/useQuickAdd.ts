import { useCallback, useMemo, useRef } from 'react';

import { showConfirm } from '@/features/confirm/confirmStore';
import { useFrequentStore } from '@/features/frequent/frequentStore';
import { useRoutineStore } from '@/features/routines/routineStore';
import { useLastPlanStore } from '@/features/schedule/lastPlanStore';
import { t } from '@/i18n';

import { quickAddItems, type QuickAddItem } from './quickAdd';
import { dueRoutineTasks } from './rollover';
import { useTaskStore } from './taskStore';

// 넣고 나면 뒤의 것이 그 자리로 당겨진다. 두 번 누르면 옆의 일까지 들어가서, 바로 뒤의 누름은 무시한다(Estimate).
const IGNORE_TAP_MS = 300;

// 빠른 추가 한 줄: 오늘 반복 할 일 · 지난 계획 · 자주 한 일
export const useQuickAdd = ({ now, text, resetDraft }: { now: Date; text: string; resetDraft: () => void }) => {
  const tasks = useTaskStore((state) => state.tasks);
  const addTask = useTaskStore((state) => state.addTask);
  const addMany = useTaskStore((state) => state.addMany);
  const routines = useRoutineStore((state) => state.routines);
  const frequent = useFrequentStore((state) => state.items);
  const recordFrequent = useFrequentStore((state) => state.record);
  const forgetFrequent = useFrequentStore((state) => state.forget);
  const lastPlan = useLastPlanStore((state) => state.lastPlan);

  const quickItems = useCallback(
    (query: string) =>
      quickAddItems({
        due: dueRoutineTasks(routines, tasks, now.getDay()),
        lastPlan: lastPlan?.tasks ?? [],
        frequent,
        listedTitles: tasks.map((task) => task.title),
        query,
      }),
    [routines, tasks, now, lastPlan, frequent],
  );
  // 글과 맞는 것이 없어도 줄 자리는 남겨 둔다(쓰는 동안 아래 내용이 오르내리지 않게).
  const hasQuickRow = useMemo(() => quickItems('').length > 0, [quickItems]);
  const shownQuickItems = useMemo(() => quickItems(text), [quickItems, text]);
  const addedAt = useRef(0);
  const addQuick = useCallback(
    (item: QuickAddItem) => {
      const pressedAt = Date.now();
      if (Math.abs(pressedAt - addedAt.current) < IGNORE_TAP_MS) return;
      addedAt.current = pressedAt;
      if (item.kind === 'last') addMany(item.tasks);
      else if (item.kind === 'routine') addMany([item.task]);
      else {
        const { title, importance: level, minutes: length } = item.task;
        addTask({ title, importance: level, minutes: length });
        recordFrequent({ title, importance: level, minutes: length });
      }
      // 쓰던 글은 이걸 찾으려던 것이므로 비운다.
      resetDraft();
    },
    [addMany, addTask, recordFrequent, resetDraft],
  );
  const confirmForget = useCallback(
    (title: string) => {
      showConfirm(t('tasks.forgetTitle'), title, [
        { text: t('common.cancel'), style: 'cancel' },
        { text: t('tasks.forgetConfirm'), style: 'destructive', onPress: () => forgetFrequent(title) },
      ]);
    },
    [forgetFrequent],
  );

  return { hasQuickRow, shownQuickItems, addQuick, confirmForget };
};
