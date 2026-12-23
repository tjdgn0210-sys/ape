import { memo, useCallback, useEffect, useRef, useState } from 'react';
import { Platform, ScrollView, StyleSheet, View, type AccessibilityActionEvent, type NativeScrollEvent, type NativeSyntheticEvent, type ScrollViewInstance } from 'react-native';

import { AppText } from '@/components/ui';
import { useLatest } from '@/lib/useLatest';

export const WHEEL_ROW = 48;
const WHEEL_VISIBLE_ROWS = 5;
// 끝없이 도는 휠: 목록을 이만큼 이어 붙인 높이만 만들고, 화면 근처 줄만 그린다(수천 줄을 한꺼번에 그리면 느려지고 꺼진다).
const REPEAT = 11;
// 가운데 줄 위아래로 이만큼만 그린다.
const RENDER_RADIUS = 6;
// 스크롤이 이만큼(ms) 조용하면 멈춘 것으로 본다.
const SETTLE_MS = 140;

export type WheelItem = { key: number; label: string };

type WheelColumnProps = {
  items: readonly WheelItem[];
  value: number;
  // 손으로 돌린 휠이 멈출 때마다 부른다. 바깥에서 그 값을 받아 주지 않으면(예: 지난 시각) 휠이 원래 값으로 돌아간다.
  onChange: (key: number) => void;
  // 돌리는 동안 가운데 줄이 바뀔 때마다 부른다(위쪽 숫자가 바로 따라 바뀌게).
  onPreview?: (key: number) => void;
  loop?: boolean;
  width?: number;
  accessibilityLabel: string;
  // 보이는 줄 수(홀수). 기본 5, 낮은 화면은 3.
  rows?: number;
  // 휠을 만지는 동안 true, 놓으면 false. 바깥 화면이 같이 스크롤되지 않게 바깥에서 잠그는 데 쓴다.
  onTouchingChange?: (touching: boolean) => void;
  // 휠이 구르기 시작하면 true, 멈춰서 값을 알린 뒤 false. 멈추기 전의 값으로 다음 일을 하지 않게 바깥에서 기다리는 데 쓴다.
  onRollingChange?: (rolling: boolean) => void;
};

type RowProps = { label: string; distance: number; top: number };

const Row = memo(({ label, distance, top }: RowProps) => (
  <View style={[styles.row, { top }]}>
    <AppText numberOfLines={1} variant={distance === 0 ? 'numberMedium' : 'heading'} color={distance === 0 ? 'ink' : distance === 1 ? 'textTertiary' : 'textMuted'}>
      {label}
    </AppText>
  </View>
));
Row.displayName = 'WheelRow';

// 상자 없는 휠: 가운데 줄이 진한 큰 글자, 멀어질수록 연해진다. 위아래로 끝없이 돌릴 수 있다.
export const WheelColumn = ({
  items,
  value,
  onChange,
  onPreview,
  loop = true,
  width = 84,
  accessibilityLabel,
  rows: visibleRows = WHEEL_VISIBLE_ROWS,
  onTouchingChange,
  onRollingChange,
}: WheelColumnProps) => {
  const count = items.length;
  const valueIndex = Math.max(0, items.findIndex((item) => item.key === value));
  const base = loop ? Math.floor(REPEAT / 2) * count : 0;
  const total = loop ? count * REPEAT : count;
  const ref = useRef<ScrollViewInstance>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  // 손가락이 닿아 있는지 / 끌고 있는지
  const finger = useRef(false);
  const dragging = useRef(false);
  // 첫 위치를 맞춘 뒤인지 / 그 뒤로 손으로 돌려 줄이 바뀌었는지
  const placed = useRef(false);
  const moved = useRef(false);
  const activeRef = useRef(base + valueIndex);
  const [active, setActive] = useState(base + valueIndex);
  // 휠이 멈춘 횟수. 멈출 때마다 바깥 값과 맞는지 다시 본다.
  const [settled, setSettled] = useState(0);
  const latestChange = useLatest(onChange);
  const latestPreview = useLatest(onPreview);
  const latestRolling = useLatest(onRollingChange);

  useEffect(() => {
    const id = setTimeout(() => {
      placed.current = true;
      ref.current?.scrollTo({ y: activeRef.current * WHEEL_ROW, animated: false });
    }, 0);
    return () => clearTimeout(id);
  }, []);

  // 바깥에서 값이 바뀌면(시작 ↔ 종료를 바꿔 누름, 1분이 흐름, 고른 값을 받아 주지 않음) 그 줄로 옮긴다.
  // 손으로 돌리는 중이거나 아직 구르는 중이면 건드리지 않고, 멈춘 뒤에 다시 본다.
  useEffect(() => {
    if (finger.current || timer.current !== null) return;
    if (activeRef.current % count === valueIndex) return;
    activeRef.current = base + valueIndex;
    // 스크롤 위치와 진한 줄을 바깥 값에 같이 맞춘다.
    setActive(base + valueIndex);
    ref.current?.scrollTo({ y: (base + valueIndex) * WHEEL_ROW, animated: false });
  }, [valueIndex, settled, base, count]);

  useEffect(() => () => {
    if (timer.current !== null) clearTimeout(timer.current);
  }, []);

  const show = useCallback((index: number) => {
    if (index === activeRef.current) return;
    activeRef.current = index;
    setActive(index);
  }, []);

  // 멈추면 가장 가까운 줄에 맞추고 값을 알린다. 가장자리에 가까우면 가운데 복사본으로 조용히 옮긴다.
  const settle = useCallback(
    (y: number) => {
      if (timer.current !== null) clearTimeout(timer.current);
      timer.current = null;
      let index = Math.min(total - 1, Math.max(0, Math.round(y / WHEEL_ROW)));
      const item = items[index % count];
      if (loop && (index < count * 2 || index > total - count * 2)) index = base + (index % count);
      if (index * WHEEL_ROW !== Math.round(y)) ref.current?.scrollTo({ y: index * WHEEL_ROW, animated: false });
      show(index);
      if (moved.current && item !== undefined) latestChange.current(item.key);
      moved.current = false;
      setSettled((times) => times + 1);
      latestRolling.current?.(false);
    },
    [base, count, items, latestChange, latestRolling, loop, show, total],
  );
  const settleSoon = useCallback(
    (y: number) => {
      if (timer.current !== null) clearTimeout(timer.current);
      else latestRolling.current?.(true);
      timer.current = setTimeout(() => settle(y), SETTLE_MS);
    },
    [latestRolling, settle],
  );

  // 만지는 동안은 바로 알리고, 놓은 뒤에는 잠깐 있다가 푼다(드래그가 시작되거나 손가락이 떨어졌다 붙는 사이에 풀리지 않게).
  const releaseTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hold = useCallback(() => {
    finger.current = true;
    if (releaseTimer.current !== null) clearTimeout(releaseTimer.current);
    onTouchingChange?.(true);
  }, [onTouchingChange]);
  const release = useCallback(() => {
    finger.current = false;
    // 돌리지 않고 대기만 했어도, 그 사이 바깥 값이 바뀌었을 수 있어서 한 번 맞춰 본다.
    if (timer.current === null) settleSoon(activeRef.current * WHEEL_ROW);
    if (releaseTimer.current !== null) clearTimeout(releaseTimer.current);
    releaseTimer.current = setTimeout(() => onTouchingChange?.(false), 120);
  }, [onTouchingChange, settleSoon]);
  useEffect(() => () => {
    if (releaseTimer.current !== null) clearTimeout(releaseTimer.current);
  }, []);
  // 끄는 중에는 손을 뗀 것을 onScrollEndDrag가 알려 준다(안드로이드는 끌기 시작하면 터치가 취소된 것으로 온다).
  const touchEnd = useCallback(() => {
    if (!dragging.current) release();
  }, [release]);

  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (!placed.current) return;
    const y = event.nativeEvent.contentOffset.y;
    const index = Math.min(total - 1, Math.max(0, Math.round(y / WHEEL_ROW)));
    const item = items[index % count];
    // 코드로 옮길 때는 줄을 먼저 바꿔 두므로, 줄이 다르면 손으로 돌린 것이다.
    if (index !== activeRef.current && item !== undefined) {
      moved.current = true;
      latestPreview.current?.(item.key);
    }
    show(index);
    settleSoon(y);
  };

  // 화면 읽기: 위아래로 쓸면 한 칸씩 바뀐다.
  const onAccessibilityAction = (event: AccessibilityActionEvent) => {
    const step = event.nativeEvent.actionName === 'increment' ? 1 : event.nativeEvent.actionName === 'decrement' ? -1 : 0;
    const next = loop ? (valueIndex + step + count) % count : Math.min(count - 1, Math.max(0, valueIndex + step));
    const item = items[next];
    if (next !== valueIndex && item !== undefined) onChange(item.key);
  };

  const pad = WHEEL_ROW * Math.floor(visibleRows / 2);
  const from = Math.max(0, active - RENDER_RADIUS);
  const to = Math.min(total - 1, active + RENDER_RADIUS);
  const rowViews = [];
  for (let index = from; index <= to; index += 1) {
    rowViews.push(<Row key={index} label={items[index % count]?.label ?? ''} distance={Math.abs(index - active)} top={index * WHEEL_ROW} />);
  }

  return (
    <View
      style={{ width, height: WHEEL_ROW * visibleRows }}
      accessible
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="adjustable"
      accessibilityValue={{ text: items[valueIndex]?.label ?? '' }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={onAccessibilityAction}
      onTouchStart={hold}
      onTouchEnd={touchEnd}
      onTouchCancel={touchEnd}
    >
      <ScrollView
        ref={ref}
        showsVerticalScrollIndicator={false}
        // 다른 스크롤 화면 안에 놓여도 안드로이드에서 휠이 따로 돈다.
        nestedScrollEnabled
        snapToInterval={WHEEL_ROW}
        decelerationRate="fast"
        scrollEventThrottle={1}
        onScrollBeginDrag={() => {
          dragging.current = true;
          hold();
        }}
        onMomentumScrollEnd={(event) => {
          if (!finger.current) settle(event.nativeEvent.contentOffset.y);
        }}
        onScrollEndDrag={(event) => {
          dragging.current = false;
          settleSoon(event.nativeEvent.contentOffset.y);
          release();
        }}
        onScroll={onScroll}
        // 웹: 휠 끝에서 바깥 화면으로 스크롤이 넘어가지 않게 한다.
        style={Platform.OS === 'web' ? ({ overscrollBehavior: 'contain' } as object) : undefined}
        contentContainerStyle={{ height: total * WHEEL_ROW + pad * 2 }}
      >
        <View style={{ position: 'absolute', top: pad, left: 0, right: 0, height: total * WHEEL_ROW }}>{rowViews}</View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  row: { position: 'absolute', left: 0, right: 0, height: WHEEL_ROW, alignItems: 'center', justifyContent: 'center' },
});
