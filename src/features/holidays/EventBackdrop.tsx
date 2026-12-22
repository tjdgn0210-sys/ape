import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, StyleSheet, View, useWindowDimensions } from 'react-native';
import Svg from 'react-native-svg';

import { layout } from '@/theme/layout';

import { specialDayOf } from './holidays';
import { MOTIF_STYLES, type MotifStyle } from './motifShapes';
import { useTodayStore } from './todayStore';

const LOOP_MS = 26_000;
const PIECE_OPACITY = 0.6;
const REFRESH_MS = 30_000;

// 조각은 글자·버튼이 없는 양옆 여백(screenMargin) 안에서만 다닌다. 흔들려도 이 폭을 넘지 않아서 어떤 화면에서도 글자와 겹치지 않는다.
const LANE = layout.screenMargin;
const PIECE_MIN = 11;
const PIECE_MAX = 17;
const LANE_GAP = 1;
// 떠 있는 조각이 위아래로 움직이는 폭
const FLOAT_Y = 10;

type PieceProps = { index: number; count: number; style: MotifStyle; progress: Animated.Value; width: number; height: number };

// 모든 조각이 애니메이션 값 하나(0→1 반복)를 나눠 쓴다. 왼쪽·오른쪽 여백에 번갈아, 위아래로 고르게 놓는다.
const Piece = ({ index, count, style, progress, width, height }: PieceProps) => {
  const size = Math.min(PIECE_MAX, Math.max(PIECE_MIN, style.size * (0.7 + ((index * 37) % 40) / 100)));
  const onRight = index % 2 === 1;
  const left = (onRight ? width - LANE : 0) + (LANE - size) / 2;
  const rows = Math.ceil(count / 2);
  const y = ((Math.floor(index / 2) + (onRight ? 0.7 : 0.2)) / rows) * height;
  const sway = Math.max(0, (LANE - size) / 2 - LANE_GAP);
  const swayX = progress.interpolate({
    inputRange: [0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875, 1],
    outputRange: [0, sway, 0, -sway, 0, sway, 0, -sway, 0],
  });
  const top = -size;
  const bottom = height + size;
  // 화면 끝에 닿으면 반대쪽에서 다시 나온다(반복이 이어질 때 튀지 않게 처음 자리로 돌아온다).
  const turn = style.motion === 'fall' ? (bottom - y) / (bottom - top) : (y - top) / (bottom - top);
  const moveY =
    style.motion === 'float'
      ? progress.interpolate({ inputRange: [0, 0.25, 0.5, 0.75, 1], outputRange: [0, -FLOAT_Y, 0, FLOAT_Y, 0] })
      : progress.interpolate({
          inputRange: [0, turn, Math.min(turn + 0.0001, 0.9999), 1],
          outputRange: style.motion === 'fall' ? [0, bottom - y, top - y, 0] : [0, top - y, bottom - y, 0],
        });
  return (
    <Animated.View style={[styles.piece, { left, top: y, opacity: PIECE_OPACITY, transform: [{ translateX: swayX }, { translateY: moveY }] }]}>
      <Svg width={size} height={size} viewBox="0 0 24 24">
        {style.pieces[index % style.pieces.length]}
      </Svg>
    </Animated.View>
  );
};

// 쉬는 날·이벤트에 화면 양옆 여백에 떠다니는 작은 그림(큰 그림은 EventHero). 평범한 날에는 아무것도 그리지 않는다.
// 누르는 것을 막지 않고 화면 읽기에도 잡히지 않는다. 보이는 화면에서만 움직이고, 기기의 "동작 줄이기"가 켜져 있으면 멈춰 있다.
export const EventBackdrop = () => {
  const { width, height } = useWindowDimensions();
  const todayKey = useTodayStore((state) => state.todayKey);
  const motif = specialDayOf(todayKey)?.motif ?? null;
  const [progress] = useState(() => new Animated.Value(0));

  useFocusEffect(
    useCallback(() => {
      const { refresh } = useTodayStore.getState();
      refresh();
      const timer = setInterval(refresh, REFRESH_MS);
      return () => clearInterval(timer);
    }, []),
  );

  useFocusEffect(
    useCallback(() => {
      if (motif === null) return;
      let active = true;
      const loop = Animated.loop(
        Animated.timing(progress, { toValue: 1, duration: LOOP_MS, easing: Easing.linear, useNativeDriver: Platform.OS !== 'web' }),
      );
      AccessibilityInfo.isReduceMotionEnabled()
        .catch(() => false)
        .then((reduce) => {
          if (active && !reduce) loop.start();
        });
      return () => {
        active = false;
        loop.stop();
        progress.setValue(0);
      };
    }, [motif, progress]),
  );

  if (motif === null) return null;
  const style = MOTIF_STYLES[motif];
  const appWidth = Math.min(width, 520);

  return (
    <View style={styles.root} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {Array.from({ length: style.count }, (_, index) => (
        <Piece key={index} index={index} count={style.count} style={style} progress={progress} width={appWidth} height={height} />
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  root: { ...StyleSheet.absoluteFill, overflow: 'hidden' },
  piece: { position: 'absolute' },
});
