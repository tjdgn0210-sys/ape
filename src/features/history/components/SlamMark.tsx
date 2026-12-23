import { useEffect, useState } from 'react';
import { Animated, Easing, Platform, StyleSheet, View } from 'react-native';

import { isReduceMotion } from '@/lib/reduceMotion';
import { useLatest } from '@/lib/useLatest';
import { useColors } from '@/theme';

import { STAGE_ICON_HEIGHT, imageSizeForInkHeight } from '../stages';

import { StageIcon } from './StageIcon';

const MARK_FALLBACK_HEIGHT = 28;

const USE_NATIVE_DRIVER = Platform.OS !== 'web';
const SLAM_DELAY_MS = 450; // 화면이 넘어오는 동안 기다린다
const SLAM_FROM_Y = -240;
const SLAM_FROM_SCALE = 3.2;

export type SlamAnim = { drop: Animated.Value; squash: Animated.Value; ring: Animated.Value; shake: Animated.Value };

// 떨어지기(가속) → 박히는 순간 납작해졌다 돌아오기 + 충격 원 퍼짐 + 달력 전체 흔들림. "동작 줄이기"면 처음부터 놓인 모습.
export const useSlam = (active: boolean, onEnd: (() => void) | undefined): SlamAnim => {
  const [drop] = useState(() => new Animated.Value(active && !isReduceMotion() ? 0 : 1));
  const [squash] = useState(() => new Animated.Value(1));
  const [ring] = useState(() => new Animated.Value(0));
  const [shake] = useState(() => new Animated.Value(0));
  const onEndRef = useLatest(onEnd);

  useEffect(() => {
    if (!active) return;
    if (isReduceMotion()) {
      drop.setValue(1);
      onEndRef.current?.();
      return;
    }
    drop.setValue(0);
    ring.setValue(0);
    const t = (value: Animated.Value, toValue: number, duration: number, easing = Easing.linear) =>
      Animated.timing(value, { toValue, duration, easing, useNativeDriver: USE_NATIVE_DRIVER });
    const animation = Animated.sequence([
      Animated.delay(SLAM_DELAY_MS),
      t(drop, 1, 430, Easing.in(Easing.cubic)),
      Animated.parallel([
        Animated.sequence([t(squash, 0.55, 60, Easing.out(Easing.quad)), t(squash, 1, 260, Easing.out(Easing.back(3)))]),
        t(ring, 1, 450, Easing.out(Easing.cubic)),
        Animated.sequence([t(shake, 7, 45), t(shake, -6, 55), t(shake, 4, 55), t(shake, -2, 55), t(shake, 0, 55)]),
      ]),
    ]);
    animation.start(({ finished }) => {
      if (finished) onEndRef.current?.();
    });
    return () => {
      animation.stop();
      // 도중에 달을 넘기면 달력이 옆으로 밀린 채 멈추므로 제자리로 돌려놓는다.
      drop.setValue(1);
      squash.setValue(1);
      ring.setValue(0);
      shake.setValue(0);
    };
  }, [active, drop, squash, ring, shake, onEndRef]);

  return { drop, squash, ring, shake };
};

export const SlamMark = ({ stage, anim }: { stage: number; anim: SlamAnim }) => {
  const colors = useColors();
  const translateY = anim.drop.interpolate({ inputRange: [0, 1], outputRange: [SLAM_FROM_Y, 0] });
  const scale = anim.drop.interpolate({ inputRange: [0, 1], outputRange: [SLAM_FROM_SCALE, 1] });
  const opacity = anim.drop.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0, 1, 1] });
  const ringScale = anim.ring.interpolate({ inputRange: [0, 1], outputRange: [0.3, 2.4] });
  const ringOpacity = anim.ring.interpolate({ inputRange: [0, 0.1, 1], outputRange: [0, 0.8, 0] });
  // 납작해질 때 옆으로 퍼진다.
  const squashX = anim.squash.interpolate({ inputRange: [0.55, 1], outputRange: [1.35, 1] });

  return (
    <View style={styles.mark} pointerEvents="none">
      <Animated.View
        style={[styles.ring, { borderColor: colors.ink, opacity: ringOpacity, transform: [{ scale: ringScale }] }]}
      />
      <Animated.View style={{ opacity, transform: [{ translateY }, { scale }] }}>
        <Animated.View style={{ transform: [{ scaleX: squashX }, { scaleY: anim.squash }] }}>
          <StageIcon stage={stage} imageSize={markSize(stage)} />
        </Animated.View>
      </Animated.View>
    </View>
  );
};

// 실패한 날 = 그날로 퇴화한 단계의 그림(그 달 k번째 실패 = 단계 k, 4번째 이후 = 유인원).
// 날짜 숫자 자리에 그린다. 크기는 위 단계 줄의 그림과 같다(사용자 요청: 현대인 최대 → 갈수록 작게, STAGE_ICON_HEIGHT).
export const markSize = (stage: number) => imageSizeForInkHeight(stage, STAGE_ICON_HEIGHT[stage] ?? MARK_FALLBACK_HEIGHT);

const styles = StyleSheet.create({
  mark: { position: 'absolute', justifyContent: 'center', alignItems: 'center' },
  ring: { position: 'absolute', width: 34, height: 34, borderRadius: 17, borderWidth: 2 },
});
