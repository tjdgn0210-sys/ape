import { Pressable, StyleSheet } from 'react-native';

import { AppText, Icon } from '@/components/ui';
import { STYLE_LABEL } from '@/features/schedule/types';
import { t } from '@/i18n';
import { formatClockLabel, formatDuration } from '@/lib/time';
import { spacing } from '@/theme';

import type { BreakChoice } from './breakChoices';

type BreakLineProps = {
  // 지금 고른 쉬는 시간과 그 결과
  choice: BreakChoice;
  manualBreakMin: number;
  // 할 일 + 가장 짧은 쉬는 시간이 쓸 수 있는 시간보다 얼마나 긴지(분). 0 이하면 다 들어간다.
  shortMin: number;
  onPress: () => void;
};

// [계획 만들기] 바로 위 한 줄: 쉬는 시간을 어떻게 잡았고 언제 끝나는지. 시간이 모자라면 얼마나 모자라고 몇 개가 빠지는지(빨강).
// 누르면 쉬는 시간을 고르는 시트가 열린다.
export const BreakLine = ({ choice, manualBreakMin, shortMin, onPress }: BreakLineProps) => {
  // 모자라면 끝나는 시각 대신 모자란 만큼을 보여 준다.
  const endMin = shortMin > 0 ? null : choice.endMin;
  const how = choice.key === 'manual' ? t('break.each', { duration: formatDuration(manualBreakMin) }) : STYLE_LABEL[choice.key];
  const value =
    endMin === null
      ? t('break.short', { duration: formatDuration(shortMin), count: choice.dropped })
      : t('break.summary', { how, time: formatClockLabel(endMin) });
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${t('break.label')}, ${value}`}
      onPress={onPress}
      style={({ pressed }) => [styles.root, pressed && styles.pressed]}
    >
      <AppText variant="body">{t('break.label')}</AppText>
      <AppText variant="body" color={endMin === null ? 'danger' : 'textSecondary'} numberOfLines={2} accessibilityLiveRegion="polite" style={styles.value}>
        {value}
      </AppText>
      <Icon name="chevronRight" size={11} color="textTertiary" />
    </Pressable>
  );
};

const styles = StyleSheet.create({
  // ListRow와 같은 모양. 값이 빨갛게 바뀔 수 있어서 따로 둔다.
  root: { minHeight: 52, paddingVertical: spacing.xs, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  value: { flex: 1, textAlign: 'right' },
  pressed: { opacity: 0.5 },
});
