import { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View, useWindowDimensions } from 'react-native';

import { t, useLanguage } from '@/i18n';
import { formatClock12 } from '@/lib/time';
import { layout } from '@/theme';

import { WheelColumn, type WheelItem } from './WheelColumn';

type TimeWheelsProps = {
  // 하루 중 분(0~1439). 바깥에서 바뀌면 휠이 따라간다.
  value: number;
  // 휠이 멈췄을 때
  onChange: (minuteOfDay: number) => void;
  // 돌리는 동안(멈추기 전)의 시각. 위쪽 숫자를 바로 바꿀 때 쓴다.
  onPreview?: (minuteOfDay: number) => void;
  // 보이는 줄 수(홀수)
  rows?: number;
  onTouchingChange?: (touching: boolean) => void;
  // 휠 세 개 중 하나라도 구르면 true, 모두 멈추고 값을 알린 뒤 false
  onRollingChange?: (rolling: boolean) => void;
};

type Parts = { period: number; hour: number; minute: number };

const HOURS: readonly WheelItem[] = Array.from({ length: 12 }, (_, i) => ({ key: i + 1, label: String(i + 1) }));
const MINUTES: readonly WheelItem[] = Array.from({ length: 60 }, (_, i) => ({ key: i, label: String(i).padStart(2, '0') }));

const split = (minuteOfDay: number): Parts => {
  const hour24 = Math.floor(minuteOfDay / 60) % 24;
  return { period: hour24 >= 12 ? 1 : 0, hour: hour24 % 12 === 0 ? 12 : hour24 % 12, minute: minuteOfDay % 60 };
};
const join = ({ period, hour, minute }: Parts) => ((hour % 12) + period * 12) * 60 + minute;

// 좁은 폰(320pt)에서도 세 칸이 좌우 여백 안에 들어가게 폭을 화면에 맞춘다.
const COLUMN_MAX = 96;

// 시각 고르기는 앱 전체에 이 모양뿐: [오전/오후] [시 1~12] [분 00~59] 휠 세 개. 영어는 "2:30 PM"처럼 오전/오후가 끝에 온다.
export const TimeWheels = ({ value, onChange, onPreview, rows, onTouchingChange, onRollingChange }: TimeWheelsProps) => {
  const language = useLanguage();
  const { width } = useWindowDimensions();
  const column = Math.min(COLUMN_MAX, Math.floor((width - layout.screenMargin * 2) / 3));
  const periods = useMemo<WheelItem[]>(
    () => [
      { key: 0, label: t('fmt.am') },
      { key: 1, label: t('fmt.pm') },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 글자는 t()가 지금 언어로 만든다. 언어가 바뀌면 목록을 다시 만들어야 해서 language를 넣는다.
    [language],
  );
  const parts = split(value);

  // 휠 두 개가 거의 같이 멈춰도 먼저 고른 칸을 잃지 않게 방금 고른 값에서 이어 쓴다.
  // 바깥에서 받아 주지 않은 값(지난 시각)은 버리고 바깥 값으로 되돌린다(그래서 고를 때마다 한 번 더 그린다).
  const latest = useRef(value);
  const [picks, setPicks] = useState(0);
  useEffect(() => {
    latest.current = value;
  }, [value, picks]);
  const pick = (part: Partial<Parts>) => {
    const next = join({ ...split(latest.current), ...part });
    latest.current = next;
    onChange(next);
    setPicks((times) => times + 1);
  };
  const preview = (part: Partial<Parts>) => onPreview?.(join({ ...split(latest.current), ...part }));

  const rolling = useRef(new Set<keyof Parts>());
  const roll = (part: keyof Parts, moving: boolean) => {
    const before = rolling.current.size > 0;
    if (moving) rolling.current.add(part);
    else rolling.current.delete(part);
    const after = rolling.current.size > 0;
    if (before !== after) onRollingChange?.(after);
  };

  const shared = { width: column, rows, onTouchingChange };
  const period = (
    <WheelColumn
      key="period"
      {...shared}
      items={periods}
      value={parts.period}
      loop={false}
      accessibilityLabel={t('time.periodA11y')}
      onChange={(next) => pick({ period: next })}
      onPreview={(next) => preview({ period: next })}
      onRollingChange={(moving) => roll('period', moving)}
    />
  );
  const periodLast = formatClock12(value).periodAfter;

  return (
    <View style={styles.root}>
      {periodLast ? null : period}
      <WheelColumn
        key="hour"
        {...shared}
        items={HOURS}
        value={parts.hour}
        accessibilityLabel={t('time.hourA11y')}
        onChange={(next) => pick({ hour: next })}
        onPreview={(next) => preview({ hour: next })}
        onRollingChange={(moving) => roll('hour', moving)}
      />
      <WheelColumn
        key="minute"
        {...shared}
        items={MINUTES}
        value={parts.minute}
        accessibilityLabel={t('time.minuteA11y')}
        onChange={(next) => pick({ minute: next })}
        onPreview={(next) => preview({ minute: next })}
        onRollingChange={(moving) => roll('minute', moving)}
      />
      {periodLast ? period : null}
    </View>
  );
};

const styles = StyleSheet.create({
  root: { flexDirection: 'row', justifyContent: 'center' },
});
