import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, Icon } from '@/components/ui';

// "다음 일정" 목록의 마지막 줄: [+] 할 일 추가. 목록 줄(TimelineRow)과 같은 높이·칸(시각 칸 52pt 자리에 +)이라 빈 자리 하나처럼 보인다.
// 주 행동이 아니라서 글자는 회색으로 조용히 둔다.
export const AddTaskRow = ({ label, onPress }: { label: string; onPress: () => void }) => (
  <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
    <View style={styles.mark}>
      <Icon name="plus" size={13} color="textTertiary" />
    </View>
    <AppText variant="itemTitle" color="textTertiary" numberOfLines={1} style={styles.title}>
      {label}
    </AppText>
  </Pressable>
);

const styles = StyleSheet.create({
  row: { height: 52, flexDirection: 'row', alignItems: 'center', gap: 14 },
  mark: { width: 52, justifyContent: 'center' },
  title: { flex: 1 },
  pressed: { opacity: 0.5 },
});
