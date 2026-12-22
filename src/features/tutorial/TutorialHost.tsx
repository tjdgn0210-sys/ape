import { t, type MessageKey } from '@/i18n';
import { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
  useWindowDimensions,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type ScrollViewInstance,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';

import { AppText, Button, Icon } from '@/components/ui';
import { StageIcon } from '@/features/history/components/StageIcon';
import { STAGE_ICON_HEIGHT, imageSizeForInkHeight } from '@/features/history/stages';
import { useIntroStore } from '@/features/intro/introStore';
import { APE_HEIGHT, APE_WIDTH, CARD_PADDING_BOTTOM, CARD_PADDING_X, CARD_RADIUS, PLAY_SIZE, USE_NATIVE_DRIVER } from '@/features/schedule/components/cardLayout';
import { RunningApe } from '@/features/schedule/components/RunningApe';
import { useSettingsStore } from '@/features/settings/settingsStore';
import { useHydrated } from '@/lib/useHydrated';
import { keepWordsOnWeb, layout, useColors } from '@/theme';

// 처음 쓰는 사용자에게 한 번 보여 주는 사용 방법 안내. 앱을 쓰면서 알 수 없는 것만 세 장: 카드 누르기 → 퇴화 → 회복.
// (시간·할 일·쉬는 시간은 그 화면에서 바로 보이므로 설명하지 않는다.)
// 옆으로 밀거나 [다음]으로 넘긴다. 첫 화면(걷는 유인원)이 끝난 뒤에 뜨고, 설정에서 다시 볼 수 있다.
const ENTER_MS = 380; // 안내가 떠오르는 시간
const EXIT_MS = 420; // 끝낼 때 사라지는 시간(살짝만)
// 넓은 화면에서는 앱과 같은 폭으로 가운데에 둔다(_layout의 MAX_APP_WIDTH와 같은 값).
const MAX_WIDTH = 520;

// 1. 시작 — 계획표의 큰 카드(CurrentCard)와 같은 모양·크기: 제목, 가운데 흰 ▶ 원, 이름표 위·타이머 아래, 유인원이 선 바.
// ▶ 에서 파동이 퍼져 누르는 곳임을 알린다.
const StartSlide = () => {
  const colors = useColors();
  const [ring] = useState(() => new Animated.Value(0));
  useEffect(() => {
    const wave = Animated.loop(
      Animated.sequence([
        Animated.delay(600),
        Animated.timing(ring, { toValue: 1, duration: 1100, easing: Easing.out(Easing.cubic), useNativeDriver: USE_NATIVE_DRIVER }),
        Animated.timing(ring, { toValue: 0, duration: 0, useNativeDriver: USE_NATIVE_DRIVER }),
      ]),
    );
    wave.start();
    return () => wave.stop();
  }, [ring]);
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
const SLIDES: readonly Slide[] = [
  { Illustration: StartSlide, title: 'tut.slide1.title', desc: 'tut.slide1.desc' },
  { Illustration: DevolveSlide, title: 'tut.slide2.title', desc: 'tut.slide2.desc' },
  { Illustration: RecoverSlide, title: 'tut.slide3.title', desc: 'tut.slide3.desc' },
];
const LAST = SLIDES.length - 1;

const Tutorial = () => {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const setSeen = useSettingsStore((state) => state.setTutorialSeen);
  const width = Math.min(useWindowDimensions().width, MAX_WIDTH);
  const pager = useRef<ScrollViewInstance>(null);
  const [index, setIndex] = useState(0);
  const last = index === LAST;

  // 보일 때 살짝 떠오르고, 끝낼 때 앞으로 살짝 다가오며 사라진다(사용자 요청: 너무 딱딱함).
  const [appear] = useState(() => new Animated.Value(0)); // 0 → 1 보이는 정도
  const closing = useRef(false);
  useEffect(() => {
    Animated.timing(appear, { toValue: 1, duration: ENTER_MS, easing: Easing.out(Easing.cubic), useNativeDriver: USE_NATIVE_DRIVER }).start();
  }, [appear]);
  const finish = () => {
    if (closing.current) return;
    closing.current = true;
    Animated.timing(appear, { toValue: 0, duration: EXIT_MS, easing: Easing.in(Easing.quad), useNativeDriver: USE_NATIVE_DRIVER }).start(() => setSeen(true));
  };

  // 지금 몇 장째인지는 실제로 밀린 거리로만 정한다. 손으로 밀든 [다음]을 누르든 같은 값이 된다.
  const goTo = (page: number) => pager.current?.scrollTo({ x: page * width, animated: true });
  const onScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) =>
    setIndex(Math.min(LAST, Math.max(0, Math.round(event.nativeEvent.contentOffset.x / width))));

  return (
    // 안드로이드 뒤로 가기: 앞 장으로, 첫 장에서는 안내를 끝낸다.
    <Modal visible transparent animationType="none" statusBarTranslucent onRequestClose={() => (index > 0 ? goTo(index - 1) : finish())}>
      <Animated.View
        style={[
          styles.root,
          {
            backgroundColor: colors.background,
            paddingTop: insets.top,
            paddingBottom: Math.max(insets.bottom + 9, 16),
            opacity: appear,
            // 사라질 때 살짝 커지며(앞으로 다가오며) 열린다. 처음 나타날 때는 반대로 살짝 큰 데서 제자리로 온다.
            transform: [{ scale: appear.interpolate({ inputRange: [0, 1], outputRange: [1.04, 1] }) }],
          },
        ]}
      >
        <View style={styles.top}>
          {/* 얇은 진행 막대: 지금 장까지 검게 */}
          <View style={styles.progress} accessible accessibilityLabel={t('step.a11y', { step: index + 1, total: SLIDES.length })}>
            {SLIDES.map((slide, page) => (
              <View key={slide.title} style={[styles.progressPart, { backgroundColor: page <= index ? colors.ink : colors.line }]} />
            ))}
          </View>
          {/* 마지막 장에는 [시작하기]와 하는 일이 같아서 숨긴다(자리는 남겨 막대 길이가 바뀌지 않게). */}
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('tut.skip')}
            accessibilityElementsHidden={last}
            importantForAccessibility={last ? 'no-hide-descendants' : 'auto'}
            disabled={last}
            onPress={finish}
            style={[styles.skip, last && styles.hidden]}
          >
            <AppText variant="body" color="textSecondary">
              {t('tut.skip')}
            </AppText>
          </Pressable>
        </View>

        <ScrollView ref={pager} horizontal pagingEnabled showsHorizontalScrollIndicator={false} bounces={false} scrollEventThrottle={16} onScroll={onScroll} style={styles.pager}>
          {SLIDES.map(({ Illustration, title, desc }) => (
            // 내용이 길거나 화면이 작으면 그 장만 위아래로 스크롤된다(잘리지 않게).
            <ScrollView key={title} style={{ width }} contentContainerStyle={styles.page} showsVerticalScrollIndicator={false} bounces={false}>
              {/* 그림은 제목·설명과 같은 말이라 화면 읽기에서는 건너뛴다. */}
              <View style={styles.illustration} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                <Illustration />
              </View>
              <AppText variant="heading" accessibilityRole="header" style={[styles.title, keepWordsOnWeb()]}>
                {t(title)}
              </AppText>
              <AppText variant="body" color="textSecondary" style={[styles.desc, keepWordsOnWeb()]}>
                {t(desc)}
              </AppText>
            </ScrollView>
          ))}
        </ScrollView>

        <View style={styles.controls}>
          <Button label={t(last ? 'tut.begin' : 'common.next')} onPress={last ? finish : () => goTo(index + 1)} />
        </View>
      </Animated.View>
    </Modal>
  );
};

// 보일 때만 새로 만든다. 그래서 설정에서 다시 볼 때도 늘 첫 장부터 시작한다.
export const TutorialHost = () => {
  const ready = useHydrated(useSettingsStore);
  const seen = useSettingsStore((state) => state.tutorialSeen);
  const introDone = useIntroStore((state) => state.done);
  return ready && !seen && introDone ? <Tutorial /> : null;
};

const styles = StyleSheet.create({
  root: { flex: 1, width: '100%', maxWidth: MAX_WIDTH, alignSelf: 'center' },
  top: { height: 48, paddingHorizontal: layout.screenMargin, flexDirection: 'row', alignItems: 'center', gap: 16 },
  progress: { flex: 1, flexDirection: 'row', gap: 6 },
  progressPart: { flex: 1, height: 4, borderRadius: 2 },
  skip: { height: 48, justifyContent: 'center' },
  hidden: { opacity: 0 },
  pager: { flex: 1 },
  page: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: layout.screenMargin, paddingVertical: 16 },
  // 세 장의 그림 칸 높이가 같아서, 옆으로 밀어도 제목의 높이가 그대로다.
  illustration: { minHeight: 288, justifyContent: 'center' },
  title: { marginTop: 24, textAlign: 'center' },
  desc: { marginTop: 8, textAlign: 'center' },
  controls: { paddingTop: 8, paddingHorizontal: layout.screenMargin },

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
