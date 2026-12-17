import { t } from '@/i18n';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Pressable, StyleSheet, View, type GestureResponderEvent, type ViewInstance } from 'react-native';

import { useLatest } from '@/lib/useLatest';
import { AppText, Icon } from '@/components/ui';
import { useColors } from '@/theme';
import { formatTimer } from '@/lib/time';

import type { NowState } from '../resolveNow';
import { HUMAN_ASPECT_W, HumanFigure, type HumanMode } from './HumanFigure';
import { RunningApe } from './RunningApe';
import { useFlyStore } from '../flyStore';
import { useQuakeStore } from '@/features/pro/quakeStore';
import { useStartEffect } from '@/features/pro/useStartEffect';
import { APE_WIDTH, APE_HEIGHT, USE_NATIVE_DRIVER, HUMAN_HEIGHT, EMERGE_SCALE, FLY_SPEED, HOLD_LIMIT_MS, HIP_OFF, BURST_RAYS, ACTION_TEXT, ACTION_LABEL, CARD_RADIUS, CARD_MIN, CARD_TALL, CARD_PADDING_X, CARD_PADDING_BOTTOM, BAR_HEIGHT, BAR_HIP, BAR_FOOT, SLAM_LAND_DX, SLAM_APEX_BACK, SLAM_APEX_MIN_X, SLAM_APEX_MARGIN, SLAM_APEX_SCALE, SLAM_RAYS, slopeDeg } from './cardLayout';
import { effortOf, isWalking, viewOf } from './cardView';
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
  // UX-06A: 처음 시작에 성공하기 전까지만 긴 안내 문구를 보인다. 그 뒤에는 작은 ▶ 표시만(카드 전체를 누르는 건 그대로).
  showTapHint?: boolean;
  // 시작 효과를 강제로 정한다(Pro 미리 보기용). 없으면 설정과 Pro 여부에 따른다.
  effect?: 'kick' | 'slam';
};

// 글자 크기 설정에 따라 카드가 커질 수 있어서 위치를 고정하지 않고 위에서부터 쌓는다.
// 보통 크기에서는 디자인(높이 185)과 같다.
export const CurrentCard = ({ state: liveState, nowSec, onStart, onStartNow, onLateStart, onSkipBreak, showTapHint = true, effect: effectProp }: CurrentCardProps) => {
  const colors = useColors();
  const settingEffect = useStartEffect();
  const effect = effectProp ?? settingEffect;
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
  const view = viewOf(state, nowSec);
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
  // 시작할 일정이 있는 카드(시작 마감 / 시작 전 / 놓침)는 시작 버튼만 크게 둔다(사용자 요청: 시작하는 느낌이 나게).
  const bigAction = view.action === 'start' || view.action === 'now' || view.action === 'late';
  // 시작하기 전(시작 마감 중·시작 시각 전)에는 카드 아무 곳이나 눌러도 시작된다(사용자 요청). 놓친 일정([늦었어도 시작])은 실수로 누르지 않게 버튼만.
  const tapStart = view.action === 'start' || view.action === 'now';
  // 안내 문구가 투명해졌다 돌아오기를 반복한다.
  const [pulse] = useState(() => new Animated.Value(1));
  useEffect(() => {
    if (!tapStart) return;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 0.15, duration: 1000, easing: Easing.inOut(Easing.sin), useNativeDriver: USE_NATIVE_DRIVER }),
        Animated.timing(pulse, { toValue: 1, duration: 1000, easing: Easing.inOut(Easing.sin), useNativeDriver: USE_NATIVE_DRIVER }),
      ]),
    );
    loop.start();
    return () => {
      loop.stop();
      pulse.setValue(1);
    };
  }, [tapStart, pulse]);
  // 시작하기 전 카드는 누를 곳이 넓게 키가 크고(CARD_TALL), 시작을 누르면 원래 크기(CARD_MIN)로 줄어들며 시작한 카드가 된다(사용자 요청).
  // 처음 그릴 때는 바로 그 크기이고, 이후 바뀔 때만 움직인다. 키(minHeight)는 JS 구동이라 변형(네이티브)을 쓰는 바깥 View와 나눠 둔다.
  const [cardMin] = useState(() => new Animated.Value(tapStart ? CARD_TALL : CARD_MIN));
  const sizeMounted = useRef(false);
  useEffect(() => {
    if (!sizeMounted.current) {
      sizeMounted.current = true;
      return;
    }
    // 줄어들기는 유인원이 날아갈 자리를 재는 시간(measureInWindow)을 주려고 살짝 늦게 시작한다.
    const animation = Animated.timing(cardMin, {
      toValue: tapStart ? CARD_TALL : CARD_MIN,
      duration: tapStart ? 450 : 560,
      delay: tapStart ? 0 : 90,
      easing: Easing.inOut(Easing.cubic),
      useNativeDriver: false,
    });
    animation.start();
    return () => animation.stop();
  }, [tapStart, cardMin]);
  // 누른 자리에서 퍼지는 파동(링 두 개) + 초록 확산의 시작점
  const [origin, setOrigin] = useState<{ x: number; y: number } | null>(null);
  const [ringA] = useState(() => new Animated.Value(0));
  const [ringB] = useState(() => new Animated.Value(0));
  // 시작한 일정(또는 오늘 일을 모두 제때 시작함)이면 카드가 초록색이 되고 제목 옆에 체크가 붙는다.
  const done = started || (state.kind === 'finished' && state.total > 0 && state.done === state.total);
  const enterStyle = useEnterOnChange(itemKey);
  // 오늘 일정이 모두 끝난 카드
  const finished =
    state.kind === 'finished'
      ? { done: state.done, total: state.total, allDone: state.total > 0 && state.done === state.total }
      : null;

  const { fill: doneFill, pop, badge } = useDoneTransition(done);
  const [cardSize, setCardSize] = useState({ width: 0, height: 0 });
  // 오른쪽 위에서 카드의 먼 모서리까지 닿는 원(지름 = 대각선의 2배)
  const ripple = 2 * Math.hypot(cardSize.width, cardSize.height) + 40;
  const mutedColor = done ? 'onDoneMuted' : 'onCardMuted';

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

  const launchApe = (kind: 'kick' | 'blast' = 'kick') => {
    const progress = view.progress ?? 0;
    // 카드의 화면 위치를 재서 바 위 유인원 자리에서 날린다. 일찍 누를수록(마감까지 많이 남을수록) 세게 날아간다.
    cardRef.current?.measureInWindow((x, y, width, height) => {
      launch({
        x: x + CARD_PADDING_X + progress * (width - CARD_PADDING_X * 2) - APE_WIDTH / 2,
        y: y + height - CARD_PADDING_BOTTOM - BAR_HEIGHT - APE_HEIGHT * 0.9686,
        width: APE_WIDTH,
        power: 1 - progress,
        ...(kind === 'blast' ? { blast: true } : { kick: true }),
      });
    });
  };

  // 오른쪽 위 버튼 하나가 상태에 따라 다른 일을 한다. 저장만 하고 화면 연출은 하지 않는다.
  const record = () => {
    if (view.action === 'skip') return onSkipBreak(nowSec);
    if (view.action === 'now') return onStartNow(nowSec);
    if (state.kind !== 'task') return;
    if (view.action === 'start' && state.status === 'pending') {
      onStart(state.item.taskId, nowSec);
    } else if (view.action === 'late' && state.status === 'missed') {
      onLateStart(state.item.taskId, nowSec);
    }
  };
  const press = () => {
    if (view.action === 'now' || view.action === 'start') launchApe();
    record();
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
    // 내려찍기: 일어서고 나면 서 있는 자세에서 다시 눕혀 왔던 길로 돌아간다.
    else if (mode === 'slamRise') setHumanMode('tiltBack');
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

  // ── Pro "내려찍기": 벽을 뚫고 나온 사람이 높이 뛰어올라 유인원 위로 내리찍고, 지진이 나며 유인원이 화면 밖으로 날아가 버린다 ──
  // 웅크림 → 도약 → 정점(한 박자) → 낙하(속도선) → 착지: 번쩍·충격파·금·먼지·카드가 쿵·화면 지진·진동, 유인원은 눌렸다가 튀어 나간다
  // → 잠깐 멈췄다가 일어서서 왔던 길로 돌아간다. 시작을 기록하는 시각은 누른 시각 그대로다(연출이 길어도 5분 마감에 불리하지 않게).
  const [impactAt, setImpactAt] = useState<number | null>(null); // 충격 자리(카드 안 가로)
  const [impact] = useState(() => new Animated.Value(0)); // 충격파·금·먼지(0→1)
  const [flash] = useState(() => new Animated.Value(0)); // 번쩍
  const [cardSlam] = useState(() => new Animated.Value(0)); // 카드가 쿵 눌렸다 튕김
  const [streak] = useState(() => new Animated.Value(0)); // 내려꽂을 때 위로 남는 속도선
  const runStage = (anim: Animated.CompositeAnimation, next: () => void) => {
    humanAnim.current = anim;
    anim.start(({ finished }) => {
      if (finished) next();
    });
  };

  const runSlam = (point: { x: number; y: number } | null) => {
    if (seq.current) return;
    seq.current = true;
    setHeldState(state);
    record();
    pendingPress.current = view.action === 'now' || view.action === 'start' ? () => launchApe('blast') : null;
    setSeqActive(true);
    setApeGone(false);
    setImpactAt(null);
    const { width, height } = sizeRef.current;
    const from = point ?? { x: width / 2, y: height * 0.35 };
    startWave(from);
    burst.setValue(0);
    Animated.timing(burst, { toValue: 1, duration: 650, easing: Easing.out(Easing.cubic), useNativeDriver: USE_NATIVE_DRIVER }).start();
    const progress = view.progress ?? 0;
    const apeX = CARD_PADDING_X + progress * Math.max(0, width - CARD_PADDING_X * 2);
    const landX = apeX + SLAM_LAND_DX;
    const apexX = Math.max(SLAM_APEX_MIN_X, landX - SLAM_APEX_BACK);
    const startX = Math.min(width - 10, Math.max(10, from.x));
    const startHip = Math.max(BAR_HIP, height - from.y);
    const apexHip = Math.max(startHip, height - SLAM_APEX_MARGIN);
    route.current = { startX, startHip, landX };
    hw.setValue(0);
    hx.setValue(startX);
    hb.setValue(startHip);
    hs.setValue(0.2);
    ho.setValue(1);
    hr.setValue(0);
    streak.setValue(0);
    setHumanFlip(false);
    setHumanMode('slamCrouch');
    const out = Easing.out(Easing.quad);
    const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

    const impactNow = () => {
      setHumanMode('slamImpact');
      hr.setValue(0);
      setImpactAt(apeX);
      Animated.timing(streak, { toValue: 0, duration: 90, useNativeDriver: USE_NATIVE_DRIVER }).start();
      // 유인원이 날아가 버리고 카드는 시작한 모습으로 바뀐다(시작 기록은 누를 때 이미 저장됐다). 위치를 재는 일을 먼저 시킨 뒤 흔든다.
      kickContact();
      useQuakeStore.getState().shake();
      impact.setValue(0);
      flash.setValue(0);
      cardSlam.setValue(0);
      Animated.parallel([
        Animated.timing(impact, { toValue: 1, duration: 900, easing: Easing.out(Easing.cubic), useNativeDriver: USE_NATIVE_DRIVER }),
        Animated.sequence([
          Animated.timing(flash, { toValue: 1, duration: 50, useNativeDriver: USE_NATIVE_DRIVER }),
          Animated.timing(flash, { toValue: 0, duration: 230, useNativeDriver: USE_NATIVE_DRIVER }),
        ]),
        Animated.sequence([
          Animated.timing(cardSlam, { toValue: 9, duration: 55, easing: out, useNativeDriver: USE_NATIVE_DRIVER }),
          Animated.timing(cardSlam, { toValue: -5, duration: 110, easing: out, useNativeDriver: USE_NATIVE_DRIVER }),
          Animated.timing(cardSlam, { toValue: 0, duration: 220, easing: Easing.out(Easing.back(2)), useNativeDriver: USE_NATIVE_DRIVER }),
        ]),
      ]).start();
      // 맞는 순간 몸이 부풀었다가(잠깐 멈춤) 버티고 → 일어선다
      runStage(
        Animated.sequence([
          Animated.timing(hs, { toValue: 1.16, duration: 55, easing: out, useNativeDriver: false }),
          Animated.delay(70),
          Animated.timing(hs, { toValue: 1, duration: 220, easing: Easing.out(Easing.back(2)), useNativeDriver: false }),
          Animated.delay(170),
        ]),
        () => setHumanMode('slamRise'),
      );
    };

    const plunge = () => {
      setHumanMode('slamPlunge');
      Animated.timing(streak, { toValue: 1, duration: 110, useNativeDriver: USE_NATIVE_DRIVER }).start();
      runStage(
        Animated.parallel([
          Animated.timing(hb, { toValue: BAR_HIP, duration: 200, easing: Easing.in(Easing.cubic), useNativeDriver: false }),
          Animated.timing(hx, { toValue: landX, duration: 200, easing: Easing.in(Easing.quad), useNativeDriver: false }),
          Animated.timing(hs, { toValue: 1, duration: 200, easing: Easing.in(Easing.quad), useNativeDriver: false }),
          Animated.timing(hr, { toValue: 8, duration: 200, easing: Easing.in(Easing.quad), useNativeDriver: false }),
        ]),
        impactNow,
      );
    };

    // 정점: 무릎을 끌어당기고 팔을 한껏 뒤로 젖힌 채 한 박자 떠 있다(몸을 살짝 뒤로 젖힌다).
    const apex = () => {
      setHumanMode('slamTuck');
      runStage(
        Animated.sequence([
          Animated.parallel([
            Animated.timing(hx, { toValue: apexX, duration: 190, easing: out, useNativeDriver: false }),
            Animated.timing(hb, { toValue: apexHip, duration: 190, easing: out, useNativeDriver: false }),
            Animated.timing(hs, { toValue: SLAM_APEX_SCALE, duration: 190, easing: out, useNativeDriver: false }),
            Animated.timing(hr, { toValue: -14, duration: 190, easing: out, useNativeDriver: false }),
          ]),
          Animated.parallel([
            Animated.timing(hb, { toValue: apexHip + 5, duration: 90, easing: Easing.out(Easing.sin), useNativeDriver: false }),
            Animated.timing(hr, { toValue: -18, duration: 90, easing: Easing.out(Easing.sin), useNativeDriver: false }),
          ]),
        ]),
        plunge,
      );
    };

    const leap = () => {
      setHumanMode('slamStretch');
      runStage(
        Animated.parallel([
          Animated.timing(hx, { toValue: lerp(startX, apexX, 0.6), duration: 240, easing: out, useNativeDriver: false }),
          Animated.timing(hb, { toValue: lerp(startHip, apexHip, 0.78), duration: 240, easing: out, useNativeDriver: false }),
          Animated.timing(hs, { toValue: lerp(EMERGE_SCALE, SLAM_APEX_SCALE, 0.7), duration: 240, easing: out, useNativeDriver: false }),
          Animated.timing(hr, { toValue: -6, duration: 240, easing: out, useNativeDriver: false }),
        ]),
        apex,
      );
    };

    // 벽을 뚫고 나오며 커지고(웅크린 채) → 한 박자 더 웅크렸다가 → 도약
    runStage(
      Animated.sequence([
        Animated.timing(hs, { toValue: EMERGE_SCALE, duration: 220, easing: Easing.out(Easing.back(2)), useNativeDriver: false }),
        Animated.parallel([
          Animated.timing(hs, { toValue: EMERGE_SCALE * 0.9, duration: 110, easing: out, useNativeDriver: false }),
          Animated.timing(hr, { toValue: 5, duration: 110, easing: out, useNativeDriver: false }),
        ]),
      ]),
      leap,
    );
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

  // 시작 버튼(키보드·화면 읽기 도구)으로 눌렀을 때는 카드 가운데 위쪽에서 나온다. 카드를 직접 누르면 누른 자리에서 나온다.
  const runStart = (point: { x: number; y: number } | null) => (effect === 'slam' ? runSlam(point) : runKick(point));
  const pressButton = () => {
    if (tapStart) runStart(null);
    else press();
  };
  const pressCard = (event: GestureResponderEvent) => {
    // 앱은 locationX/Y, 웹은 offsetX/Y(오버레이가 카드 전체라 카드 안 좌표와 같다)
    const ne = event.nativeEvent as unknown as { locationX?: number; locationY?: number; offsetX?: number; offsetY?: number };
    const x = ne.locationX ?? ne.offsetX;
    const y = ne.locationY ?? ne.offsetY;
    runStart(typeof x === 'number' && typeof y === 'number' && Number.isFinite(x) && Number.isFinite(y) ? { x, y } : null);
  };
  const humanOn = seqActive;
  const fillOrigin = origin ?? { x: Math.max(0, cardSize.width - 52), y: 38 };

  return (
    <Animated.View
      ref={cardRef}
      onLayout={(event) => setCardSize({ width: event.nativeEvent.layout.width, height: event.nativeEvent.layout.height })}
      style={[
        styles.outer,
        { overflow: clipping ? 'hidden' : 'visible', transform: [{ translateY: Animated.add(thud, cardSlam) }, { scale: pop }] },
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
      {finished !== null ? (
        // 오늘 일정 끝: 가운데 정렬, 모두 완료면 큰 체크(사용자 요청: 완료가 분명하게)
        <View style={styles.finished}>
          {finished.allDone ? (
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
          <AppText variant="cardTitle" color="onCard" style={styles.finishedTitle}>
            {t('card.dayDone')}
          </AppText>
          <AppText variant="subtitle" color={mutedColor} style={styles.finishedSub}>
            {finished.allDone ? t('card.allStarted', { done: finished.done, total: finished.total }) : t('card.startedCount', { done: finished.done, total: finished.total })}
          </AppText>
        </View>
      ) : (
      <>
      {/* 시작하기 전(tapStart)에는 일정 이름·시각 줄·시작 버튼을 모두 뺀다(사용자 요청). 안내 문구·타이머·바만 남는다. */}
      {tapStart ? (
        // 시작하려는 일정 이름만 왼쪽 위에 둔다(사용자 요청).
        <AppText variant="cardTitle" color="onCard" numberOfLines={1} style={styles.tapTitle}>
          {view.title}
        </AppText>
      ) : (
      <View style={styles.top}>
        <View style={styles.titleBlock}>
          <View style={styles.titleRow}>
            <AppText variant="cardTitle" color="onCard" numberOfLines={1} style={styles.titleText}>
              {view.title}
            </AppText>
            {done ? (
              <Animated.View
                accessibilityLabel={t('card.startedA11y')}
                style={[
                  styles.checkBadge,
                  {
                    backgroundColor: colors.onCard,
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
          </View>
          <AppText variant="numberSmall" color={mutedColor} style={styles.range}>
            {view.range}
          </AppText>
        </View>
        {view.action !== null ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={ACTION_LABEL[view.action]}
            onPress={pressButton}
            style={[styles.startButton, bigAction && styles.startButtonBig, { backgroundColor: colors.onCard }]}
          >
            <AppText variant={view.action === 'start' ? 'heading' : bigAction ? 'body' : 'subtitle'} color="cardBg" numberOfLines={1}>
              {ACTION_TEXT[view.action]}
            </AppText>
          </Pressable>
        ) : null}
      </View>
      )}

      <View style={tapStart ? styles.hintSpacer : styles.spacer}>
        {tapStart && !seqActive ? (
          <Animated.View style={{ opacity: pulse }}>
            {showTapHint ? (
              <AppText variant="title" color={mutedColor} numberOfLines={3} style={styles.hintText}>
                {t('card.tapHint')}
              </AppText>
            ) : (
              <View style={[styles.tapMark, { borderColor: colors.onCardMuted }]} importantForAccessibility="no-hide-descendants">
                <Icon name="play" size={20} color="onCard" />
              </View>
            )}
          </Animated.View>
        ) : null}
      </View>

      {view.note !== undefined ? (
        <AppText variant="subtitle" color={mutedColor} style={styles.note}>
          {view.note}
        </AppText>
      ) : null}

      {view.seconds !== null ? (
        <View style={styles.timerRow}>
          {view.label !== null ? (
            <AppText variant="subtitle" color={done ? 'onDone' : 'onCard'} style={styles.label}>
              {view.label}
            </AppText>
          ) : null}
          <AppText
            variant="numberLarge"
            color="onCard"
            accessibilityLabel={`${view.label} ${formatTimer(view.seconds)}`}
          >
            {formatTimer(view.seconds)}
          </AppText>
        </View>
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
          {/* 내리꽂는 동안 위로 남는 속도선 */}
          {[0.12, 0.42, 0.72].map((at, index) => (
            <Animated.View
              key={`streak-${index}`}
              style={{ position: 'absolute', left: humanW * at, top: -22 - index * 5, width: 2.5, height: 20 + index * 4, borderRadius: 2, backgroundColor: colors.onCard, opacity: Animated.multiply(streak, 0.75) }}
            />
          ))}
          <HumanFigure
            key={humanMode.startsWith('slam') ? humanMode : 'main'}
            mode={humanMode}
            height={HUMAN_HEIGHT}
            color={colors.onCard}
            flip={humanFlip}
            onContact={kickContact}
            onDone={handleHumanDone}
          />
        </Animated.View>
      ) : null}
      {/* Pro 내려찍기 충격: 번쩍 · 바닥을 따라 퍼지는 충격파 · 사방으로 갈라지는 금 · 먼지. 바닥(진행 바)을 기준으로 둬서 카드가 줄어들어도 자리가 맞는다. */}
      {impactAt !== null ? (
        <>
          <Animated.View
            pointerEvents="none"
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              right: 0,
              bottom: 0,
              borderRadius: CARD_RADIUS,
              backgroundColor: colors.onCard,
              opacity: flash.interpolate({ inputRange: [0, 1], outputRange: [0, 0.38] }),
            }}
          />
          <View pointerEvents="none" style={{ position: 'absolute', left: 0, right: 0, bottom: BAR_FOOT, height: 0 }}>
            {[0, 1].map((ring) => (
              <Animated.View
                key={`shock-${ring}`}
                style={{
                  position: 'absolute',
                  left: impactAt - 30,
                  top: -10,
                  width: 60,
                  height: 20,
                  borderRadius: 30,
                  borderWidth: ring === 0 ? 3 : 2,
                  borderColor: colors.onCard,
                  opacity: impact.interpolate({ inputRange: ring === 0 ? [0, 0.04, 0.7, 1] : [0, 0.12, 0.8, 1], outputRange: [0, 0.9, 0.25, 0] }),
                  transform: [
                    { scaleX: impact.interpolate({ inputRange: [0, 1], outputRange: [ring === 0 ? 0.3 : 0.15, Math.max(4, cardSize.width / 60) * (ring === 0 ? 1.1 : 0.8)] }) },
                    { scaleY: impact.interpolate({ inputRange: [0, 1], outputRange: [0.3, ring === 0 ? 2.4 : 1.8] }) },
                  ],
                }}
              />
            ))}
            {Array.from({ length: SLAM_RAYS }, (_, index) => {
              const deg = -72 + (144 / (SLAM_RAYS - 1)) * index;
              const far = index % 2 === 0 ? 118 : 86;
              return (
                <Animated.View
                  key={`crack-${index}`}
                  style={{
                    position: 'absolute',
                    left: impactAt - 1.5,
                    top: -12,
                    width: 3,
                    height: 24,
                    borderRadius: 2,
                    backgroundColor: colors.onCard,
                    opacity: impact.interpolate({ inputRange: [0, 0.05, 0.6, 1], outputRange: [0, 1, 0.5, 0] }),
                    transform: [
                      { rotate: `${deg}deg` },
                      { translateY: impact.interpolate({ inputRange: [0, 1], outputRange: [-6, -far] }) },
                      { scaleY: impact.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1.6] }) },
                    ],
                  }}
                />
              );
            })}
            {Array.from({ length: 10 }, (_, index) => {
              const dir = index % 2 === 0 ? 1 : -1;
              const spread = 26 + ((index * 17) % 58);
              const rise = 16 + ((index * 11) % 26);
              const size = 6 + ((index * 5) % 6);
              return (
                <Animated.View
                  key={`dust-${index}`}
                  style={{
                    position: 'absolute',
                    left: impactAt - size / 2,
                    top: -size,
                    width: size,
                    height: size,
                    borderRadius: size / 2,
                    backgroundColor: colors.onCard,
                    opacity: impact.interpolate({ inputRange: [0, 0.04, 0.55, 1], outputRange: [0, 0.9, 0.4, 0] }),
                    transform: [
                      { translateX: impact.interpolate({ inputRange: [0, 1], outputRange: [0, dir * spread] }) },
                      { translateY: impact.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0, -rise, -rise * 0.35] }) },
                      { scale: impact.interpolate({ inputRange: [0, 1], outputRange: [0.5, 1.7] }) },
                    ],
                  }}
                />
              );
            })}
          </View>
        </>
      ) : null}
      {/* 시작하기 전에는 카드 전체가 누르는 곳(맨 위에 투명하게 덮는다). 누른 자리를 알려 파동의 중심으로 쓴다. */}
      {tapStart && !seqActive ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={view.action === null ? t('action.start') : t('action.a11y', { title: view.title, action: ACTION_LABEL[view.action] })}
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
  top: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  titleBlock: { flex: 1, paddingLeft: 1 },
  background: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: CARD_RADIUS, overflow: 'hidden' },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  titleText: { flexShrink: 1 },
  checkBadge: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  range: { marginTop: 4 },
  startButton: {
    height: 34,
    minWidth: 64,
    paddingHorizontal: 16,
    borderRadius: 17,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // 시작할 일정이 있는 카드의 시작 버튼만 크게(사용자 요청: 사진 모양 그대로, 버튼만 약 1.6배).
  startButtonBig: { height: 54, minWidth: 104, paddingHorizontal: 26, borderRadius: 27 },
  content: { flexGrow: 1 },
  tapLayer: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: CARD_RADIUS },
  hintSpacer: { flex: 1, minHeight: 64, justifyContent: 'center' },
  // 처음 시작한 뒤의 작은 ▶ 표시(카드 가운데, 지름 52)
  tapMark: { alignSelf: 'center', width: 52, height: 52, borderRadius: 26, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  hintText: { textAlign: 'center' },
  tapTitle: { paddingLeft: 1 },
  finished: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', paddingVertical: 6 },
  bigBadge: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
  finishedTitle: { textAlign: 'center' },
  finishedSub: { marginTop: 6, textAlign: 'center' },
  spacer: { flex: 1, minHeight: 8 },
  note: { paddingLeft: 4 },
  // 글자 가운데가 아니라 아래쪽 기준으로 라벨과 타이머를 맞춘다(디자인: 라벨이 타이머 글자 아래쪽 근처).
  timerRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    paddingLeft: 4,
    paddingRight: 6,
  },
  label: { marginBottom: 12 },
  bar: { height: 4, marginTop: 11 },
  track: { position: 'absolute', left: 0, right: 0, top: 0, height: 4, borderRadius: 2 },
  fill: { position: 'absolute', left: 0, top: 0, height: 4, borderRadius: 2 },
  // 발이 진행 바 위에 닿도록 그림 높이의 96.9% 지점(발바닥)을 바 위쪽에 맞춘다.
  ape: { position: 'absolute', top: -APE_HEIGHT * 0.9686, width: APE_WIDTH, height: APE_HEIGHT, marginLeft: -APE_WIDTH / 2 },
});
