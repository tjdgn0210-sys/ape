import { Pressable, StyleSheet, View } from 'react-native';

import { AppText } from '@/components/ui';
import { t } from '@/i18n';
import { formatClock12, formatClockLabel } from '@/lib/time';
import { layout, scaledTypography, useColors, useFontScale } from '@/theme';

export type TimeSide = 'start' | 'end';

type TimeBlockProps = {
  label: string;
  minuteOfDay: number;
  // 지금 아래 휠로 고치는 쪽(검은 면)
  selected: boolean;
  invalid: boolean;
  // 낮은 화면: 위아래 여백을 줄인다
  compact: boolean;
  onPress: () => void;
};

const TimeBlock = ({ label, minuteOfDay, selected, invalid, compact, onPress }: TimeBlockProps) => {
  const colors = useColors();
  const scale = useFontScale();
  const { period, text, periodAfter } = formatClock12(minuteOfDay);
  const danger = selected ? 'dangerOnInk' : 'danger';
  const quiet = selected ? 'onInkMuted' : 'textTertiary';
  const tone = invalid ? danger : selected ? 'onInk' : 'ink';
  // 안드로이드는 안에 든 작은 글자의 줄 높이를 한 줄 전체에 써서 큰 숫자 윗부분이 잘린다. 숫자와 같은 줄 높이를 준다.
  const periodText = (
    <AppText variant="body" color={invalid ? danger : quiet} style={{ lineHeight: scaledTypography('numberMedium', scale).lineHeight }}>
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
      style={({ pressed }) => [styles.block, compact && styles.compact, selected && { backgroundColor: colors.ink }, pressed && styles.pressed]}
    >
      <AppText variant="body" color={quiet} style={styles.text}>
        {label}
      </AppText>
      <AppText variant="numberMedium" color={tone} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} style={styles.text}>
        {periodAfter ? null : periodText}
        {text}
        {periodAfter ? periodText : null}
      </AppText>
    </Pressable>
  );
};

type TimeRangeCardProps = {
  startMin: number;
  endMin: number;
  side: TimeSide;
  onSelect: (side: TimeSide) => void;
  compact?: boolean;
};

// 화면 양끝까지 닿는 반반 직사각형(왼쪽 시작, 오른쪽 종료). 고른 쪽이 검은 면(어두운 화면에서는 밝은 면)이고 아래 휠이 그쪽을 고친다.
// 남는 높이를 다 차지한다.
export const TimeRangeCard = ({ startMin, endMin, side, onSelect, compact = false }: TimeRangeCardProps) => (
  <View style={styles.root}>
    <TimeBlock label={t('common.start')} minuteOfDay={startMin} selected={side === 'start'} invalid={false} compact={compact} onPress={() => onSelect('start')} />
    <TimeBlock label={t('common.end')} minuteOfDay={endMin} selected={side === 'end'} invalid={endMin <= startMin} compact={compact} onPress={() => onSelect('end')} />
  </View>
);

const styles = StyleSheet.create({
  root: { flexDirection: 'row', flexGrow: 1, minHeight: 76, marginHorizontal: -layout.screenMargin },
  block: { flex: 1, justifyContent: 'center', paddingHorizontal: 8, paddingVertical: 8 },
  compact: { paddingVertical: 2 },
  text: { alignSelf: 'stretch', textAlign: 'center' },
  pressed: { opacity: 0.5 },
});
