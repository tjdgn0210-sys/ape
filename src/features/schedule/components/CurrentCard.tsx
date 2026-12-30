import { t } from '@/i18n';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Pressable, StyleSheet, useWindowDimensions, type GestureResponderEvent, type ViewInstance } from 'react-native';

import { isReduceMotion } from '@/lib/reduceMotion';
import { useLatest } from '@/lib/useLatest';
import { closeConfirm, showConfirm, type ConfirmRequest } from '@/features/confirm/confirmStore';
import { formatClockLabel, secondOfDayOf } from '@/lib/time';

import type { NowState } from '../resolveNow';
import { useFlyStore } from '../flyStore';
import { CardBackground, useCardWave } from './CardBackground';
import { CardBody } from './CardBody';
import { KickingHuman } from './KickingHuman';
import { useKickSequence } from './useKickSequence';
import { APE_WIDTH, APE_HEIGHT, HOLD_LIMIT_MS, CARD_RADIUS, CARD_PADDING_X, CARD_PADDING_BOTTOM, BAR_HEIGHT } from './cardLayout';
import { effortOf, isAllStarted, isWalking, needsEarlyConfirm, readyCardHeight, viewOf } from './cardView';
import { useStartDrop, useSmoothProgress, useDoneTransition, useEnterOnChange, usePulse, useCardGrow } from './cardAnimations';

type CurrentCardProps = {
  state: NowState;
  nowSec: number;
  // [시작]을 누른 시각(하루 중 초). 시작 시각부터 5분 안에 누르면 성공으로 기록된다.
  onStart: (taskId: string, atSec: number) => void;
  // [지금 시작]: 시작 시각 전에 미리 시작한다(일정을 지금으로 당긴다).
  onStartNow: (atSec: number, taskId: string) => void;
  // [늦었어도 시작]: 5분이 지난 뒤 누른다(성공은 아니고 기록만 남는다).
  onLateStart: (taskId: string, atSec: number) => void;
  // [건너뛰기]: 지금 휴식을 끝내고 일정을 앞당긴다. 다음 할 일은 지금부터 5분 안에 [시작]을 눌러야 성공이다.
  onSkipBreak: (atSec: number) => void;
  // UX-06A: 처음 시작에 성공하기 전까지만 ▶ 아래에 안내 한 줄을 보인다(카드 전체를 누르는 건 늘 같다).
  showTapHint?: boolean;
  // 오늘이 쉬는 날: 놓치거나 늦어도 지킨 날이라 늦었다는 표시를 하지 않는다.
  rest?: boolean;
};

// 모양은 하나: 흰 채움 = 지금 할 일 하나(▶, 늦었어도 시작), 글자만 = 해도 되는 일(지금 시작, 건너뛰기. 되묻는다), 버튼 없음 = 할 것 없음.
// 누를 때가 됐을 때만(view.ready) 카드가 커진다. 글자 크기 설정에 따라 커질 수 있어서 위에서부터 쌓는다.
export const CurrentCard = ({ state: liveState, nowSec, onStart, onStartNow, onLateStart, onSkipBreak, showTapHint = true, rest = false }: CurrentCardProps) => {
  const readyHeight = readyCardHeight(useWindowDimensions().height);
  // 카드를 눌러 시작하면 시작은 누른 순간 바로 저장하고(연출 중 화면을 떠나도 기록이 남게), 사람이 유인원을 걷어차는 순간까지는
  // 누르기 전 모습을 그대로 보여 준다. 걷어차면 실제 상태(시작한 초록 카드)로 바뀐다.
  const [heldState, setHeldState] = useState<NowState | null>(null);
  const state = heldState ?? liveState;
  // 연출이 중간에 끊겨도(걷어차는 순간이 안 오면) 누르기 전 모습에 멈춰 있지 않게 일정 시간 뒤 실제 상태로 돌아간다.
  useEffect(() => {
    if (heldState === null) return;
    const id = setTimeout(() => setHeldState(null), HOLD_LIMIT_MS);
    return () => clearTimeout(id);
  }, [heldState]);
  const view = viewOf(state, nowSec, rest);
  const { percent, raw: progressValue } = useSmoothProgress(view.progress ?? 0);
  const { fall, thud, clipping } = useStartDrop();
  const effort = effortOf(state, view.progress, view.seconds);
  const cardRef = useRef<ViewInstance>(null);
  const launch = useFlyStore((s) => s.launch);
  // 일정을 구분하는 값(휴식을 건너뛰면 일정 시각이 앞당겨지므로 시각이 아니라 할 일 id로 구분한다)
  const itemKey =
    state.kind === 'finished' ? 'finished' : state.item.kind === 'task' ? `task-${state.item.taskId}` : `break-${state.item.startMin}`;
  // 시작한 일정에서는 유인원이 이미 날아가 버렸으므로 바만 움직인다(시작을 누른 순간 날아간다).
  const started = state.kind === 'task' && state.status === 'running';
  // 발에 차여 날아간 유인원은 바에서 사라진다(일정이 바뀌면 다시 나온다).
  const [apeGone, setApeGone] = useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- 일정이 바뀌면 유인원을 다시 보이게 한다.
  useEffect(() => setApeGone(false), [itemKey]);
  // 휴식 중에는 유인원이 걸을 필요가 없어서 그리지 않고 바만 움직인다(사용자 요청).
  const apeHidden = started || state.kind === 'break' || apeGone;
  // 시작하기 전(시작 마감 중·시작 시각 전)에는 카드 아무 곳이나 눌러도 시작된다(사용자 요청). 놓친 일정([늦었어도 시작])은 실수로 누르지 않게 버튼만.
  const tapStart = view.action === 'start' || view.action === 'now';
  const pending = view.action === 'start';
  const pulse = usePulse(pending);
  const cardMin = useCardGrow(view.ready, readyHeight);
  const wave = useCardWave();
  // 시작한 일정(또는 오늘 일을 모두 제때 시작함)이면 카드가 초록색이 되고 제목 옆에 체크가 붙는다.
  const allStarted = isAllStarted(state);
  const done = started || allStarted;
  const enterStyle = useEnterOnChange(itemKey);
  const { fill: doneFill, pop, badge } = useDoneTransition(done);
  const [cardSize, setCardSize] = useState({ width: 0, height: 0 });

  const launchApe = () => {
    const progress = view.progress ?? 0;
    // 카드의 화면 위치를 재서 바 위 유인원 자리에서 날린다. 일찍 누를수록(마감까지 많이 남을수록) 세게 날아간다.
    cardRef.current?.measureInWindow((x, y, width, height) => {
      launch({
        x: x + CARD_PADDING_X + progress * (width - CARD_PADDING_X * 2) - APE_WIDTH / 2,
        y: y + height - CARD_PADDING_BOTTOM - BAR_HEIGHT - APE_HEIGHT * 0.9686,
        width: APE_WIDTH,
        power: 1 - progress,
        kick: true,
      });
    });
  };

  // 누른 순간의 시각. 화면에 보이던 초와 1초 안쪽이면 보이던 값을 쓴다(00:01을 보고 눌렀는데 늦은 것이 되지 않게).
  // 더 벌어졌으면(앱이 뒤에 있다가 돌아온 직후, 오래 떠 있던 확인창) 실제 시각을 쓴다. 옛 시각이면 놓친 일이 성공이 된다.
  const pressedSec = () => {
    const actual = secondOfDayOf(new Date());
    return Math.abs(actual - nowSec) <= 1 ? nowSec : actual;
  };

  // 이 카드가 띄운 확인창. 카드가 사라지면(알림을 눌러 화면을 새로 여는 등) 같이 닫는다.
  const asked = useRef<ConfirmRequest | null>(null);
  const askedAbout = useRef<'skip' | 'now'>('skip');
  useEffect(() => () => closeConfirm(asked.current), []);
  // 창을 띄워 둔 사이 휴식이 끝났거나 시작을 놓쳤으면 눌러도 할 일이 없다. 다음 일정 카드를 가리지 않게 닫는다.
  useEffect(() => {
    if (askedAbout.current === 'skip' ? view.action !== 'skip' : !tapStart) closeConfirm(asked.current);
  }, [view.action, tapStart]);

  // 상태에 따라 할 일 하나를 한다. 저장만 하고 화면 연출은 하지 않는다.
  const record = () => {
    if (view.action === 'skip') {
      // 되돌릴 수 없고 다음 일정의 5분이 바로 시작되므로 한 번 되묻는다(카드를 스크롤하다 잘못 닿는 경우 방지).
      // 확인창이 떠 있는 동안 시간이 흘렀으니 누른 순간의 시각으로 건너뛴다(그 사이 휴식이 끝났으면 아무것도 하지 않는다).
      askedAbout.current = 'skip';
      asked.current = showConfirm(t('skip.title'), t('skip.body'), [
        { text: t('common.cancel'), style: 'cancel' },
        { text: t('action.skip'), onPress: () => onSkipBreak(secondOfDayOf(new Date())) },
      ]);
      return;
    }
    const atSec = pressedSec();
    if (state.kind === 'before' && view.action === 'now' && state.item.kind === 'task') {
      // 누르는 사이 시작 시각이 됐으면 미리 시작이 아니라 제때 시작이다.
      if (atSec < state.item.startMin * 60) onStartNow(atSec, state.item.taskId);
      else onStart(state.item.taskId, atSec);
      return;
    }
    if (state.kind !== 'task') return;
    if (view.action === 'start' && state.status === 'pending') {
      onStart(state.item.taskId, atSec);
    } else if (view.action === 'late' && state.status === 'missed') {
      onLateStart(state.item.taskId, atSec);
    }
  };

  // 사람이 나와 유인원을 걷어차고 돌아가는 연출(useKickSequence). 시작 기록은 누를 때 바로 저장한다.
  const kick = useKickSequence({
    cardSize,
    progressValue,
    started,
    onFinish: () => {
      setHeldState(null);
      // 시작한 카드에서는 어차피 그리지 않는다. 미리 보기처럼 카드가 그대로 시작 전이면 다음 연출을 위해 유인원이 다시 나온다.
      setApeGone(false);
    },
  });

  const runKick = (point: { x: number; y: number } | null) => {
    if (kick.isRunning()) return;
    // 앱이 막 돌아와 화면이 아직 옛 시각일 때 눌렀는데 실제로는 마감이 지났으면, 기록되지 않으므로 성공한 연출도 하지 않는다.
    if (state.kind === 'task' && state.status === 'pending' && pressedSec() >= state.deadlineSec) return;
    // 기기의 "동작 줄이기"가 켜져 있으면 걷어차는 연출 없이 바로 시작한 카드로 바뀐다.
    const reduce = isReduceMotion();
    // 누른 시각으로 바로 저장한다. 화면은 걷어찰 때까지 누르기 전 모습을 유지한다.
    if (!reduce) setHeldState(state);
    record();
    const launches = view.action === 'now' || view.action === 'start';
    // 화면 읽기를 쓰는 사람에게는 연출 대신 말로 알린다.
    if (launches) AccessibilityInfo.announceForAccessibility(t('day.taskA11y', { title: view.title, status: t('day.statusDone') }));
    if (reduce) return;
    setApeGone(false);
    const from = kick.start({
      point,
      progress: view.progress ?? 0,
      // 발이 닿는 순간: 유인원이 날아가고 카드가 실제 상태(시작한 초록 카드)로 바뀌며 줄어든다. 시작 기록은 누를 때 이미 저장됐다.
      onContact: () => {
        setApeGone(true);
        if (launches) launchApe();
        setHeldState(null);
      },
    });
    wave.startWave(from);
  };

  // 확인창의 [지금 시작]은 나중에 눌리므로, 그때의 최신 상태로 시작하도록 들고 있는다.
  const latestPress = useLatest({ runKick, tapStart });

  // 사람은 누른 자리에서 나온다. 자리를 모르면(키보드·화면 읽기 도구) 카드 가운데 위쪽에서 나온다.
  const pressCard = (event: GestureResponderEvent) => {
    // 앱은 locationX/Y, 웹은 offsetX/Y(오버레이가 카드 전체라 카드 안 좌표와 같다)
    const ne = event.nativeEvent as unknown as { locationX?: number; locationY?: number; offsetX?: number; offsetY?: number };
    const x = ne.locationX ?? ne.offsetX;
    const y = ne.locationY ?? ne.offsetY;
    const point = typeof x === 'number' && typeof y === 'number' && Number.isFinite(x) && Number.isFinite(y) ? { x, y } : null;
    // 시작 시각이 한참 남은 일정은 바로 시작하지 않고 한 번 되묻는다(잘못 닿아 일정 전체가 당겨지는 일 방지).
    if (state.kind === 'before' && needsEarlyConfirm(state, nowSec)) {
      askedAbout.current = 'now';
      asked.current = showConfirm(t('early.title'), t('early.body', { time: formatClockLabel(state.item.startMin) }), [
        { text: t('common.cancel'), style: 'cancel' },
        {
          text: t('action.now'),
          // 확인창이 떠 있는 동안 시간이 흘렀을 수 있어서 누른 순간의 최신 상태로 시작한다(그 사이 시작을 놓쳤으면 아무것도 하지 않는다).
          onPress: () => {
            if (latestPress.current.tapStart) latestPress.current.runKick(point);
          },
        },
      ]);
      return;
    }
    runKick(point);
  };
  return (
    <Animated.View
      ref={cardRef}
      onLayout={(event) => setCardSize({ width: event.nativeEvent.layout.width, height: event.nativeEvent.layout.height })}
      style={[
        styles.outer,
        { overflow: clipping ? 'hidden' : 'visible', transform: [{ translateY: thud }, { scale: pop }] },
      ]}
    >
      <Animated.View style={[styles.root, { minHeight: cardMin }]}>
        <CardBackground wave={wave} cardWidth={cardSize.width} cardHeight={cardSize.height} doneFill={doneFill} />
        {/* 내용만 움직인다: 다음 일정으로 바뀌면 오른쪽에서 밀려 들어온다. */}
        <Animated.View style={[styles.content, enterStyle]}>
          <CardBody
            view={view}
            finished={state.kind === 'finished'}
            started={started}
            allStarted={allStarted}
            done={done}
            showTapHint={showTapHint}
            seqActive={kick.active}
            badge={badge}
            pulse={pulse}
            cardMin={cardMin}
            readyHeight={readyHeight}
            onPress={record}
            percent={percent}
            fall={fall}
            effort={effort}
            walking={isWalking(state)}
            apeHidden={apeHidden}
          />
        </Animated.View>
        {kick.active ? <KickingHuman human={kick.human} /> : null}
        {/* 시작하기 전에는 카드 전체가 누르는 곳(맨 위에 투명하게 덮는다). 누른 자리를 알려 파동의 중심으로 쓴다. */}
        {tapStart && !kick.active ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('action.a11y', { title: view.title, action: t(pending ? 'action.start' : 'action.now') })}
            onPress={pressCard}
            style={styles.tapLayer}
          />
        ) : null}
      </Animated.View>
    </Animated.View>
  );
};

const styles = StyleSheet.create({
  outer: { borderRadius: CARD_RADIUS },
  root: { borderRadius: CARD_RADIUS, paddingHorizontal: CARD_PADDING_X, paddingTop: 21, paddingBottom: CARD_PADDING_BOTTOM },
  content: { flexGrow: 1 },
  tapLayer: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: CARD_RADIUS },
});
