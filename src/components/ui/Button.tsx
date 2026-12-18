import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { layout, radii, useColors } from '@/theme';

import { AppText } from './AppText';
import { Icon } from './Icon';
import type { IconName } from './iconPaths';

type ButtonProps = {
  label: string;
  onPress?: () => void;
  // danger: 빨간 버튼(초기화처럼 되돌릴 수 없는 동작)
  // outline: 투명 바탕 + 얇은 테두리(주 행동보다 약해야 하는 보조 버튼)
  variant?: 'primary' | 'secondary' | 'danger' | 'gray' | 'outline';
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
  // 글자 앞에 붙는 아이콘(사용자 요청: 아이콘 중심)
  icon?: IconName;
};

export const Button = ({ label, onPress, variant = 'primary', disabled = false, style, icon }: ButtonProps) => {
  const colors = useColors();
  // 채운 면은 주 행동(primary)과 위험(danger) 버튼뿐. 보조 버튼은 글자만(리디자인: 상자 없애기).
  const background = variant === 'primary' ? colors.ink : variant === 'danger' ? colors.danger : variant === 'gray' ? colors.surface : 'transparent';
  const textColor = variant === 'primary' ? 'onInk' : variant === 'danger' ? 'onDanger' : variant === 'gray' || variant === 'outline' ? 'textSecondary' : 'ink';

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.root,
        { backgroundColor: background },
        variant === 'outline' && { borderWidth: 1.5, borderColor: colors.lineStrong },
        pressed && styles.pressed,
        disabled && styles.disabled,
        style,
      ]}
    >
      {icon !== undefined ? (
        <View style={styles.content}>
          <Icon name={icon} size={20} color={textColor} />
          <AppText variant="button" color={textColor} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={FIT_SCALE} style={styles.label}>
            {label}
          </AppText>
        </View>
      ) : (
        <AppText variant="button" color={textColor} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={FIT_SCALE} style={styles.single}>
          {label}
        </AppText>
      )}
    </Pressable>
  );
};

// 버튼 글자는 항상 한 줄. 좁은 화면에서 긴 말(예: 일본어 "キャンセル")은 두 줄로 꺾이는 대신 이 비율까지 작아진다(앱 전용, Estimate).
const FIT_SCALE = 0.75;

const styles = StyleSheet.create({
  root: {
    height: layout.controlHeight,
    borderRadius: radii.button,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  label: { flexShrink: 1 },
  single: { maxWidth: '100%' },
  pressed: { transform: [{ scale: 0.98 }] },
  // 비활성 상태는 디자인에 없다(Estimate).
  disabled: { opacity: 0.3 },
});
