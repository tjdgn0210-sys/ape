import { Animated, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { AppText, Icon } from '@/components/ui';
import { t } from '@/i18n';
import { formatTimer } from '@/lib/time';
import { keepWordsOnWeb, layout, radii, useColors } from '@/theme';

import { CardProgressBar } from './CardProgressBar';
import { CARD_MIN, PLAY_SIZE } from './cardLayout';
import type { viewOf } from './cardView';

type CardBodyProps = {
  view: ReturnType<typeof viewOf>;
  finished: boolean;
  started: boolean;
  allStarted: boolean;
  done: boolean;
  showTapHint: boolean;
  seqActive: boolean;
  // 체크 배지가 튀어나오는 정도
  badge: Animated.Value;
  pulse: Animated.Value;
  cardMin: Animated.Value;
  readyHeight: number;
  // [건너뛰기]·[늦었어도 시작]
  onPress: () => void;
  // 남은 시간 바와 그 위 유인원
  percent: Animated.AnimatedInterpolation<string | number>;
  fall: Animated.Value | Animated.AnimatedInterpolation<string | number>;
  effort: number;
  walking: boolean;
  apeHidden: boolean;
};

// 카드 안 내용: 제목 줄, ▶, 타이머, 버튼, 남은 시간 바. 오늘 일정이 끝나면 가운데 정렬한 마무리 모습.
export const CardBody = ({
  view,
  finished,
  started,
  allStarted,
  done,
  showTapHint,
  seqActive,
  badge,
  pulse,
  cardMin,
  readyHeight,
  onPress,
  percent,
  fall,
  effort,
  walking,
  apeHidden,
}: CardBodyProps) => {
  const colors = useColors();
  const textColor = done ? 'onDone' : 'onCard';
  const labelColor = done ? 'onDone' : 'onCardMuted';
  const badgeTransform = [{ scale: badge }, { rotate: badge.interpolate({ inputRange: [0, 1], outputRange: ['-120deg', '0deg'] }) }];

  if (finished) {
    // 오늘 일정 끝: 가운데 정렬, 모두 제때 시작했으면 큰 체크(사용자 요청: 완료가 분명하게)
    return (
      <View style={styles.finished}>
        {allStarted ? (
          <Animated.View
            accessibilityLabel={t('card.allStartedA11y')}
            style={[styles.bigBadge, { backgroundColor: colors.onDone, transform: badgeTransform }]}
          >
            <Icon name="checkmark" size={34} color="doneCard" />
          </Animated.View>
        ) : null}
        <AppText variant="cardTitle" color={textColor} style={styles.finishedTitle}>
          {view.title}
        </AppText>
        <AppText variant="subtitle" color={labelColor} style={styles.finishedSub}>
          {view.label}
        </AppText>
      </View>
    );
  }

  return (
    <>
      <View style={[styles.top, view.action === 'now' && !view.ready && styles.topWrap]}>
        {/* 무슨 일인지가 가장 중요해서 긴 이름은 두 줄까지 보여 준다. */}
        <AppText variant="cardTitle" color={textColor} numberOfLines={2} style={[styles.title, keepWordsOnWeb()]}>
          {view.title}
        </AppText>
        {started ? (
          <Animated.View
            accessibilityLabel={t('card.startedA11y')}
            style={[styles.checkBadge, { backgroundColor: colors.onDone, transform: badgeTransform }]}
          >
            <Icon name="checkmark" size={18} color="doneCard" />
          </Animated.View>
        ) : null}
        {view.action === 'now' && !view.ready ? (
          // 아직 한참 남은 일정: 미리 시작할 수 있다는 글자만. 누르는 곳은 카드 전체(tapLayer)라 읽기 도구에는 숨긴다.
          <AppText variant="body" color="onCard" numberOfLines={1} accessibilityElementsHidden importantForAccessibility="no" style={styles.topText}>
            {t('action.now')}
          </AppText>
        ) : null}
        {view.action === 'skip' ? (
          <Pressable accessibilityRole="button" accessibilityLabel={t('action.skipA11y')} onPress={onPress} style={({ pressed }) => [styles.topButton, pressed && styles.pressed]}>
            <AppText variant="body" color="onCard" numberOfLines={1}>
              {t('action.skip')}
            </AppText>
          </Pressable>
        ) : null}
      </View>

      {view.ready ? (
        // 카드가 커지는 만큼만 자리가 벌어지며 ▶가 나타난다(카드 키와 같은 값을 쓴다).
        <Animated.View
          style={[
            styles.playArea,
            {
              opacity: cardMin.interpolate({ inputRange: [CARD_MIN, readyHeight], outputRange: [0, 1], extrapolate: 'clamp' }),
              minHeight: cardMin.interpolate({ inputRange: [CARD_MIN, readyHeight], outputRange: [0, showTapHint ? PLAY_AREA + HINT_AREA : PLAY_AREA], extrapolate: 'clamp' }),
            },
          ]}
        >
          {seqActive ? null : (
            <Animated.View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={[styles.play, { opacity: pulse }]}>
              <View style={[styles.playCircle, { backgroundColor: colors.onCard }]}>
                <Svg width={40} height={40} viewBox="0 0 28 28">
                  <Path d="M9 5.5L23 14L9 22.5Z" fill={colors.cardBg} stroke={colors.cardBg} strokeWidth={3} strokeLinejoin="round" />
                </Svg>
              </View>
              {showTapHint ? (
                <AppText variant="subtitle" color="onCard" numberOfLines={1}>
                  {t('card.tapHint')}
                </AppText>
              ) : null}
            </Animated.View>
          )}
        </Animated.View>
      ) : (
        <View style={styles.spacer} />
      )}

      {/* 이름표는 타이머 위에: 옆에 나란히 두면 좁은 화면·긴 언어·1시간 넘는 시간에서 서로 밀려 카드 밖으로 나간다. */}
      <View accessible accessibilityLabel={view.seconds === null ? view.label : `${view.label} ${formatTimer(view.seconds)}`}>
        <AppText variant="subtitle" color={labelColor}>
          {view.label}
        </AppText>
        {view.seconds !== null ? (
          <AppText variant="numberLarge" color={textColor} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.6} style={styles.timer}>
            {formatTimer(view.seconds)}
          </AppText>
        ) : null}
      </View>

      {view.action === 'late' ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('action.a11y', { title: view.title, action: t('action.late') })}
          onPress={onPress}
          style={({ pressed }) => [styles.lateButton, { backgroundColor: colors.onCard }, pressed && styles.pressed]}
        >
          <AppText variant="button" color="cardBg" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
            {t('action.late')}
          </AppText>
        </Pressable>
      ) : null}

      {view.progress !== null ? (
        <CardProgressBar percent={percent} fall={fall} done={done} effort={effort} walking={walking} apeHidden={apeHidden} />
      ) : null}
    </>
  );
};

// ▶가 들어갈 자리의 최소 높이(위아래 10씩)와 그 아래 안내 한 줄의 높이
const PLAY_AREA = PLAY_SIZE + 20;
const HINT_AREA = 28;
const TITLE_LINE = 34;

const styles = StyleSheet.create({
  top: { minHeight: TITLE_LINE, flexDirection: 'row', alignItems: 'center', gap: 12 },
  // 긴 이름은 한 줄을 다 쓰고 [지금 시작]이 아랫줄로 간다(좁은 화면에서 이름이 잘리지 않게).
  topWrap: { flexWrap: 'wrap', rowGap: 4 },
  // minWidth: 웹에서 긴 영어 단어가 옆의 [지금 시작]을 카드 밖으로 밀지 않게 한다.
  title: { flexShrink: 1, minWidth: 0 },
  checkBadge: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  topText: { marginLeft: 'auto', flexShrink: 0 },
  // 글자만 보이지만 누르는 칸은 48. 제목 줄의 높이는 그대로 두려고 넘치는 만큼 위아래를 겹친다.
  topButton: {
    marginLeft: 'auto',
    marginRight: -12,
    marginVertical: (TITLE_LINE - layout.hitTarget) / 2,
    minWidth: layout.hitTarget,
    height: layout.hitTarget,
    paddingHorizontal: 12,
    justifyContent: 'center',
  },
  pressed: { opacity: 0.6 },
  playArea: { flexGrow: 1, flexShrink: 0, flexBasis: 0, alignItems: 'center', justifyContent: 'center' },
  play: { alignItems: 'center', gap: 8 },
  playCircle: { width: PLAY_SIZE, height: PLAY_SIZE, borderRadius: PLAY_SIZE / 2, alignItems: 'center', justifyContent: 'center' },
  finished: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 6 },
  bigBadge: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
  finishedTitle: { textAlign: 'center' },
  finishedSub: { marginTop: 6, textAlign: 'center' },
  spacer: { flex: 1, minHeight: 8 },
  // 큰 숫자는 글자 안쪽 여백만큼 당겨서 이름표와 왼쪽 끝·간격을 맞춘다.
  timer: { marginTop: -2, marginLeft: -1 },
  lateButton: { marginTop: 10, height: layout.controlHeight, borderRadius: radii.button, paddingHorizontal: 12, alignItems: 'center', justifyContent: 'center' },
});
