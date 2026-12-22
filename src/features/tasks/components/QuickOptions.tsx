import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { AppText, SegmentedControl, Stepper } from '@/components/ui';
import { t } from '@/i18n';
import { formatDuration } from '@/lib/time';
import { layout, spacing } from '@/theme';

import { IMPORTANCE_LABEL, IMPORTANCE_ORDER, MINUTES_MAX, MINUTES_MIN, type Importance } from '../types';

const OptionRow = ({ label, children }: { label: string; children: ReactNode }) => (
  <View style={styles.row}>
    <AppText variant="body" numberOfLines={2} style={styles.label}>
      {label}
    </AppText>
    <View style={styles.control}>{children}</View>
  </View>
);

type QuickOptionsProps = {
  importance: Importance;
  minutes: number;
  onImportance: (importance: Importance) => void;
  onMinutes: (minutes: number) => void;
};

// 할 일의 두 가지: 중요도 [높음 | 보통 | 낮음], 걸리는 시간 [−] 30분 [+]. 안 골라도 보통·30분으로 들어간다.
// 할 일을 적는 동안 입력 칸 아래와 고치는 시트에서 똑같은 모양으로 쓴다.
export const QuickOptions = ({ importance, minutes, onImportance, onMinutes }: QuickOptionsProps) => (
  <View>
    <OptionRow label={t('sheet.importance')}>
      <SegmentedControl
        // 언어가 바뀌면 다시 만들어야 해서 그릴 때마다 만든다.
        options={IMPORTANCE_ORDER.map((level) => ({ value: level, label: IMPORTANCE_LABEL[level] }))}
        value={importance}
        onChange={onImportance}
        accessibilityLabel={t('sheet.importance')}
      />
    </OptionRow>
    <OptionRow label={t('sheet.duration')}>
      <Stepper value={minutes} onChange={onMinutes} min={MINUTES_MIN} max={MINUTES_MAX} format={formatDuration} accessibilityLabel={t('sheet.duration')} />
    </OptionRow>
  </View>
);

const styles = StyleSheet.create({
  row: { minHeight: layout.hitTarget, flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  // 이름 칸의 폭을 똑같이 둬서 두 줄의 고르는 자리가 나란하다. 좁은 폰에서는 이름이 두 줄로 내려간다.
  label: { width: '26%' },
  control: { flex: 1 },
});
