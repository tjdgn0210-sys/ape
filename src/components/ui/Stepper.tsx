import { useEffect, useRef } from 'react';
import { Pressable, StyleSheet, View, useWindowDimensions, type AccessibilityActionEvent, type StyleProp, type ViewStyle } from 'react-native';

import { t } from '@/i18n';
import { useLatest } from '@/lib/useLatest';
import { layout, useFontScale } from '@/theme';

import { AppText } from './AppText';
import { Icon } from './Icon';
import { durationStep, stepValue, type StepRule } from './stepValue';

type StepperProps = {
  value: number;
  onChange: (value: number) => void;
  min: number;
  max: number;
  // 한 칸의 크기. 안 주면 30분까지 5분씩, 그 뒤 15분씩(durationStep).
  step?: StepRule;
  // 값을 글자로("1시간 30분")
  format: (value: number) => string;
  // 무엇을 고르는지("걸리는 시간"). 읽어 주기에 쓴다.
  accessibilityLabel: string;
  style?: StyleProp<ViewStyle>;
};

// 길게 누르기: 0.4초 뒤부터 이어서 바뀌고, 누르고 있을수록 간격이 짧아진다(Estimate).
const HOLD_DELAY_MS = 400;
const FIRST_INTERVAL_MS = 180;
const MIN_INTERVAL_MS = 60;
const SPEED_UP = 0.85;
const ICON_SIZE = 16;

type StepButtonProps = { kind: 'minus' | 'plus'; label: string; disabled: boolean; onStep: () => boolean };

const StepButton = ({ kind, label, disabled, onStep }: StepButtonProps) => {
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const step = useLatest(onStep);

  const stop = () => {
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = null;
  };
  useEffect(
    () => () => {
      if (timer.current !== null) clearTimeout(timer.current);
    },
    [],
  );

  // 끝에 닿으면 스스로 멈춘다. 버튼이 꺼지면 손을 떼도 onPressOut이 안 올 수 있어서 여기서 끝내야 한다.
  const repeat = (interval: number) => {
    if (!step.current()) {
      stop();
      return;
    }
    timer.current = setTimeout(() => repeat(Math.max(MIN_INTERVAL_MS, interval * SPEED_UP)), interval);
  };

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={() => step.current()}
      onLongPress={() => {
        stop();
        repeat(FIRST_INTERVAL_MS);
      }}
      delayLongPress={HOLD_DELAY_MS}
      onPressOut={stop}
      style={({ pressed }) => [styles.button, disabled ? styles.disabled : pressed && styles.pressed]}
    >
      <Icon name={kind} size={ICON_SIZE} color="ink" />
    </Pressable>
  );
};

// 숫자 하나를 고르는 모양은 앱 전체에 이것뿐: [−] 값 [+]. 상자 없이 글자와 기호만 둔다.
// 양 끝 기호가 좌우 여백 선에 맞도록 누르는 칸(48)만 바깥으로 넘친다.
export const Stepper = ({ value, onChange, min, max, step = durationStep, format, accessibilityLabel, style }: StepperProps) => {
  const scale = useFontScale();
  const narrow = useWindowDimensions().width < 360;
  const latest = useRef(value);
  useEffect(() => {
    latest.current = value;
  });

  // 바뀌었으면 true. 길게 누르는 동안에도 늘 최신 값에서 이어진다.
  const move = (direction: 1 | -1) => {
    const next = stepValue(latest.current, direction, min, max, step);
    if (next === latest.current) return false;
    latest.current = next;
    onChange(next);
    return true;
  };

  const onAccessibilityAction = (event: AccessibilityActionEvent) => {
    if (event.nativeEvent.actionName === 'increment') move(1);
    if (event.nativeEvent.actionName === 'decrement') move(-1);
  };

  return (
    <View
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={accessibilityLabel}
      accessibilityValue={{ text: format(value) }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={onAccessibilityAction}
      style={[styles.root, style]}
    >
      <StepButton kind="minus" label={t('stepper.minus', { name: accessibilityLabel })} disabled={value <= min} onStep={() => move(-1)} />
      <AppText
        variant={narrow ? 'body' : 'label'}
        // 좁은 폰에서 긴 시간("11 hr 45 min")은 잘리지 않고 두 줄로.
        numberOfLines={narrow ? 2 : 1}
        adjustsFontSizeToFit
        minimumFontScale={0.75}
        style={[styles.value, { minWidth: (narrow ? VALUE_WIDTH_NARROW : VALUE_WIDTH) * scale }]}
      >
        {format(value)}
      </AppText>
      <StepButton kind="plus" label={t('stepper.plus', { name: accessibilityLabel })} disabled={value >= max} onStep={() => move(1)} />
    </View>
  );
};

// 값이 길어져도("5분" → "1시간 45분") [−][+]가 손가락 밑에서 움직이지 않게 자리를 미리 잡아 둔다.
const VALUE_WIDTH = 104;
const VALUE_WIDTH_NARROW = 88;
const EDGE = (layout.hitTarget - ICON_SIZE) / 2;

const styles = StyleSheet.create({
  root: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginHorizontal: -EDGE },
  button: { width: layout.hitTarget, height: layout.hitTarget, alignItems: 'center', justifyContent: 'center' },
  value: { flexGrow: 1, flexShrink: 1, textAlign: 'center' },
  pressed: { opacity: 0.4 },
  disabled: { opacity: 0.25 },
});
