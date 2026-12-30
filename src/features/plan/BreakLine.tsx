import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, Icon } from '@/components/ui';
import { STYLE_LABEL } from '@/features/schedule/types';
import { t } from '@/i18n';
import { formatClockLabel, formatDuration } from '@/lib/time';
import { keepWordsOnWeb, spacing } from '@/theme';

import { breakLengthLabel, type BreakChoice } from './breakChoices';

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
  const how = choice.key !== 'manual' ? STYLE_LABEL[choice.key] : manualBreakMin === 0 ? breakLengthLabel(0) : t('break.each', { duration: formatDuration(manualBreakMin) });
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
      {/* 값이 이름표 옆에 다 안 들어가면 아랫줄 전체를 쓴다(단어 중간에서 끊기지 않게). */}
      <View style={styles.right}>
        <AppText variant="body" color={endMin === null ? 'danger' : 'textSecondary'} numberOfLines={2} accessibilityLiveRegion="polite" style={[styles.value, keepWordsOnWeb()]}>
          {value}
        </AppText>
        <Icon name="chevronRight" size={11} color="textTertiary" />
      </View>
    </Pressable>
  );
};

const styles = StyleSheet.create({
  // ListRow와 같은 모양. 값이 빨갛게 바뀔 수 있어서 따로 둔다.
  root: { minHeight: 52, paddingVertical: spacing.sm, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: spacing.sm },
  right: { flexGrow: 1, flexShrink: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: spacing.sm },
  value: { flexShrink: 1, textAlign: 'right' },
  pressed: { opacity: 0.5 },
});
