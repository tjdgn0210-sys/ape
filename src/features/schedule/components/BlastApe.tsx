import { useEffect, useMemo, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, View, useWindowDimensions } from 'react-native';

import { useColors } from '@/theme';

import { planBlast } from '../blast';
import { useFlyStore, type Fly } from '../flyStore';
import { RunningApe } from './RunningApe';

const USE_NATIVE_DRIVER = Platform.OS !== 'web';

// 충격을 받는 순간 납작하게 눌리는 시간(ms). 이 짧은 눌림이 "맞았다"는 무게를 만든다(Estimate).
const SQUASH_MS = 110;
const STAR_MS = 520;

// 화면 가장자리에서 반짝 하고 사라지는 별(만화에서 날려 보낸 뒤 "반짝"). 가운데 점 + 십자 + 작은 대각선 둘.
const Twinkle = ({ x, y, progress, color }: { x: number; y: number; progress: Animated.Value; color: string }) => {
  const scale = progress.interpolate({ inputRange: [0, 0.22, 1], outputRange: [0.1, 1.25, 0] });
  const opacity = progress.interpolate({ inputRange: [0, 0.08, 0.7, 1], outputRange: [0, 1, 1, 0] });
  const rotate = progress.interpolate({ inputRange: [0, 1], outputRange: ['-25deg', '55deg'] });
  const bar = (length: number, width: number, deg: number) => (
    <View style={{ position: 'absolute', width, height: length, borderRadius: width / 2, backgroundColor: color, transform: [{ rotate: `${deg}deg` }] }} />
  );
  return (
    <Animated.View pointerEvents="none" style={[styles.star, { left: x - 20, top: y - 20, opacity, transform: [{ scale }, { rotate }] }]}>
      {bar(40, 4.5, 0)}
      {bar(40, 4.5, 90)}
      {bar(24, 3, 45)}
      {bar(24, 3, -45)}
      <View style={{ position: 'absolute', width: 9, height: 9, borderRadius: 4.5, backgroundColor: color }} />
    </Animated.View>
  );
};

// Pro "내려찍기" 시작 효과의 유인원: 맞는 순간 납작하게 눌렸다가 용수철처럼 튀어 올라 화면 밖으로 빙글빙글 돌며 작아져 사라진다.
// 시간은 하나의 값(p, 0~1)으로 모든 움직임을 이끈다(눌림 구간 + 날아가는 구간).
export const BlastApe = ({ fly }: { fly: Fly }) => {
  const colors = useColors();
  const screen = useWindowDimensions();
  const land = useFlyStore((state) => state.land);
  const height = (fly.width * 700) / 740;
  const blast = useMemo(
    () => planBlast(screen, { x: fly.x, y: fly.y }, { width: fly.width, height }),
    // 날기 시작할 때 한 번만 정한다
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [fly.id],
  );
  const [p] = useState(() => new Animated.Value(0));
  const [star] = useState(() => new Animated.Value(0));

  const total = SQUASH_MS + blast.durationMs;
  const squashEnd = SQUASH_MS / total;

  useEffect(() => {
    const animation = Animated.timing(p, { toValue: 1, duration: total, easing: Easing.linear, useNativeDriver: USE_NATIVE_DRIVER });
    animation.start(() => land(fly.id));
    // 화면 밖으로 나가는 순간 그 자리에서 별이 반짝인다.
    const timer = setTimeout(() => {
      star.setValue(0);
      Animated.timing(star, { toValue: 1, duration: STAR_MS, easing: Easing.out(Easing.cubic), useNativeDriver: USE_NATIVE_DRIVER }).start();
    }, SQUASH_MS + blast.exitT * blast.durationMs);
    return () => {
      animation.stop();
      clearTimeout(timer);
    };
  }, [p, star, total, blast.durationMs, blast.exitT, land, fly.id]);

  // 날아가는 구간의 표본(0~1)을 전체 시간(눌림 포함)에 옮긴다. 눌리는 동안은 제자리.
  const input = [0, ...blast.times.map((time) => squashEnd + time * (1 - squashEnd))];
  const translateX = p.interpolate({ inputRange: input, outputRange: [0, ...blast.xs] });
  const translateY = p.interpolate({ inputRange: input, outputRange: [0, ...blast.ys] });
  const scale = p.interpolate({ inputRange: input, outputRange: [1, ...blast.scales] });
  const rotate = p.interpolate({ inputRange: [0, squashEnd, 1], outputRange: ['0deg', '0deg', `${blast.spinDeg}deg`] });
  // 눌림(가로로 퍼지고 세로로 납작) → 튀어 나가는 순간 세로로 길게 늘어났다가 원래대로
  const squashY = p.interpolate({ inputRange: [0, squashEnd, squashEnd + 0.001, squashEnd + 0.09, 1], outputRange: [1, 0.34, 1.7, 1, 1] });
  const squashX = p.interpolate({ inputRange: [0, squashEnd, squashEnd + 0.001, squashEnd + 0.09, 1], outputRange: [1, 1.6, 0.6, 1, 1] });
  // 별은 화면 안쪽으로 조금 들여 둔다(가장자리에 반쪽만 걸리지 않게).
  const starX = Math.min(screen.width - 22, Math.max(22, blast.exit.x));
  const starY = Math.min(screen.height - 22, Math.max(22, blast.exit.y));

  return (
    <>
      <Animated.View
        pointerEvents="none"
        style={[styles.fly, { left: fly.x, top: fly.y, width: fly.width, height, transform: [{ translateX }, { translateY }, { rotate }, { scale }] }]}
      >
        <Animated.View style={{ width: fly.width, height, transformOrigin: '50% 100%', transform: [{ scaleX: squashX }, { scaleY: squashY }] }}>
          <RunningApe effort={0} moving={false} color={colors.ink} width={fly.width} />
        </Animated.View>
      </Animated.View>
      <Twinkle x={starX} y={starY} progress={star} color={colors.ink} />
    </>
  );
};

const styles = StyleSheet.create({
  fly: { position: 'absolute' },
  star: { position: 'absolute', width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
});
