import { useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';

import { useColors } from '@/theme';

import { BURST_RAYS, CARD_RADIUS, USE_NATIVE_DRIVER } from './cardLayout';

type Point = { x: number; y: number };

// 누른 자리에서 퍼지는 파동(링 두 개)과 벽이 깨지는 금. origin은 초록 확산의 시작점도 된다.
export const useCardWave = () => {
  const [origin, setOrigin] = useState<Point | null>(null);
  const [ringA] = useState(() => new Animated.Value(0));
  const [ringB] = useState(() => new Animated.Value(0));
  const [burst] = useState(() => new Animated.Value(0));

  const startWave = (point: Point | null) => {
    setOrigin(point);
    ringA.setValue(0);
    ringB.setValue(0);
    Animated.parallel([
      Animated.timing(ringA, { toValue: 1, duration: 900, easing: Easing.out(Easing.cubic), useNativeDriver: USE_NATIVE_DRIVER }),
      Animated.sequence([
        Animated.delay(160),
        Animated.timing(ringB, { toValue: 1, duration: 900, easing: Easing.out(Easing.cubic), useNativeDriver: USE_NATIVE_DRIVER }),
      ]),
    ]).start();
    burst.setValue(0);
    Animated.timing(burst, { toValue: 1, duration: 650, easing: Easing.out(Easing.cubic), useNativeDriver: USE_NATIVE_DRIVER }).start();
  };

  return { origin, ringA, ringB, burst, startWave };
};

type CardBackgroundProps = {
  wave: ReturnType<typeof useCardWave>;
  cardWidth: number;
  cardHeight: number;
  // 초록 확산 정도(0~1)
  doneFill: Animated.Value;
};

// 카드 배경: 검은 바탕 위에 초록 원이 퍼진다(카드 모양 밖은 잘라 낸다).
export const CardBackground = ({ wave, cardWidth, cardHeight, doneFill }: CardBackgroundProps) => {
  const colors = useColors();
  const { origin, ringA, ringB, burst } = wave;
  // 오른쪽 위에서 카드의 먼 모서리까지 닿는 원(지름 = 대각선의 2배)
  const ripple = 2 * Math.hypot(cardWidth, cardHeight) + 40;
  const fillOrigin = origin ?? { x: Math.max(0, cardWidth - 52), y: 38 };

  return (
    <View pointerEvents="none" style={[styles.background, { backgroundColor: colors.cardBg }]}>
      <Animated.View
        style={{
          position: 'absolute',
          width: ripple,
          height: ripple,
          borderRadius: ripple / 2,
          left: fillOrigin.x - ripple / 2,
          top: fillOrigin.y - ripple / 2,
          backgroundColor: colors.doneCard,
          opacity: doneFill.interpolate({ inputRange: [0, 0.05, 1], outputRange: [0, 1, 1] }),
          transform: [{ scale: doneFill }],
        }}
      />
      {origin !== null
        ? [ringA, ringB].map((ring, index) => (
            <Animated.View
              key={index}
              style={{
                position: 'absolute',
                width: ripple,
                height: ripple,
                borderRadius: ripple / 2,
                left: origin.x - ripple / 2,
                top: origin.y - ripple / 2,
                borderWidth: 3,
                borderColor: colors.onCard,
                opacity: ring.interpolate({ inputRange: [0, 0.1, 1], outputRange: [0, 0.55, 0] }),
                transform: [{ scale: ring.interpolate({ inputRange: [0, 1], outputRange: [0.02, 1] }) }],
              }}
            />
          ))
        : null}
      {/* 벽이 깨지는 금: 누른 자리에서 사방으로 퍼지며 사라진다. */}
      {origin !== null
        ? Array.from({ length: BURST_RAYS }, (_, index) => (
            <Animated.View
              key={`ray-${index}`}
              style={{
                position: 'absolute',
                left: origin.x - 1.5,
                top: origin.y - 12,
                width: 3,
                height: 24,
                borderRadius: 2,
                backgroundColor: colors.onCard,
                opacity: burst.interpolate({ inputRange: [0, 0.12, 1], outputRange: [0, 0.9, 0] }),
                transform: [
                  { rotate: `${(360 / BURST_RAYS) * index + (index % 2 === 0 ? 8 : -6)}deg` },
                  { translateY: burst.interpolate({ inputRange: [0, 1], outputRange: [-6, -(index % 3 === 0 ? 86 : 62)] }) },
                  { scaleY: burst.interpolate({ inputRange: [0, 1], outputRange: [0.4, 1.4] }) },
                ],
              }}
            />
          ))
        : null}
    </View>
  );
};

const styles = StyleSheet.create({
  background: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: CARD_RADIUS, overflow: 'hidden' },
});
