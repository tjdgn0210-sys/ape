import { useCallback, useState } from 'react';

import { showConfirm } from '@/features/confirm/confirmStore';
import { useRoutineStore } from '@/features/routines/routineStore';
import { afterSheetClosed } from '@/features/settings/afterSheetClosed';
import { t } from '@/i18n';

import { useTaskStore } from './taskStore';
import { DEFAULT_FORM, type Task, type TaskForm } from './types';

// repeats: 반복 할 일에서 온 것인지(시트에 "오늘 것만 바뀌어요"를 보인다)
type SheetState = { open: boolean; editingId: string | null; initial: TaskForm; repeats: boolean };

const CLOSED: SheetState = { open: false, editingId: null, initial: DEFAULT_FORM, repeats: false };

const isRepeating = (task: Task) => useRoutineStore.getState().routines.some((routine) => routine.id === task.routineId);

// 할 일 고치기(시트)와 지우기
export const useTaskEdit = () => {
  const tasks = useTaskStore((state) => state.tasks);
  const updateTask = useTaskStore((state) => state.updateTask);
  const removeTask = useTaskStore((state) => state.removeTask);
  const routines = useRoutineStore((state) => state.routines);

  const [sheet, setSheet] = useState<SheetState>(CLOSED);
  const closeSheet = useCallback(() => setSheet((prev) => ({ ...prev, open: false })), []);
  const openEdit = useCallback(
    (task: Task) =>
      setSheet({
        open: true,
        editingId: task.id,
        initial: { ...DEFAULT_FORM, title: task.title, importance: task.importance, minutes: task.minutes },
        repeats: isRepeating(task),
      }),
    [],
  );
  // 고치는 건 오늘 목록의 이 할 일뿐이다(지우기와 같다). 반복 규칙은 설정의 반복 할 일에서만 고친다.
  const saveEdit = useCallback(
    ({ title, importance, minutes }: TaskForm) => {
      if (sheet.editingId === null) return;
      const routineId = tasks.find((task) => task.id === sheet.editingId)?.routineId;
      // 설정에서 이미 지운 반복이면 연결도 뗀다(반복 표시가 남지 않게).
      const linked = routines.some((routine) => routine.id === routineId);
      updateTask(sheet.editingId, { title, importance, minutes }, linked ? undefined : null);
      closeSheet();
    },
    [sheet.editingId, tasks, routines, updateTask, closeSheet],
  );
  const confirmRemove = useCallback(
    (task: Task) => {
      // 지우는 건 오늘 목록의 이 할 일뿐이고, 반복 자체는 설정에서 지운다. 다음 날 또 나와서 놀라지 않게 알려 준다.
      showConfirm(t('tasks.deleteTitle'), isRepeating(task) ? t('tasks.deleteRepeatBody', { title: task.title }) : task.title, [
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
