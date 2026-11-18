import { t } from '@/i18n';
import { Pressable, StyleSheet } from 'react-native';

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

const styles = StyleSheet.create({
  row: { height: 64, flexDirection: 'row', alignItems: 'center', gap: 10 },
  pressed: { opacity: 0.5 },
  title: { flex: 1 },
});
