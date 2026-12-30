import { Pressable, StyleSheet, View, type AccessibilityRole, type AccessibilityState, type StyleProp, type TextStyle } from 'react-native';

import { spacing } from '@/theme';

import { AppText } from './AppText';
import { Icon } from './Icon';

type ListRowProps = {
  label: string;
  // 오른쪽 끝의 지금 값("오전 9:00", "꺼짐")
  value?: string;
  // 누르면 시트나 다른 화면이 열리는 줄에만 ›
  chevron?: boolean;
  // danger: 되돌릴 수 없는 일(빨간 글자)
  tone?: 'default' | 'danger';
  // 없으면 누를 수 없는 줄(항상 켜진 알림처럼 보여 주기만 할 때)
  onPress?: () => void;
  accessibilityLabel?: string;
  // 누르면 바로 켜지고 꺼지는 줄: 지금 상태. "스위치"로 읽어 준다.
  checked?: boolean;
  // 여럿 중 하나를 고르는 줄(시트): 고른 줄에만 체크가 붙는다.
  selected?: boolean;
  labelStyle?: StyleProp<TextStyle>;
};

const roleOf = (checked: boolean | undefined, selected: boolean | undefined): AccessibilityRole =>
  checked !== undefined ? 'switch' : selected !== undefined ? 'radio' : 'button';

const stateOf = (checked: boolean | undefined, selected: boolean | undefined): AccessibilityState | undefined =>
  checked !== undefined ? { checked } : selected !== undefined ? { checked: selected, selected } : undefined;

// 목록 한 줄은 앱 전체에 이 모양뿐: 왼쪽 이름, 오른쪽 값, 필요하면 ›. 상자·구분선 없이 줄 높이로만 나눈다.
export const ListRow = ({ label, value, chevron = false, tone = 'default', onPress, accessibilityLabel, checked, selected, labelStyle }: ListRowProps) => {
  // 스위치는 상태를 따로 읽어 주므로 이름만, 나머지는 "이름, 값"으로 읽는다.
  const spoken = accessibilityLabel ?? (value === undefined || checked !== undefined ? label : `${label}, ${value}`);
  const content = (
    <>
      <AppText variant="body" color={tone === 'danger' ? 'danger' : selected === false ? 'textSecondary' : 'ink'} numberOfLines={3} style={[styles.label, labelStyle]}>
        {label}
      </AppText>
      {value !== undefined ? (
        <AppText variant="body" color="textSecondary" numberOfLines={3} style={styles.value}>
          {value}
        </AppText>
      ) : null}
      {/* 이름과 값이 길어도 화살표는 눌려 작아지지 않는다. */}
      {chevron ? (
        <View style={styles.chevron}>
          <Icon name="chevronRight" size={11} color="textTertiary" />
        </View>
      ) : null}
      {selected === true ? <Icon name="checkmark" size={20} color="ink" /> : null}
    </>
  );

  if (onPress === undefined) {
    return (
      <View accessible accessibilityLabel={spoken} style={styles.root}>
        {content}
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole={roleOf(checked, selected)}
      accessibilityLabel={spoken}
      accessibilityState={stateOf(checked, selected)}
      onPress={onPress}
      style={({ pressed }) => [styles.root, pressed && styles.pressed]}
    >
      {content}
    </Pressable>
  );
};

const styles = StyleSheet.create({
  root: { minHeight: 52, paddingVertical: spacing.xs, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  label: { flexGrow: 1, flexShrink: 1 },
  // 자리가 모자라면 이름이 여러 줄로 내려가고, 값은 줄지 않는다("오전 9:00"이 꺾이지 않게).
  value: { flexShrink: 0, maxWidth: '55%', textAlign: 'right' },
  chevron: { flexShrink: 0 },
  pressed: { opacity: 0.5 },
});
