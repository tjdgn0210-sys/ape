import { Animated, StyleSheet, View } from 'react-native';

import { useColors } from '@/theme';

import { RunningApe } from './RunningApe';
import { APE_WIDTH, APE_HEIGHT } from './cardLayout';

type CardProgressBarProps = {
  percent: Animated.AnimatedInterpolation<string | number>;
  fall: Animated.Value | Animated.AnimatedInterpolation<string | number>;
  done: boolean;
  effort: number;
  walking: boolean;
  apeHidden: boolean;
};

// 남은 시간 바와 그 위를 걷는 유인원
export const CardProgressBar = ({ percent, fall, done, effort, walking, apeHidden }: CardProgressBarProps) => {
  const colors = useColors();
  return (
    <View style={styles.bar}>
      <View style={[styles.track, { backgroundColor: done ? colors.doneTrack : colors.cardTrack }]} />
      <Animated.View style={[styles.fill, { width: percent, backgroundColor: done ? colors.doneFill : colors.cardFill }]} />
      {/* 위치(JS 구동)와 떨어지기(네이티브)를 서로 다른 View에 둔다. 한 View에 섞으면 오류가 난다. */}
      {apeHidden ? null : (
        <Animated.View style={[styles.ape, { left: percent }]}>
          <Animated.View style={{ transform: [{ translateY: fall }] }}>
            <RunningApe effort={effort} moving={walking} color={colors.onCard} width={APE_WIDTH} />
          </Animated.View>
        </Animated.View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  // 바 위의 유인원(약 19pt)이 왼쪽에 있는 숫자에 닿지 않는 간격
  bar: { height: 4, marginTop: 22 },
  track: { position: 'absolute', left: 0, right: 0, top: 0, height: 4, borderRadius: 2 },
  fill: { position: 'absolute', left: 0, top: 0, height: 4, borderRadius: 2 },
  // 발이 진행 바 위에 닿도록 그림 높이의 96.9% 지점(발바닥)을 바 위쪽에 맞춘다.
  ape: { position: 'absolute', top: -APE_HEIGHT * 0.9686, width: APE_WIDTH, height: APE_HEIGHT, marginLeft: -APE_WIDTH / 2 },
});
