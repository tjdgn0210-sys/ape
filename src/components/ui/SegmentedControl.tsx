import { Pressable, StyleSheet, View } from 'react-native';

import { layout, useColors } from '@/theme';

import { AppText } from './AppText';

type SegmentedControlProps<T extends string> = {
  options: readonly { value: T; label: string; accessibilityLabel?: string }[];
  value: T;
  onChange: (value: T) => void;
  // 무엇을 고르는지("중요도"). 묶음 이름은 읽어 주지 않는 기기가 있어서 칸마다 앞에 붙여 읽는다.
  accessibilityLabel: string;
  // 자리가 좁은 곳: 칸을 똑같이 나누지 않고 글자 길이에 맞춰 나눈다("High | Normal | Low"에서 가운데가 잘리지 않게).
  fitContent?: boolean;
};

// 2~3개 중 하나 고르기는 앱 전체에 이 모양뿐: 글자만 나란히, 고른 것은 진한 글자 + 짧은 밑줄(색만으로 구분하지 않게).
export const SegmentedControl = <T extends string>({ options, value, onChange, accessibilityLabel, fitContent = false }: SegmentedControlProps<T>) => {
  const colors = useColors();
  return (
    <View style={styles.row} accessibilityRole="radiogroup" accessibilityLabel={accessibilityLabel}>
      {options.map((option) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            accessibilityRole="radio"
            accessibilityLabel={option.accessibilityLabel ?? `${accessibilityLabel}, ${option.label}`}
            accessibilityState={{ selected, checked: selected }}
            onPress={() => onChange(option.value)}
            style={({ pressed }) => [styles.option, fitContent && styles.fitOption, pressed && styles.pressed]}
          >
            <AppText variant="body" color={selected ? 'ink' : 'textTertiary'} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75}>
              {option.label}
            </AppText>
            <View style={[styles.underline, { backgroundColor: selected ? colors.ink : 'transparent' }]} />
          </Pressable>
        );
      })}
    </View>
  );
};

const styles = StyleSheet.create({
  row: { flexDirection: 'row' },
  option: { flex: 1, minHeight: layout.hitTarget, paddingHorizontal: 4, alignItems: 'center', justifyContent: 'center' },
  fitOption: { flexGrow: 1, flexShrink: 1, flexBasis: 'auto', paddingHorizontal: 2 },
  underline: { marginTop: 4, width: 18, height: 2.5, borderRadius: 2 },
  pressed: { opacity: 0.5 },
});
