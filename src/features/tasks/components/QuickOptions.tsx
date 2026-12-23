import { StyleSheet, View } from 'react-native';

import { AppText, SegmentedControl, Stepper } from '@/components/ui';
import { t } from '@/i18n';
import { formatDuration } from '@/lib/time';
import { layout, spacing } from '@/theme';

import { IMPORTANCE_LABEL, IMPORTANCE_ORDER, MINUTES_MAX, MINUTES_MIN, type Importance } from '../types';

// 이름은 보여 주기만 한다. 읽기 도구에는 고르는 쪽이 이름까지 읽어 준다.
const OptionLabel = ({ label }: { label: string }) => (
  <View style={styles.cell}>
    <AppText variant="body" numberOfLines={1}>
      {label}
    </AppText>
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
  <View style={styles.root}>
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <OptionLabel label={t('sheet.importance')} />
      <OptionLabel label={t('sheet.duration')} />
    </View>
    <View style={styles.controls}>
      <View style={styles.cell}>
        <SegmentedControl
          // 언어가 바뀌면 다시 만들어야 해서 그릴 때마다 만든다.
          options={IMPORTANCE_ORDER.map((level) => ({ value: level, label: IMPORTANCE_LABEL[level] }))}
          value={importance}
          onChange={onImportance}
          accessibilityLabel={t('sheet.importance')}
          fitContent
        />
      </View>
      <View style={styles.cell}>
        <Stepper value={minutes} onChange={onMinutes} min={MINUTES_MIN} max={MINUTES_MAX} format={formatDuration} accessibilityLabel={t('sheet.duration')} />
      </View>
    </View>
  </View>
);

const styles = StyleSheet.create({
  // 이름끼리, 고르는 자리끼리 세로로 묶는다. 이름 칸이 더 긴 이름의 폭에 맞춰져서 단어가 중간에서 꺾이지 않고 두 줄이 나란하다.
  root: { flexDirection: 'row', gap: spacing.md },
  controls: { flex: 1, minWidth: 0 },
  cell: { height: layout.hitTarget, justifyContent: 'center' },
});
