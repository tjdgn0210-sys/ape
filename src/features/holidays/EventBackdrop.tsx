import { useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, StyleSheet, View, useWindowDimensions } from 'react-native';
import Svg from 'react-native-svg';

import { specialDayOf } from './holidays';
import { MOTIF_STYLES, type MotifStyle } from './motifShapes';
import { useTodayStore } from './todayStore';

const LOOP_MS = 26_000;
const PIECE_OPACITY = 0.5;
const HERO_OPACITY = 0.2;
const HERO_SIZE = 150;
const REFRESH_MS = 30_000;

// 글자를 가리지 않게 조각은 양옆 가장자리에 더 많이 두고, 제목 자리(왼쪽 위)는 비운다(0~1, 화면 폭 비율).
const X = [0, 0.9, 0.16, 1, 0.97, 0.72, 0.1, 0.68, 0.93, 0.02, 0.5, 0.86, 0.22, 0.75] as const;
const Y = [0.16, 0.13, 0.32, 0.47, 0.62, 0.03, 0.74, 0.2, 0.86, 0.52, 0.9, 0.3, 0.6, 0.72] as const;

type PieceProps = { index: number; style: MotifStyle; progress: Animated.Value; width: number; height: number };

// 모든 조각이 애니메이션 값 하나(0→1 반복)를 나눠 쓴다. 조각마다 시작 자리와 흔들리는 폭만 다르다.
const Piece = ({ index, style, progress, width, height }: PieceProps) => {
  const size = style.size * (0.75 + ((index * 37) % 50) / 100);
  const left = (X[index % X.length] ?? 0) * (width - size);
  const y = (Y[index % Y.length] ?? 0) * height;
  const sway = 6 + (index % 4) * 4;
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
      ? progress.interpolate({ inputRange: [0, 0.25, 0.5, 0.75, 1], outputRange: [0, -sway, 0, sway, 0] })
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

// 쉬는 날·이벤트에 화면 뒤로 얕게 깔리는 그림. 평범한 날에는 아무것도 그리지 않는다.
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
      {style.hero !== undefined ? (
        <View style={styles.hero}>
          <Svg width={HERO_SIZE} height={HERO_SIZE} viewBox="0 0 24 24">
            {style.hero}
          </Svg>
        </View>
      ) : null}
      {Array.from({ length: style.count }, (_, index) => (
        <Piece key={index} index={index} style={style} progress={progress} width={appWidth} height={height} />
      ))}
    </View>
  );
};

const styles = StyleSheet.create({
  root: { ...StyleSheet.absoluteFill, overflow: 'hidden' },
  piece: { position: 'absolute' },
  hero: { position: 'absolute', right: -18, bottom: 96, opacity: HERO_OPACITY },
});
