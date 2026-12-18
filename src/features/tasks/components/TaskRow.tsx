import { t } from '@/i18n';
import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, Icon } from '@/components/ui';
import { formatDuration } from '@/lib/time';

import { IMPORTANCE_LABEL, type Task } from '../types';

type TaskRowProps = {
  task: Task;
  onPress: (task: Task) => void;
  onLongPress: (task: Task) => void;
};

// 할 일 이름(크고 진하게)과 걸리는 시간(작고 회색)만. 목록은 중요도 높은 순이라 위에 있을수록 중요하다.
export const TaskRow = ({ task, onPress, onLongPress }: TaskRowProps) => (
  <Pressable
    accessibilityRole="button"
    accessibilityLabel={t('taskRow.a11y', { title: task.title, repeat: task.routineId ? t('taskRow.repeat') : '', importance: IMPORTANCE_LABEL[task.importance], duration: t('fmt.min', { n: task.minutes }) })}
    accessibilityHint={t('taskRow.hint')}
    onPress={() => onPress(task)}
    onLongPress={() => onLongPress(task)}
    style={({ pressed }) => [styles.row, pressed && styles.pressed]}
  >
    <AppText variant="title" numberOfLines={1} style={styles.title}>
      {task.title}
    </AppText>
    {task.routineId ? <Icon name="repeat" size={15} color="textMuted" /> : null}
    <AppText variant="body" color="textTertiary">
      {formatDuration(task.minutes)}
    </AppText>
  </Pressable>
);

// 오늘 이미 제때 시작한 일: 초록 체크 + 흐린 글자. 성공으로 정해져 새 계획에 다시 들어가지 않으므로 누를 수 없다.
// (자리·크기는 아래쪽 회색 반복 할 일 줄과 같다.)
export const StartedTaskRow = ({ task }: { task: Task }) => (
  <View style={styles.row} accessible accessibilityLabel={t('day.taskA11y', { title: task.title, status: t('day.statusDone') })}>
    <Icon name="checkmark" size={16} color="doneText" />
    <AppText variant="title" color="textMuted" numberOfLines={1} style={styles.title}>
      {task.title}
    </AppText>
    <AppText variant="body" color="textMuted">
      {formatDuration(task.minutes)}
    </AppText>
  </View>
);

const styles = StyleSheet.create({
  row: { height: 64, flexDirection: 'row', alignItems: 'center', gap: 10 },
  pressed: { opacity: 0.5 },
  title: { flex: 1 },
});
