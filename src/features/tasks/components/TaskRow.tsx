import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, Icon } from '@/components/ui';
import { useRoutineStore } from '@/features/routines/routineStore';
import type { SettledMark } from '@/features/schedule/carryOver';
import { t } from '@/i18n';
import { formatDuration } from '@/lib/time';
import type { ColorToken } from '@/theme';

import { IMPORTANCE_LABEL, type Task } from '../types';

type RowContentProps = { title: string; value: string; titleColor: ColorToken; valueColor: ColorToken; icon: ReactNode };

// 왼쪽 여백 선에서 이름이 시작하고(표시 아이콘은 이름 뒤), 오른쪽 여백 선에 걸리는 시간이 끝난다.
const RowContent = ({ title, value, titleColor, valueColor, icon }: RowContentProps) => (
  <>
    <View style={styles.name}>
      <AppText variant="label" color={titleColor} numberOfLines={2} style={styles.title}>
        {title}
      </AppText>
      {icon}
    </View>
    <AppText variant="body" color={valueColor}>
      {value}
    </AppText>
  </>
);

type TaskRowProps = {
  task: Task;
  onPress: (task: Task) => void;
  onLongPress: (task: Task) => void;
};

// 할 일 이름과 걸리는 시간. 목록은 중요도 높은 순이라 위에 있을수록 중요하다.
// 중요도는 기본값(보통)이 아닐 때만 시간 앞에 붙인다("높음 · 30분").
export const TaskRow = ({ task, onPress, onLongPress }: TaskRowProps) => {
  const duration = formatDuration(task.minutes);
  // 설정에서 이미 지운 반복이면 반복 표시를 하지 않는다.
  const repeats = useRoutineStore((state) => state.routines.some((routine) => routine.id === task.routineId));
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('taskRow.a11y', { title: task.title, repeat: repeats ? t('taskRow.repeat') : '', importance: IMPORTANCE_LABEL[task.importance], duration })}
      accessibilityHint={t('taskRow.hint')}
      onPress={() => onPress(task)}
      onLongPress={() => onLongPress(task)}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <RowContent
        title={task.title}
        value={task.importance === 'medium' ? duration : `${IMPORTANCE_LABEL[task.importance]} · ${duration}`}
        titleColor="ink"
        valueColor="textSecondary"
        icon={repeats ? <Icon name="repeat" size={15} color="textTertiary" /> : null}
      />
    </Pressable>
  );
};

const MARK_KEY = { started: 'day.statusDone', late: 'schedule.lateMark', missed: 'schedule.missedMark', passed: 'tasks.timePassed' } as const;

// 오늘 결과가 정해진 일: 흐린 글자. 제때 시작했으면 초록 체크, 늦게 시작·놓침은 시간 앞에 적고, "시작 시간 지남"은 길어서 시간 없이 적는다(320 폭에서 제목이 가려진다).
// 새 계획에 다시 들어가지 않으므로 누를 수 없다.
export const StartedTaskRow = ({ task, mark }: { task: Task; mark: SettledMark }) => (
  <View style={styles.row} accessible accessibilityLabel={t('day.taskA11y', { title: task.title, status: t(MARK_KEY[mark]) })}>
    <RowContent
      title={task.title}
      value={mark === 'started' ? formatDuration(task.minutes) : mark === 'passed' ? t(MARK_KEY[mark]) : `${t(MARK_KEY[mark])} · ${formatDuration(task.minutes)}`}
      titleColor="textTertiary"
      valueColor="textTertiary"
      icon={mark === 'started' ? <Icon name="checkmark" size={16} color="doneText" /> : null}
    />
  </View>
);

const styles = StyleSheet.create({
  row: { minHeight: 52, paddingVertical: 4, flexDirection: 'row', alignItems: 'center', gap: 12 },
  name: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6 },
  title: { flexShrink: 1 },
  pressed: { opacity: 0.5 },
});
