import { useCallback, useState } from 'react';

import { showConfirm } from '@/features/confirm/confirmStore';
import { useRoutineStore } from '@/features/routines/routineStore';
import { afterSheetClosed } from '@/features/settings/afterSheetClosed';
import { t } from '@/i18n';

import { useTaskStore } from './taskStore';
import { DEFAULT_FORM, type Task, type TaskForm } from './types';

type SheetState = { open: boolean; editingId: string | null; initial: TaskForm };

const CLOSED: SheetState = { open: false, editingId: null, initial: DEFAULT_FORM };

// 할 일 고치기(시트)와 지우기
export const useTaskEdit = () => {
  const tasks = useTaskStore((state) => state.tasks);
  const updateTask = useTaskStore((state) => state.updateTask);
  const removeTask = useTaskStore((state) => state.removeTask);
  const routines = useRoutineStore((state) => state.routines);
  const addRoutine = useRoutineStore((state) => state.addRoutine);
  const updateRoutine = useRoutineStore((state) => state.updateRoutine);
  const removeRoutine = useRoutineStore((state) => state.removeRoutine);

  const [sheet, setSheet] = useState<SheetState>(CLOSED);
  const closeSheet = useCallback(() => setSheet((prev) => ({ ...prev, open: false })), []);
  const openEdit = useCallback(
    (task: Task) => {
      const days = routines.find((routine) => routine.id === task.routineId)?.days ?? [];
      setSheet({ open: true, editingId: task.id, initial: { title: task.title, importance: task.importance, minutes: task.minutes, days } });
    },
    [routines],
  );
  const saveEdit = useCallback(
    ({ days, ...draft }: TaskForm) => {
      if (sheet.editingId === null) return;
      const current = tasks.find((task) => task.id === sheet.editingId)?.routineId;
      if (days.length === 0) {
        if (current !== undefined) removeRoutine(current);
        updateTask(sheet.editingId, draft, null);
      } else if (current !== undefined) {
        updateRoutine(current, draft, days);
        updateTask(sheet.editingId, draft);
      } else {
        updateTask(sheet.editingId, draft, addRoutine(draft, days));
      }
      closeSheet();
    },
    [sheet.editingId, tasks, updateTask, addRoutine, updateRoutine, removeRoutine, closeSheet],
  );
  const confirmRemove = useCallback(
    (task: Task) => {
      // 지우는 건 오늘 목록의 이 할 일뿐이고, 반복 자체는 설정에서 지운다.
      showConfirm(t('tasks.deleteTitle'), task.title, [
        { text: t('common.cancel'), style: 'cancel' },
        { text: t('common.delete'), style: 'destructive', onPress: () => removeTask(task.id) },
      ]);
    },
    [removeTask],
  );
  // 시트의 빨간 [삭제]: 시트가 다 닫힌 뒤 길게 눌렀을 때와 같은 확인창을 띄운다.
  const deleteEditing = useCallback(() => {
    const task = tasks.find((item) => item.id === sheet.editingId);
    closeSheet();
    if (task !== undefined) afterSheetClosed(() => confirmRemove(task));
  }, [tasks, sheet.editingId, closeSheet, confirmRemove]);
  // 전체 지우기: 한 번 더 확인하고 목록을 비운다(반복 할 일은 빠른 추가 줄에 남는다).
  const confirmClearAll = useCallback(() => {
    showConfirm(t('tasks.clearAllTitle'), t('tasks.clearAllBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('tasks.clearAll'), style: 'destructive', onPress: () => useTaskStore.getState().replaceAll([]) },
    ]);
  }, []);

  return { sheet, closeSheet, openEdit, saveEdit, confirmRemove, deleteEditing, confirmClearAll };
};
