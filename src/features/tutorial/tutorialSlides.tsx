import { t, type MessageKey } from '@/i18n';
import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { AppText, Icon } from '@/components/ui';
import { StageIcon } from '@/features/history/components/StageIcon';
import { STAGE_ICON_HEIGHT, imageSizeForInkHeight } from '@/features/history/stages';
import { APE_HEIGHT, APE_WIDTH, CARD_PADDING_BOTTOM, CARD_PADDING_X, CARD_RADIUS, PLAY_SIZE, USE_NATIVE_DRIVER } from '@/features/schedule/components/cardLayout';
import { RunningApe } from '@/features/schedule/components/RunningApe';
import { useReduceMotion } from '@/lib/reduceMotion';
import { useColors } from '@/theme';

// 1. 시작 — 계획표의 큰 카드(CurrentCard)와 같은 모양·크기: 제목, 가운데 흰 ▶ 원, 이름표 위·타이머 아래, 유인원이 선 바.
// ▶ 에서 파동이 퍼져 누르는 곳임을 알린다.
const StartSlide = () => {
  const colors = useColors();
  const [ring] = useState(() => new Animated.Value(0));
  const reduce = useReduceMotion();
  useEffect(() => {
    if (reduce) return;
    const wave = Animated.loop(
      Animated.sequence([
        Animated.delay(600),
        Animated.timing(ring, { toValue: 1, duration: 1100, easing: Easing.out(Easing.cubic), useNativeDriver: USE_NATIVE_DRIVER }),
        Animated.timing(ring, { toValue: 0, duration: 0, useNativeDriver: USE_NATIVE_DRIVER }),
      ]),
    );
    wave.start();
    return () => {
      wave.stop();
      ring.setValue(0);
    };
  }, [reduce, ring]);
  return (
    <View style={[styles.card, { backgroundColor: colors.cardBg }]}>
      <AppText variant="cardTitle" color="onCard" numberOfLines={1}>
        {t('tut.sampleTask')}
      </AppText>
      <View style={styles.play}>
        <Animated.View
          style={[
            styles.ring,
            {
              borderColor: colors.onCard,
              opacity: ring.interpolate({ inputRange: [0, 0.1, 1], outputRange: [0, 0.55, 0] }),
              transform: [{ scale: ring.interpolate({ inputRange: [0, 1], outputRange: [1, 1.9] }) }],
            },
          ]}
        />
        <View style={[styles.playCircle, { backgroundColor: colors.onCard }]}>
          <Svg width={40} height={40} viewBox="0 0 28 28">
            <Path d="M9 5.5L23 14L9 22.5Z" fill={colors.cardBg} stroke={colors.cardBg} strokeWidth={3} strokeLinejoin="round" />
          </Svg>
        </View>
      </View>
      <AppText variant="subtitle" color="onCardMuted">
        {t('card.untilDeadline')}
      </AppText>
      <AppText variant="numberLarge" color="onCard" style={styles.timer}>
        05:00
      </AppText>
      <View style={[styles.bar, { backgroundColor: colors.cardTrack }]}>
        <View style={styles.ape}>
          <RunningApe effort={0.3} moving color={colors.onCard} width={APE_WIDTH} />
        </View>
      </View>
    </View>
  );
};

// 2. 퇴화 — 다섯 단계. 달력의 단계 줄과 같은 그림을 두 배로 크게.
const DevolveSlide = () => (
  <View style={styles.devolve}>
    {[0, 1, 2, 3, 4].map((stage) => (
      <StageIcon
        key={stage}
        stage={stage}
        imageSize={imageSizeForInkHeight(stage, (STAGE_ICON_HEIGHT[stage] ?? 30) * 2)}
        tint={stage === 0 ? 'ink' : 'textTertiary'}
      />
    ))}
  </View>
);

// 3. 회복 — 3일을 이어서 지키면 한 단계 돌아온다.
const RecoverSlide = () => {
  const colors = useColors();
  return (
    <View style={styles.recover}>
      {[1, 2, 3].map((day) => (
        <View key={day} style={[styles.day, { backgroundColor: colors.doneCard }]}>
          <AppText variant="heading" color="onDone" maxFontSizeMultiplier={1}>
            {day}
          </AppText>
        </View>
      ))}
      <Icon name="arrowRight" size={22} color="textSecondary" />
      <StageIcon stage={0} imageSize={imageSizeForInkHeight(0, 72)} />
    </View>
  );
};

type Slide = { Illustration: () => React.JSX.Element; title: MessageKey; desc: MessageKey };
export const SLIDES: readonly Slide[] = [
  { Illustration: StartSlide, title: 'tut.slide1.title', desc: 'tut.slide1.desc' },
  { Illustration: DevolveSlide, title: 'tut.slide2.title', desc: 'tut.slide2.desc' },
  { Illustration: RecoverSlide, title: 'tut.slide3.title', desc: 'tut.slide3.desc' },
];

const styles = StyleSheet.create({
  card: { borderRadius: CARD_RADIUS, paddingHorizontal: CARD_PADDING_X, paddingTop: 21, paddingBottom: CARD_PADDING_BOTTOM },
  play: { alignSelf: 'center', marginVertical: 20, width: PLAY_SIZE, height: PLAY_SIZE },
  playCircle: { width: PLAY_SIZE, height: PLAY_SIZE, borderRadius: PLAY_SIZE / 2, alignItems: 'center', justifyContent: 'center' },
  ring: { position: 'absolute', width: PLAY_SIZE, height: PLAY_SIZE, borderRadius: PLAY_SIZE / 2, borderWidth: 2 },
  // 큰 숫자는 글자 안쪽 여백만큼 당겨서 이름표와 왼쪽 끝·간격을 맞춘다(CurrentCard와 같다).
  timer: { marginTop: -6, marginLeft: -1 },
  bar: { height: 4, marginTop: 18, borderRadius: 2 },
  // 발바닥(그림 높이의 96.9%)이 바 위에 닿는다.
  ape: { position: 'absolute', left: '8%', top: -APE_HEIGHT * 0.9686 },
  devolve: { flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between' },
  recover: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10 },
  day: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
});
