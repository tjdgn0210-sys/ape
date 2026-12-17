import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, StyleSheet } from 'react-native';

import { PURCHASES_ENABLED } from './purchases';
import { QUAKE_MS, quakeFrames } from './quake';
import { rumble, useQuakeStore } from './quakeStore';

const USE_NATIVE_DRIVER = Platform.OS !== 'web';

// 앱 화면 전체를 감싸서 지진(Pro "내려찍기")이 일어나면 흔들어 준다. 평소에는 아무 일도 하지 않는다.
// "동작 줄이기"(접근성)를 켠 기기에서는 흔들지도 진동하지도 않는다.
export const QuakeHost = ({ children }: { children: ReactNode }) => {
  const id = useQuakeStore((state) => state.id);
  // 평소(지진이 없을 때)는 곡선의 끝(1)에 있어야 한다. 끝은 정확히 0이라 화면이 제자리에 있다. 곡선의 처음(0)은 첫 흔들림이라 0이 아니다.
  const [q] = useState(() => new Animated.Value(1));
  const frames = useMemo(() => quakeFrames(), []);

  useEffect(() => {
    if (id === 0) return;
    let cancelled = false;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((reduce) => {
        if (cancelled || reduce) return;
        rumble();
        q.setValue(0);
        Animated.timing(q, { toValue: 1, duration: QUAKE_MS, easing: Easing.linear, useNativeDriver: USE_NATIVE_DRIVER }).start();
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [id, q]);

  useEffect(() => () => q.stopAnimation(), [q]);

  const translateX = q.interpolate({ inputRange: frames.times, outputRange: frames.xs });
  const translateY = q.interpolate({ inputRange: frames.times, outputRange: frames.ys });
  const rotate = q.interpolate({ inputRange: frames.times, outputRange: frames.rots.map((deg) => `${deg}deg`) });

  // 결제를 붙이기 전에는 지진이 일어날 일이 없으니 화면을 감싸지도 않는다(앱은 이 파일이 없을 때와 똑같이 그려진다).
  if (!PURCHASES_ENABLED) return <>{children}</>;
  return <Animated.View style={[styles.fill, { transform: [{ translateX }, { translateY }, { rotate }] }]}>{children}</Animated.View>;
};

const styles = StyleSheet.create({
  fill: { flex: 1, width: '100%' },
});
