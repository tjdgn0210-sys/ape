import { useState } from 'react';

import { t } from '@/i18n';
import { AppText, ListRow } from '@/components/ui';
import { showConfirm } from '@/features/confirm/confirmStore';
import { useRoutineStore } from '@/features/routines/routineStore';
import { ALL_DAYS, describeDays, type Routine } from '@/features/routines/types';
import { TaskSheet } from '@/features/tasks/components/TaskSheet';
import { useTaskStore } from '@/features/tasks/taskStore';
import { DEFAULT_FORM, type TaskForm } from '@/features/tasks/types';
import { formatDuration } from '@/lib/time';

import { afterSheetClosed } from '../afterSheetClosed';
import { SettingsSection } from './SettingsSection';

// 반복 할 일: 한 줄에 하나. 누르면 고치거나 삭제하는 시트, 맨 끝 줄로 새로 만든다.
export const RoutineSection = () => {
  const routines = useRoutineStore((state) => state.routines);
  const removeRoutine = useRoutineStore((state) => state.removeRoutine);
  const addRoutine = useRoutineStore((state) => state.addRoutine);
  const updateRoutine = useRoutineStore((state) => state.updateRoutine);
  // editing: null = 새로 만들기. 닫히는 동안 내용이 바뀌지 않게 열림과 따로 둔다.
  const [sheet, setSheet] = useState<{ open: boolean; editing: Routine | null }>({ open: false, editing: null });
  const { open, editing } = sheet;

  const close = () => setSheet((prev) => ({ ...prev, open: false }));

  // 새 반복은 규칙만 만든다(오늘 요일이 들어 있으면 오늘 할 일 맨 아래에 회색으로 나오고, + 를 눌러 넣는다).
  // 고친 반복이면 목록에 있는 그 반복의 오늘 할 일도 같이 고친다.
  const save = ({ days, ...draft }: TaskForm) => {
    if (editing === null) {
      addRoutine(draft, days);
    } else {
      updateRoutine(editing.id, draft, days);
      const { tasks, updateTask } = useTaskStore.getState();
      tasks.filter((task) => task.routineId === editing.id).forEach((task) => updateTask(task.id, draft));
    }
    close();
  };

  const remove = (routine: Routine) => {
    close();
    afterSheetClosed(() =>
      showConfirm(t('settings.deleteRoutineTitle'), t('settings.deleteRoutineBody', { title: routine.title }), [
        { text: t('common.cancel'), style: 'cancel' },
        { text: t('common.delete'), style: 'destructive', onPress: () => removeRoutine(routine.id) },
      ]),
    );
  };

  return (
    <SettingsSection title={t('settings.routines')}>
      {routines.length === 0 ? (
        <AppText variant="subtitle" color="textSecondary">
          {t('settings.routinesEmpty')}
        </AppText>
      ) : null}
      {routines.map((routine) => (
        <ListRow
          key={routine.id}
          label={routine.title}
          value={t('settings.routineMeta', { days: describeDays(routine.days), duration: formatDuration(routine.minutes) })}
          chevron
          onPress={() => setSheet({ open: true, editing: routine })}
        />
      ))}
      <ListRow label={`+ ${t('settings.addRoutine')}`} accessibilityLabel={t('settings.addRoutine')} onPress={() => setSheet({ open: true, editing: null })} />

      <TaskSheet
        visible={open}
        initial={
          editing === null
            ? { ...DEFAULT_FORM, days: [...ALL_DAYS] }
            : { title: editing.title, importance: editing.importance, minutes: editing.minutes, days: editing.days }
        }
        isNew={editing === null}
        requireDays
        onClose={close}
        onDelete={editing === null ? undefined : () => remove(editing)}
        onSave={save}
      />
    </SettingsSection>
  );
};
