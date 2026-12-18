import { Pressable, StyleSheet } from 'react-native';

import { AppText, Icon } from '@/components/ui';

// "다음 일정" 목록의 마지막 줄: + 할 일 추가. 목록 줄(TimelineRow)과 같은 높이이고 왼쪽 끝에 맞춘다.
// 위 줄의 왼쪽 칸 너비([다음] 표시, 시각)는 언어마다 달라서, 그 칸에 맞추지 않고 +와 글자를 붙여 둔다.
// 주 행동이 아니라서 글자는 회색으로 조용히 둔다.
export const AddTaskRow = ({ label, onPress }: { label: string; onPress: () => void }) => (
  <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
    <Icon name="plus" size={13} color="textTertiary" />
    <AppText variant="itemTitle" color="textTertiary" numberOfLines={1} style={styles.title}>
      {label}
    </AppText>
  </Pressable>
);

const styles = StyleSheet.create({
  row: { height: 52, flexDirection: 'row', alignItems: 'center', gap: 10 },
  title: { flex: 1 },
  pressed: { opacity: 0.5 },
});
