import { Pressable, StyleSheet, View } from 'react-native';

import { AppText, BottomSheet, Button, Icon, Stepper } from '@/components/ui';
import { usePrefsStore } from '@/features/schedule/prefsStore';
import { MANUAL_BREAK, STYLE_LABEL } from '@/features/schedule/types';
import { t } from '@/i18n';
import { formatClockLabel } from '@/lib/time';
import { spacing } from '@/theme';

import { breakLengthLabel, type BreakChoice, type BreakKey } from './breakChoices';

type ChoiceRowProps = { choice: BreakChoice; selected: boolean; onPress: () => void };

// ListRow와 같은 높이. 오른쪽 값끼리 줄이 맞게 체크를 이름 바로 뒤에 두고, 빠지는 일이 있으면 값이 빨갛다.
const ChoiceRow = ({ choice, selected, onPress }: ChoiceRowProps) => {
  const label = choice.key === 'manual' ? t('breakMode.manual') : STYLE_LABEL[choice.key];
  // 빠지는 일이 있으면 끝나는 시각 대신 몇 개가 빠지는지 보여 준다.
  const endMin = choice.dropped > 0 ? null : choice.endMin;
  const result = endMin === null ? t('break.dropped', { count: choice.dropped }) : t('break.endsAt', { time: formatClockLabel(endMin) });
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={`${label}, ${result}`}
      accessibilityState={{ selected, checked: selected }}
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
    >
      <View style={styles.name}>
        <AppText variant="body" color={selected ? 'ink' : 'textSecondary'}>
          {label}
        </AppText>
        {selected ? <Icon name="checkmark" size={16} color="ink" /> : null}
      </View>
      <AppText variant="body" color={endMin === null ? 'danger' : selected ? 'ink' : 'textSecondary'}>
        {result}
      </AppText>
    </Pressable>
  );
};

type BreakSheetProps = {
  visible: boolean;
  choices: readonly BreakChoice[];
  onClose: () => void;
};

// 쉬는 시간 고르기: 빠르게 · 보통 · 여유 · 직접. 줄마다 그렇게 하면 언제 끝나는지 보여서 견줘 보고 고른다.
// 앞의 세 줄은 누르면 바로 정해지고 닫힌다. [직접]만 길이를 고르는 줄이 더 나온다.
export const BreakSheet = ({ visible, choices, onClose }: BreakSheetProps) => {
  const breakMode = usePrefsStore((state) => state.breakMode);
  const manualBreakMin = usePrefsStore((state) => state.manualBreakMin);
  const style = usePrefsStore((state) => state.style);
  const setPrefs = usePrefsStore((state) => state.setPrefs);
  const chosen: BreakKey = breakMode === 'manual' ? 'manual' : style;

  const choose = (key: BreakKey) => {
    if (key === 'manual') {
      setPrefs({ breakMode: 'manual', manualBreakMin, style });
      return;
    }
    setPrefs({ breakMode: 'auto', manualBreakMin, style: key });
    onClose();
  };

  return (
    <BottomSheet visible={visible} onClose={onClose} title={t('break.label')}>
      <View accessibilityRole="radiogroup" accessibilityLabel={t('break.label')}>
        {choices.map((choice) => (
          <ChoiceRow key={choice.key} choice={choice} selected={choice.key === chosen} onPress={() => choose(choice.key)} />
        ))}
      </View>
      {chosen === 'manual' ? (
        <>
          <View style={styles.row}>
            <AppText variant="body" color="textSecondary" style={styles.between}>
              {t('break.between')}
            </AppText>
            <Stepper
              value={manualBreakMin}
              onChange={(minutes) => setPrefs({ breakMode: 'manual', manualBreakMin: minutes, style })}
              min={MANUAL_BREAK.min}
              max={MANUAL_BREAK.max}
              step={MANUAL_BREAK.step}
              format={breakLengthLabel}
              accessibilityLabel={t('break.label')}
            />
          </View>
          <Button label={t('common.ok')} onPress={onClose} style={styles.done} />
        </>
      ) : null}
    </BottomSheet>
  );
};

const styles = StyleSheet.create({
  row: { minHeight: 52, paddingVertical: spacing.xs, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  name: { flexShrink: 1, flexDirection: 'row', alignItems: 'center', gap: 6 },
  between: { flexShrink: 1 },
  done: { marginTop: spacing.md },
  pressed: { opacity: 0.5 },
});
