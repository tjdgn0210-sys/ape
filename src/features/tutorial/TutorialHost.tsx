import { t } from '@/i18n';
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

import { AppText, Button } from '@/components/ui';
import { useIntroStore } from '@/features/intro/introStore';
import { USE_NATIVE_DRIVER } from '@/features/schedule/components/cardLayout';
import { useSettingsStore } from '@/features/settings/settingsStore';
import { useReduceMotion } from '@/lib/reduceMotion';
import { useHydrated } from '@/lib/useHydrated';
import { keepWordsOnWeb, layout, useColors } from '@/theme';

import { SLIDES } from './tutorialSlides';

// 처음 쓰는 사용자에게 한 번 보여 주는 사용 방법 안내. 앱을 쓰면서 알 수 없는 것만 세 장: 카드 누르기 → 퇴화 → 회복.
// (시간·할 일·쉬는 시간은 그 화면에서 바로 보이므로 설명하지 않는다.)
// 옆으로 밀거나 [다음]으로 넘긴다. 첫 화면(걷는 유인원)이 끝난 뒤에 뜨고, 설정에서 다시 볼 수 있다.
const ENTER_MS = 380; // 안내가 떠오르는 시간
const NEXT_LOCK_MS = 500; // [다음]을 누른 뒤 다음 누름을 받기까지(Estimate)
const EXIT_MS = 420; // 끝낼 때 사라지는 시간(살짝만)
// 넓은 화면에서는 앱과 같은 폭으로 가운데에 둔다(_layout의 MAX_APP_WIDTH와 같은 값).
const MAX_WIDTH = 520;

const LAST = SLIDES.length - 1;

const Tutorial = () => {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const setSeen = useSettingsStore((state) => state.setTutorialSeen);
  const width = Math.min(useWindowDimensions().width, MAX_WIDTH);
  const pager = useRef<ScrollViewInstance>(null);
  const [index, setIndex] = useState(0);
  const last = index === LAST;
  // "동작 줄이기"면 옆으로 밀지 않고 바로 다음 장을 보인다.
  const reduce = useReduceMotion();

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
  // 넘어가는 중에 또 누르면 한 장을 건너뛰거나 마지막 장을 못 보고 끝나므로 무시한다.
  const moving = useRef(false);
  const pressNext = () => {
    if (moving.current) return;
    moving.current = true;
    setTimeout(() => {
      moving.current = false;
    }, NEXT_LOCK_MS);
    if (last) finish();
    else goTo(index + 1);
  };
  const goTo = (page: number) => pager.current?.scrollTo({ x: page * width, animated: !reduce });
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
            transform: [{ scale: appear.interpolate({ inputRange: [0, 1], outputRange: [reduce ? 1 : 1.04, 1] }) }],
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
          <Button label={t(last ? 'tut.begin' : 'common.next')} onPress={pressNext} />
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
});
