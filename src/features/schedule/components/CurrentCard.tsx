import { t } from '@/i18n';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View, useWindowDimensions, type GestureResponderEvent, type ViewInstance } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import { useLatest } from '@/lib/useLatest';
import { AppText, Icon } from '@/components/ui';
import { layout, radii, useColors } from '@/theme';
import { showConfirm } from '@/features/confirm/confirmStore';
import { formatClockLabel, formatTimer, secondOfDayOf } from '@/lib/time';

import type { NowState } from '../resolveNow';
import { HUMAN_ASPECT_W, HumanFigure, type HumanMode } from './HumanFigure';
import { RunningApe } from './RunningApe';
import { useFlyStore } from '../flyStore';
import { APE_WIDTH, APE_HEIGHT, USE_NATIVE_DRIVER, HUMAN_HEIGHT, EMERGE_SCALE, FLY_SPEED, HOLD_LIMIT_MS, HIP_OFF, BURST_RAYS, CARD_RADIUS, CARD_MIN, PLAY_SIZE, CARD_PADDING_X, CARD_PADDING_BOTTOM, BAR_HEIGHT, BAR_HIP, slopeDeg } from './cardLayout';
import { effortOf, isAllStarted, isWalking, needsEarlyConfirm, readyCardHeight, viewOf } from './cardView';
import { useStartDrop, useSmoothProgress, useDoneTransition, useEnterOnChange } from './cardAnimations';

type CurrentCardProps = {
  state: NowState;
  nowSec: number;
  // [시작]을 누른 시각(하루 중 초). 시작 시각부터 5분 안에 누르면 성공으로 기록된다.
  onStart: (taskId: string, atSec: number) => void;
  // [지금 시작]: 시작 시각 전에 미리 시작한다(일정을 지금으로 당긴다).
  onStartNow: (atSec: number) => void;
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
  const colors = useColors();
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
  // 시작 마감이 줄어드는 5분 동안에만 ▶가 숨 쉬듯 옅어졌다 돌아온다(지금 눌러야 한다는 뜻).
  const [pulse] = useState(() => new Animated.Value(1));
  const pending = view.action === 'start';
  useEffect(() => {
    if (!pending) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 0.6, duration: 1000, easing: Easing.inOut(Easing.sin), useNativeDriver: USE_NATIVE_DRIVER }),
        Animated.timing(pulse, { toValue: 1, duration: 1000, easing: Easing.inOut(Easing.sin), useNativeDriver: USE_NATIVE_DRIVER }),
      ]),
    );
    loop.start();
    return () => {
      loop.stop();
      pulse.setValue(1);
    };
  }, [pending, pulse]);
  // 누를 때가 된 카드는 누를 곳이 넓게 키가 크고(readyHeight), 시작을 누르면 원래 크기(CARD_MIN)로 줄어들며 시작한 카드가 된다(사용자 요청).
  // 처음 그릴 때는 바로 그 크기이고, 이후 바뀔 때만 움직인다. 키(minHeight)는 JS 구동이라 변형(네이티브)을 쓰는 바깥 View와 나눠 둔다.
  const [cardMin] = useState(() => new Animated.Value(view.ready ? readyHeight : CARD_MIN));
  const sizeMounted = useRef(false);
  useEffect(() => {
    if (!sizeMounted.current) {
      sizeMounted.current = true;
      return;
    }
    // 줄어들기는 유인원이 날아갈 자리를 재는 시간(measureInWindow)을 주려고 살짝 늦게 시작한다.
    const animation = Animated.timing(cardMin, {
      toValue: view.ready ? readyHeight : CARD_MIN,
      duration: view.ready ? 450 : 560,
      delay: view.ready ? 0 : 90,
      easing: Easing.inOut(Easing.cubic),
      useNativeDriver: false,
    });
    animation.start();
    return () => animation.stop();
  }, [view.ready, readyHeight, cardMin]);
  // 누른 자리에서 퍼지는 파동(링 두 개) + 초록 확산의 시작점
  const [origin, setOrigin] = useState<{ x: number; y: number } | null>(null);
  const [ringA] = useState(() => new Animated.Value(0));
  const [ringB] = useState(() => new Animated.Value(0));
  // 시작한 일정(또는 오늘 일을 모두 제때 시작함)이면 카드가 초록색이 되고 제목 옆에 체크가 붙는다.
  const allStarted = isAllStarted(state);
  const done = started || allStarted;
  const enterStyle = useEnterOnChange(itemKey);
  const { fill: doneFill, pop, badge } = useDoneTransition(done);
  const [cardSize, setCardSize] = useState({ width: 0, height: 0 });
  // 오른쪽 위에서 카드의 먼 모서리까지 닿는 원(지름 = 대각선의 2배)
  const ripple = 2 * Math.hypot(cardSize.width, cardSize.height) + 40;
  const textColor = done ? 'onDone' : 'onCard';
  const labelColor = done ? 'onDone' : 'onCardMuted';

  const startWave = (point: { x: number; y: number } | null) => {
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
  };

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

  // 상태에 따라 할 일 하나를 한다. 저장만 하고 화면 연출은 하지 않는다.
  const record = () => {
    if (view.action === 'skip') {
      // 되돌릴 수 없고 다음 일정의 5분이 바로 시작되므로 한 번 되묻는다(카드를 스크롤하다 잘못 닿는 경우 방지).
      // 확인창이 떠 있는 동안 시간이 흘렀으니 누른 순간의 시각으로 건너뛴다(그 사이 휴식이 끝났으면 아무것도 하지 않는다).
      showConfirm(t('skip.title'), t('skip.body'), [
        { text: t('common.cancel'), style: 'cancel' },
        { text: t('action.skip'), onPress: () => onSkipBreak(secondOfDayOf(new Date())) },
      ]);
      return;
    }
    if (view.action === 'now') return onStartNow(nowSec);
    if (state.kind !== 'task') return;
    if (view.action === 'start' && state.status === 'pending') {
      onStart(state.item.taskId, nowSec);
    } else if (view.action === 'late' && state.status === 'missed') {
      onLateStart(state.item.taskId, nowSec);
    }
  };

  // ── 사람(슈퍼맨)이 벽을 뚫고 나와 날아가 유인원을 걷어차고 왔던 길로 돌아가는 연출(사용자 요청) ──
  // 누른 자리에서 사람이 벽을 뚫고 나와 → 슈퍼맨처럼 날아서 바 위 유인원 바로 왼쪽에 내려앉아 → 발로 걷어찬다(그 순간 시작이 기록되고
  // 카드가 줄어든다) → 다시 날아올라 왔던 길(누른 자리)로 돌아가 벽 속으로 사라진다. 그 뒤 시작한 카드에서는 바 위에는 아무도 없다.
  // 시작을 기록하는 시각은 누른 시각 그대로다(연출이 길어도 5분 마감에 불리하지 않게).
  const [seqActive, setSeqActive] = useState(false);
  const seq = useRef(false);
  const [humanMode, setHumanModeState] = useState<HumanMode>('walk');
  const humanModeRef = useRef<HumanMode>('walk');
  const setHumanMode = (mode: HumanMode) => {
    humanModeRef.current = mode;
    setHumanModeState(mode);
  };
  const [humanFlip, setHumanFlip] = useState(false);
  const [hx] = useState(() => new Animated.Value(0)); // 사람 가운데 가로 위치(카드 안). 바 위에서는 진행 위치에 더하는 보정값
  const [hb] = useState(() => new Animated.Value(BAR_HIP)); // 엉덩이 높이(카드 바닥에서). 크기·기울기는 엉덩이 기준
  const [hs] = useState(() => new Animated.Value(1)); // 크기
  const [hr] = useState(() => new Animated.Value(0)); // 날아가는 방향으로 기울이는 각도(도)
  const [ho] = useState(() => new Animated.Value(1)); // 투명도
  const [hw] = useState(() => new Animated.Value(started ? 1 : 0)); // 1이면 진행 위치를 따라간다
  const [burst] = useState(() => new Animated.Value(0)); // 벽이 깨지는 금
  const progressNow = useRef(0);
  const sizeRef = useLatest(cardSize);
  const pendingPress = useRef<(() => void) | null>(null);
  const humanAnim = useRef<Animated.CompositeAnimation | null>(null);
  // 날아온 길(돌아갈 때 쓴다): 누른 자리, 내려앉은 자리
  const route = useRef({ startX: 0, startHip: 0, landX: 0 });
  useEffect(() => {
    const id1 = progressValue.addListener(({ value }) => {
      progressNow.current = value;
    });
    return () => {
      progressValue.removeListener(id1);
      humanAnim.current?.stop();
    };
  }, [progressValue]);

  const humanW = HUMAN_HEIGHT * HUMAN_ASPECT_W;
  const progressX = useMemo(
    () => progressValue.interpolate({ inputRange: [0, 1], outputRange: [CARD_PADDING_X, Math.max(CARD_PADDING_X, cardSize.width - CARD_PADDING_X)] }),
    [progressValue, cardSize.width],
  );
  const humanLeft = useMemo(() => Animated.add(hx, Animated.multiply(hw, progressX)), [hx, hw, progressX]);

  // 연출이 모두 끝났다: 사람은 벽 속으로 사라졌고, 바 위에는 아무도 없다(사용자 요청).
  const finishSequence = () => {
    seq.current = false;
    hw.setValue(0);
    setSeqActive(false);
    setHeldState(null);
    // 시작한 카드에서는 어차피 그리지 않는다. 미리 보기처럼 카드가 그대로 시작 전이면 다음 연출을 위해 유인원이 다시 나온다.
    setApeGone(false);
  };

  // 발차기 뒤: 다시 날아올라 왔던 길로 돌아가 벽 속으로 사라진다.
  const flyBack = () => {
    const { startX, startHip, landX } = route.current;
    const backHip = Math.min(startHip, CARD_MIN - 40); // 그 사이 카드가 줄어들어서 카드 안에 들어오게
    const dx = startX - landX;
    setHumanFlip(dx < 0);
    hr.setValue(slopeDeg(dx, BAR_HIP - backHip));
    setHumanMode('fly');
    const ms = Math.min(1100, Math.max(520, (Math.hypot(dx, BAR_HIP - backHip) / FLY_SPEED) * 1000));
    const anim = Animated.parallel([
      Animated.timing(hx, { toValue: startX, duration: ms, easing: Easing.in(Easing.quad), useNativeDriver: false }),
      Animated.timing(hb, { toValue: backHip, duration: ms, easing: Easing.in(Easing.quad), useNativeDriver: false }),
      Animated.timing(hs, { toValue: 0.2, duration: ms, easing: Easing.in(Easing.quad), useNativeDriver: false }),
      Animated.sequence([
        Animated.delay(ms * 0.55),
        Animated.timing(ho, { toValue: 0, duration: ms * 0.45, useNativeDriver: false }),
      ]),
    ]);
    humanAnim.current = anim;
    anim.start(({ finished }) => {
      if (finished) finishSequence();
    });
  };

  // 한 번만 재생하는 동작이 끝났을 때: 내려앉기 → 발차기 → 다시 눕기 → 날아서 돌아가기
  const handleHumanDone = () => {
    const mode = humanModeRef.current;
    if (mode === 'tilt') setHumanMode('kick');
    else if (mode === 'kick') setHumanMode('tiltBack');
    else if (mode === 'tiltBack') flyBack();
  };

  // 발이 닿는 순간: 유인원이 날아가고 카드가 실제 상태(시작한 초록 카드)로 바뀌며 줄어든다. 시작 기록은 누를 때 이미 저장됐다.
  const kickContact = () => {
    setApeGone(true);
    const run = pendingPress.current;
    pendingPress.current = null;
    run?.();
    setHeldState(null);
  };

  const runKick = (point: { x: number; y: number } | null) => {
    if (seq.current) return;
    seq.current = true;
    // 누른 시각으로 바로 저장한다. 화면은 걷어찰 때까지 누르기 전 모습을 유지한다.
    setHeldState(state);
    record();
    pendingPress.current = view.action === 'now' || view.action === 'start' ? launchApe : null;
    setSeqActive(true);
    setApeGone(false);
    const { width, height } = sizeRef.current;
    const from = point ?? { x: width / 2, y: height * 0.35 };
    startWave(from);
    burst.setValue(0);
    Animated.timing(burst, { toValue: 1, duration: 650, easing: Easing.out(Easing.cubic), useNativeDriver: USE_NATIVE_DRIVER }).start();
    const progress = view.progress ?? 0;
    const apeX = CARD_PADDING_X + progress * Math.max(0, width - CARD_PADDING_X * 2);
    // 사람의 오른쪽 앞(발차기 발끝)이 유인원 몸에 닿는 자리에 내려앉는다.
    const targetX = apeX - APE_WIDTH / 2 - humanW / 2 + 3;
    const startX = Math.min(width - 10, Math.max(10, from.x));
    const startHip = Math.max(BAR_HIP, height - from.y);
    route.current = { startX, startHip, landX: targetX };
    hw.setValue(0);
    hx.setValue(startX);
    hb.setValue(startHip);
    hs.setValue(0.2);
    ho.setValue(1);
    const dx = targetX - startX;
    const dyScreen = startHip - BAR_HIP; // 아래로 내려가면 +
    hr.setValue(slopeDeg(dx, dyScreen));
    setHumanFlip(dx < 0);
    setHumanMode('fly');
    const flyMs = Math.min(1200, Math.max(550, (Math.hypot(dx, dyScreen) / FLY_SPEED) * 1000));
    const anim = Animated.sequence([
      Animated.timing(hs, { toValue: EMERGE_SCALE, duration: 220, easing: Easing.out(Easing.back(2)), useNativeDriver: false }),
      Animated.parallel([
        Animated.timing(hx, { toValue: targetX, duration: flyMs, easing: Easing.inOut(Easing.quad), useNativeDriver: false }),
        Animated.timing(hb, { toValue: BAR_HIP, duration: flyMs, easing: Easing.inOut(Easing.quad), useNativeDriver: false }),
        Animated.timing(hs, { toValue: 1, duration: flyMs, easing: Easing.inOut(Easing.quad), useNativeDriver: false }),
      ]),
      // 내려앉기: 기울기를 0으로(몸을 세운다)
      Animated.timing(hr, { toValue: 0, duration: 120, easing: Easing.out(Easing.quad), useNativeDriver: false }),
    ]);
    humanAnim.current = anim;
    anim.start(({ finished }) => {
      if (!finished) return;
      // 눕힌 자세 → 선 자세 그림(tilt)을 재생하고, 끝나면 발차기로 넘어간다.
      setHumanFlip(false);
      setHumanMode('tilt');
    });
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
      showConfirm(t('early.title'), t('early.body', { time: formatClockLabel(state.item.startMin) }), [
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
  const humanOn = seqActive;
  const fillOrigin = origin ?? { x: Math.max(0, cardSize.width - 52), y: 38 };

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
      {/* 카드 배경: 검은 바탕 위에 초록 원이 퍼진다(카드 모양 밖은 잘라 낸다). */}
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
      {/* 내용만 움직인다: 다음 일정으로 바뀌면 오른쪽에서 밀려 들어온다. */}
      <Animated.View style={[styles.content, enterStyle]}>
      {state.kind === 'finished' ? (
        // 오늘 일정 끝: 가운데 정렬, 모두 제때 시작했으면 큰 체크(사용자 요청: 완료가 분명하게)
        <View style={styles.finished}>
          {allStarted ? (
            <Animated.View
              accessibilityLabel={t('card.allStartedA11y')}
              style={[
                styles.bigBadge,
                {
                  backgroundColor: colors.onDone,
                  transform: [
                    { scale: badge },
                    { rotate: badge.interpolate({ inputRange: [0, 1], outputRange: ['-120deg', '0deg'] }) },
                  ],
                },
              ]}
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
      ) : (
      <>
      <View style={styles.top}>
        {/* 놓친 일은 무엇을 놓쳤는지가 가장 중요해서 이름을 두 줄까지 보여 준다. */}
        <AppText variant="cardTitle" color={textColor} numberOfLines={view.action === 'late' ? 2 : 1} style={styles.title}>
          {view.title}
        </AppText>
        {started ? (
          <Animated.View
            accessibilityLabel={t('card.startedA11y')}
            style={[
              styles.checkBadge,
              {
                backgroundColor: colors.onDone,
                transform: [
                  { scale: badge },
                  { rotate: badge.interpolate({ inputRange: [0, 1], outputRange: ['-120deg', '0deg'] }) },
                ],
              },
            ]}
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
          <Pressable accessibilityRole="button" accessibilityLabel={t('action.skipA11y')} onPress={record} style={({ pressed }) => [styles.topButton, pressed && styles.pressed]}>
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
          onPress={record}
          style={({ pressed }) => [styles.lateButton, { backgroundColor: colors.onCard }, pressed && styles.pressed]}
        >
          <AppText variant="button" color="cardBg" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>
            {t('action.late')}
          </AppText>
        </Pressable>
      ) : null}

      {view.progress !== null ? (
        <View style={styles.bar}>
          <View style={[styles.track, { backgroundColor: done ? colors.doneTrack : colors.cardTrack }]} />
          <Animated.View style={[styles.fill, { width: percent, backgroundColor: done ? colors.doneFill : colors.cardFill }]} />
          {/* 위치(JS 구동)와 떨어지기(네이티브)를 서로 다른 View에 둔다. 한 View에 섞으면 오류가 난다. */}
          {apeHidden ? null : (
            <Animated.View style={[styles.ape, { left: percent }]}>
              <Animated.View style={{ transform: [{ translateY: fall }] }}>
                <RunningApe effort={effort} moving={isWalking(state)} color={colors.onCard} width={APE_WIDTH} />
              </Animated.View>
            </Animated.View>
          )}
        </View>
      ) : null}
      </>
      )}
      </Animated.View>
      {/* 벽을 뚫고 나온 사람: 유인원을 걷어찬 뒤에는 남은 시간 바 위를 걷는다. */}
      {humanOn ? (
        <Animated.View
          pointerEvents="none"
          style={{
            position: 'absolute',
            bottom: Animated.add(hb, -HUMAN_HEIGHT * HIP_OFF),
            opacity: ho,
            left: humanLeft,
            width: humanW,
            height: HUMAN_HEIGHT,
            marginLeft: -humanW / 2,
            transform: [{ rotate: hr.interpolate({ inputRange: [-90, 90], outputRange: ['-90deg', '90deg'] }) }, { scale: hs }],
            transformOrigin: `50% ${(1 - HIP_OFF) * 100}%`,
          }}
        >
          <HumanFigure
            mode={humanMode}
            height={HUMAN_HEIGHT}
            color={colors.onCard}
            flip={humanFlip}
            onContact={kickContact}
            onDone={handleHumanDone}
          />
        </Animated.View>
      ) : null}
      {/* 시작하기 전에는 카드 전체가 누르는 곳(맨 위에 투명하게 덮는다). 누른 자리를 알려 파동의 중심으로 쓴다. */}
      {tapStart && !seqActive ? (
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

// ▶가 들어갈 자리의 최소 높이(위아래 10씩)와 그 아래 안내 한 줄의 높이
const PLAY_AREA = PLAY_SIZE + 20;
const HINT_AREA = 28;
const TITLE_LINE = 34;

const styles = StyleSheet.create({
  outer: { borderRadius: CARD_RADIUS },
  root: { borderRadius: CARD_RADIUS, paddingHorizontal: CARD_PADDING_X, paddingTop: 21, paddingBottom: CARD_PADDING_BOTTOM },
  top: { minHeight: TITLE_LINE, flexDirection: 'row', alignItems: 'center', gap: 12 },
  title: { flexShrink: 1 },
  background: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: CARD_RADIUS, overflow: 'hidden' },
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
  content: { flexGrow: 1 },
  tapLayer: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: CARD_RADIUS },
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
  // 바 위의 유인원(약 19pt)이 왼쪽에 있는 숫자에 닿지 않는 간격
  bar: { height: 4, marginTop: 22 },
  track: { position: 'absolute', left: 0, right: 0, top: 0, height: 4, borderRadius: 2 },
  fill: { position: 'absolute', left: 0, top: 0, height: 4, borderRadius: 2 },
  // 발이 진행 바 위에 닿도록 그림 높이의 96.9% 지점(발바닥)을 바 위쪽에 맞춘다.
  ape: { position: 'absolute', top: -APE_HEIGHT * 0.9686, width: APE_WIDTH, height: APE_HEIGHT, marginLeft: -APE_WIDTH / 2 },
});
