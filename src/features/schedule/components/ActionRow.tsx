import { Pressable, StyleSheet } from 'react-native';

import { AppText, Icon } from '@/components/ui';
import type { IconName } from '@/components/ui/iconPaths';

type ActionRowProps = {
  label: string;
  icon?: IconName;
  onPress: () => void;
};

// 목록 사이에 놓는 글자 한 줄(할 일 추가, 계획 바꾸기). 목록 줄(TimelineRow)과 같은 높이이고 왼쪽 끝에 맞춘다.
// 주 행동은 카드 하나라서 회색으로 조용히 둔다.
export const ActionRow = ({ label, icon, onPress }: ActionRowProps) => (
  <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
    {icon === undefined ? null : <Icon name={icon} size={13} color="textSecondary" />}
    <AppText variant="body" color="textSecondary" numberOfLines={1} style={styles.label}>
      {label}
    </AppText>
  </Pressable>
);

const styles = StyleSheet.create({
  row: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 10 },
  label: { flex: 1 },
  pressed: { opacity: 0.5 },
});
