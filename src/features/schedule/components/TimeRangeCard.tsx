import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui';
import { t } from '@/i18n';
import { formatClock12, formatClockLabel } from '@/lib/time';
import { scaledTypography, useColors, useFontScale } from '@/theme';

export type TimeSide = 'start' | 'end';

type TimeBlockProps = {
  label: string;
  minuteOfDay: number;
  // 지금 아래 휠로 고치는 쪽
  selected: boolean;
  invalid: boolean;
  // 종료는 오른쪽 여백 선에 맞춘다.
  right?: boolean;
  onPress: () => void;
};

const TimeBlock = ({ label, minuteOfDay, selected, invalid, right = false, onPress }: TimeBlockProps) => {
  const colors = useColors();
  const scale = useFontScale();
  const { period, text, periodAfter } = formatClock12(minuteOfDay);
  const tone = invalid ? 'danger' : selected ? 'ink' : 'textTertiary';
  // 안드로이드는 안에 든 작은 글자의 줄 높이를 한 줄 전체에 써서 큰 숫자 윗부분이 잘린다. 숫자와 같은 줄 높이를 준다.
  const periodText = (
    <AppText variant="body" color={tone} style={{ lineHeight: scaledTypography('numberMedium', scale).lineHeight }}>
      {periodAfter ? ` ${period}` : `${period} `}
    </AppText>
  );
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={t('time.blockA11y', { label, time: formatClockLabel(minuteOfDay) })}
      accessibilityHint={t('time.blockHint')}
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [styles.block, right && styles.right, pressed && styles.pressed]}
    >
      <AppText variant="body" color={selected ? 'ink' : 'textTertiary'}>
        {label}
      </AppText>
      <AppText variant="numberMedium" color={tone} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6}>
        {periodAfter ? null : periodText}
        {text}
        {periodAfter ? periodText : null}
      </AppText>
      <View style={[styles.underline, { backgroundColor: selected ? colors.ink : 'transparent' }]} />
    </Pressable>
  );
};

type TimeRangeCardProps = {
  startMin: number;
  endMin: number;
  side: TimeSide;
  onSelect: (side: TimeSide) => void;
};

// 시작은 왼쪽 여백 선, 종료는 오른쪽 여백 선에 맞춘 두 시각. 고른 쪽만 진한 글자 + 짧은 밑줄이고 아래 휠이 그쪽을 고친다.
export const TimeRangeCard = ({ startMin, endMin, side, onSelect }: TimeRangeCardProps) => (
  <View style={styles.root}>
    <TimeBlock label={t('common.start')} minuteOfDay={startMin} selected={side === 'start'} invalid={false} onPress={() => onSelect('start')} />
    <TimeBlock label={t('common.end')} minuteOfDay={endMin} selected={side === 'end'} invalid={endMin <= startMin} right onPress={() => onSelect('end')} />
  </View>
);

const styles = StyleSheet.create({
  root: { flexDirection: 'row', gap: 12 },
  block: { flex: 1, alignItems: 'flex-start' },
  right: { alignItems: 'flex-end' },
  pressed: { opacity: 0.5 },
  underline: { marginTop: 4, width: 18, height: 2.5, borderRadius: 2 },
});
