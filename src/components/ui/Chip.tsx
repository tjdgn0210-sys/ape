import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { layout, useColors } from '@/theme';

import { AppText } from './AppText';

type ChipProps = {
  label: string;
  // 있으면 켜고 끄는 칩(요일처럼 여러 개 고르기), 없으면 누르면 바로 되는 칩(자주 한 일).
  selected?: boolean;
  onPress?: () => void;
  onLongPress?: () => void;
  // fill: 부모 가로폭을 균등 분할. auto: 글자 크기에 맞춤.
  width?: 'fill' | 'auto';
  // compact: 글자를 한 단계 작게
  compact?: boolean;
  // "월"처럼 짧은 글자를 "월요일"로 읽어 줄 때
  accessibilityLabel?: string;
  // 길게 누르기처럼 보이지 않는 동작 설명
  accessibilityHint?: string;
  style?: StyleProp<ViewStyle>;
};

// 상자 없이 글자만. 고른 것은 SegmentedControl과 같은 모양(진한 글자 + 짧은 밑줄)이다.
export const Chip = ({ label, selected, onPress, onLongPress, width = 'auto', compact = false, accessibilityLabel, accessibilityHint, style }: ChipProps) => {
  const colors = useColors();
  const toggles = selected !== undefined;
  return (
    <Pressable
      accessibilityRole={toggles ? 'checkbox' : 'button'}
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={accessibilityHint}
      accessibilityState={toggles ? { checked: selected } : undefined}
      onPress={onPress}
      onLongPress={onLongPress}
      style={({ pressed }) => [styles.root, width === 'fill' ? styles.fill : styles.auto, pressed && styles.pressed, style]}
    >
      <AppText variant={compact ? 'subtitle' : 'body'} color={toggles && !selected ? 'textTertiary' : 'ink'} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.65}>
        {label}
      </AppText>
      {toggles ? <View style={[styles.underline, { backgroundColor: selected ? colors.ink : 'transparent' }]} /> : null}
    </Pressable>
  );
};

const styles = StyleSheet.create({
  root: { minHeight: layout.chipHeight, alignItems: 'center', justifyContent: 'center' },
  fill: { flex: 1 },
  auto: { paddingHorizontal: 10 },
  underline: { marginTop: 4, width: 18, height: 2.5, borderRadius: 2 },
  pressed: { opacity: 0.5 },
});
