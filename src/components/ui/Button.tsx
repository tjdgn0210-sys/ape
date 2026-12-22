import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { layout, radii, spacing, useColors, type ColorToken } from '@/theme';

import { AppText } from './AppText';
import { Icon } from './Icon';
import type { IconName } from './iconPaths';

// primary: 검은 면. 한 화면에 하나(그 화면에서 할 일).
// text: 글자만. 그만두거나 돌아가는 보조 행동.
// dangerText: 빨간 글자. 지우기·초기화.
export type ButtonKind = 'primary' | 'text' | 'dangerText';

const TEXT_COLOR: Record<ButtonKind, ColorToken> = { primary: 'onInk', text: 'ink', dangerText: 'danger' };

type ButtonProps = {
  label: string;
  onPress?: () => void;
  kind?: ButtonKind;
  disabled?: boolean;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
  // 글자 앞에 붙는 아이콘(사용자 요청: 아이콘 중심)
  icon?: IconName;
};

export const Button = ({ label, onPress, kind = 'primary', disabled = false, accessibilityLabel, style, icon }: ButtonProps) => {
  const colors = useColors();
  const color = TEXT_COLOR[kind];
  const filled = kind === 'primary';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.root,
        filled ? [styles.filled, { backgroundColor: colors.ink }] : styles.text,
        pressed && (filled ? styles.pressedFilled : styles.pressedText),
        disabled && styles.disabled,
        style,
      ]}
    >
      <View style={styles.content}>
        {icon !== undefined ? <Icon name={icon} size={filled ? 18 : 16} color={color} /> : null}
        <AppText variant={filled ? 'button' : 'body'} color={color} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={FIT_SCALE} style={styles.label}>
          {label}
        </AppText>
      </View>
    </Pressable>
  );
};

// 버튼 글자는 항상 한 줄. 좁은 화면에서 긴 말(예: 일본어 "キャンセル")은 두 줄로 꺾이는 대신 이 비율까지 작아진다(앱 전용, Estimate).
const FIT_SCALE = 0.65;

const styles = StyleSheet.create({
  root: { alignItems: 'center', justifyContent: 'center' },
  filled: { height: layout.controlHeight, borderRadius: radii.button, paddingHorizontal: spacing.md },
  // 높이를 못 박지 않아서 검은 버튼과 나란히 두면 같은 높이로 늘어난다.
  text: { minHeight: layout.hitTarget, paddingHorizontal: spacing.xs },
  content: { maxWidth: '100%', flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  label: { flexShrink: 1 },
  pressedFilled: { transform: [{ scale: 0.98 }] },
  pressedText: { opacity: 0.5 },
  // 비활성 상태는 디자인에 없다(Estimate).
  disabled: { opacity: 0.3 },
});
