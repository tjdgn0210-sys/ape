import { Animated } from 'react-native';

import { useColors } from '@/theme';

import { HumanFigure } from './HumanFigure';
import { HUMAN_HEIGHT, HIP_OFF } from './cardLayout';
import type { useKickSequence } from './useKickSequence';

// 벽을 뚫고 나온 사람: 유인원을 걷어찬 뒤에는 남은 시간 바 위를 걷는다.
export const KickingHuman = ({ human }: { human: ReturnType<typeof useKickSequence>['human'] }) => {
  const colors = useColors();
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        bottom: Animated.add(human.hipBottom, -HUMAN_HEIGHT * HIP_OFF),
        opacity: human.opacity,
        left: human.left,
        width: human.width,
        height: HUMAN_HEIGHT,
        marginLeft: -human.width / 2,
        transform: [{ rotate: human.tilt.interpolate({ inputRange: [-90, 90], outputRange: ['-90deg', '90deg'] }) }, { scale: human.scale }],
        transformOrigin: `50% ${(1 - HIP_OFF) * 100}%`,
      }}
    >
      <HumanFigure
        mode={human.mode}
        height={HUMAN_HEIGHT}
        color={colors.onCard}
        flip={human.flip}
        onContact={human.onContact}
        onDone={human.onDone}
      />
    </Animated.View>
  );
};
