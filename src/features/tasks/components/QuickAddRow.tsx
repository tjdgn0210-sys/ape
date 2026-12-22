import { Pressable, ScrollView, StyleSheet } from 'react-native';

import { AppText, Icon } from '@/components/ui';
import { t } from '@/i18n';
import { formatDuration } from '@/lib/time';
import { layout, spacing } from '@/theme';

import type { QuickAddItem } from '../quickAdd';

type QuickAddRowProps = {
  items: readonly QuickAddItem[];
  onAdd: (item: QuickAddItem) => void;
  // 자주 한 일을 길게 누르면 이 줄에서 뺀다.
  onForget: (title: string) => void;
};

const keyOf = (item: QuickAddItem) =>
  item.kind === 'last' ? 'last' : item.kind === 'routine' ? `routine-${item.task.routineId ?? item.task.title}` : `often-${item.task.title}`;

// 입력 칸 바로 아래 한 줄: 누르면 바로 목록에 들어가는 것들(오늘 반복 할 일 · 지난 계획 · 자주 한 일). 옆으로 밀어서 더 본다.
// 글을 쓰는 동안에는 맞는 것만 남는다. 줄 높이는 그대로라 아래 내용이 오르내리지 않는다.
export const QuickAddRow = ({ items, onAdd, onForget }: QuickAddRowProps) => (
  <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={styles.root} contentContainerStyle={styles.content}>
    {items.map((item) => {
      const title = item.kind === 'last' ? null : item.task.title;
      return (
        <Pressable
          key={keyOf(item)}
          accessibilityRole="button"
          accessibilityLabel={item.kind === 'last' ? t('tasks.loadLastA11y', { count: item.tasks.length }) : t('tasks.addDueA11y', { title: item.task.title })}
          accessibilityHint={item.kind === 'frequent' ? t('tasks.forgetHint') : undefined}
          onPress={() => onAdd(item)}
          onLongPress={item.kind === 'frequent' && title !== null ? () => onForget(title) : undefined}
          style={({ pressed }) => [styles.item, pressed && styles.pressed]}
        >
          <Icon name="plus" size={10} color="textTertiary" />
          <AppText variant="body" color="textSecondary" numberOfLines={1} style={styles.label}>
            {item.kind === 'last' ? t('tasks.loadLast', { count: item.tasks.length }) : t('tasks.chip', { title: item.task.title, duration: formatDuration(item.task.minutes) })}
          </AppText>
          {item.kind === 'routine' ? <Icon name="repeat" size={14} color="textTertiary" /> : null}
        </Pressable>
      );
    })}
  </ScrollView>
);

const styles = StyleSheet.create({
  // 화면 끝까지 밀리게 좌우 여백을 뚫고, 첫 글자는 여백 선에 맞춘다.
  root: { height: layout.hitTarget, flexGrow: 0, marginHorizontal: -layout.screenMargin },
  content: { paddingHorizontal: layout.screenMargin, gap: 20 },
  item: { height: layout.hitTarget, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  label: { maxWidth: 220 },
  pressed: { opacity: 0.5 },
});
