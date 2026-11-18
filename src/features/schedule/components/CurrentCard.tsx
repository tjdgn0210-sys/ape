import { t } from '@/i18n';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing, Platform, Pressable, StyleSheet, View, type GestureResponderEvent, type ViewInstance } from 'react-native';

import { AppText, Icon } from '@/components/ui';
import { useColors } from '@/theme';
import { formatClock, formatTimer } from '@/lib/time';

import type { NowState } from '../resolveNow';
import { HUMAN_ASPECT_W, HumanFigure } from './HumanFigure';
import { RunningApe } from './RunningApe';
import { useFlyStore } from '../flyStore';
import { useStartEffectStore } from '../startEffectStore';

const APE_WIDTH = 20; // 유인원 그림 폭(높이 약 19pt). "남은 시간" 글자(바 위 약 23pt)를 가리지 않는 크기
const APE_HEIGHT = APE_WIDTH * (700 / 740);

// 계획을 시작할 때: 유인원이 카드 위쪽에서 떨어져 진행 바에 꽂히고(살짝 튕김), 카드가 쿵 하고 눌린다.
const DROP_FROM = -200; // 카드 안쪽 위 끝보다 위(카드가 잘라 준다)
const DROP_DELAY_MS = 350; // 화면이 옆으로 넘어오는 동안은 기다린다
const USE_NATIVE_DRIVER = Platform.OS !== 'web';

// 시작할 때 벽(카드)을 뚫고 나온 사람이 유인원을 걷어차고, 이후 남은 시간 바 위를 걷는다(사용자 요청).
const HUMAN_HEIGHT = 30; // 바 위에서 걷는 사람 키(pt). 글자(남은 시간)를 덜 가리게 작게
const EMERGE_SCALE = 2.4; // 벽을 뚫고 나올 때는 앞에 있어서 크게 보인다
const FLY_SPEED = 300; // 슈퍼맨처럼 날아가는 속도(pt/초)
const HOLD_LIMIT_MS = 6000; // 누른 뒤 이만큼 지나도 걷어차는 순간이 안 오면 실제 상태(시작한 카드)를 보여 준다
const HIP_OFF = 0.427; // 사람 그림에서 엉덩이가 바닥(발)에서 올라온 높이 비율
const BURST_RAYS = 10; // 벽이 깨지는 금

const useStartDrop = () => {
  const [armed] = useState(() => useStartEffectStore.getState().armed);
  // 떨어지는 동안만 카드 밖(위쪽)을 잘라 낸다. 끝나면 완료 효과의 유인원이 카드 밖으로 나갈 수 있게 푼다.
  const [clipping, setClipping] = useState(armed);
  const fall = useRef(new Animated.Value(armed ? DROP_FROM : 0)).current;
  const thud = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!armed) return;
    const animation = Animated.sequence([
      Animated.delay(DROP_DELAY_MS),
      Animated.timing(fall, {
        toValue: 0,
        duration: 480,
        easing: Easing.in(Easing.cubic),
        useNativeDriver: USE_NATIVE_DRIVER,
      }),
      // 땅에 박히는 순간: 카드가 눌리고 유인원이 한 번 튕긴다.
      Animated.parallel([
        Animated.sequence([
          Animated.timing(thud, { toValue: 5, duration: 70, easing: Easing.out(Easing.quad), useNativeDriver: USE_NATIVE_DRIVER }),
          Animated.timing(thud, { toValue: 0, duration: 200, easing: Easing.out(Easing.back(2)), useNativeDriver: USE_NATIVE_DRIVER }),
        ]),
        Animated.sequence([
          Animated.timing(fall, { toValue: -14, duration: 120, easing: Easing.out(Easing.quad), useNativeDriver: USE_NATIVE_DRIVER }),
          Animated.timing(fall, { toValue: 0, duration: 120, easing: Easing.in(Easing.quad), useNativeDriver: USE_NATIVE_DRIVER }),
        ]),
      ]),
    ]);
    animation.start(({ finished }) => {
      if (!finished) return;
      useStartEffectStore.getState().disarm();
      setClipping(false);
    });
    return () => animation.stop();
  }, [armed, fall, thud]);

  return { fall, thud, clipping };
};

// [시작]을 누르면 유인원이 화면 전체 위로 날아간다(FlyingApeHost, flight.ts).
// 각도는 무작위, 마감(5분)까지 많이 남기고 일찍 누를수록 세게·많이 돌며 날아간다.

// 진행 바 위 유인원의 걸음(RunningApe): 다리·팔을 번갈아 움직이며 걷고, 시간이 줄어들수록 뛴다.
// effort(0~1): 진행 절반 전은 인트로와 같은 걷기(0.3), 절반 이후 조금씩 빠르게(0.3→0.5),
// 남은 시간이 5분 이하면 뛰기(0.6)에서 시작해 2분 이하에서 전력 질주(1)까지 점점 빨라진다. 휴식 중에는 천천히 걷는다.
const RUN_FROM_SEC = 5 * 60;
const FULL_RUN_SEC = 2 * 60;

// 기본 걸음(WALK_BASE)은 앱 시작 화면의 걸음과 같은 세기다(사용자 요청: 인트로와 동일한 걸음).
const WALK_BASE = 0.3;

const effortOf = (state: NowState, progress: number | null, seconds: number | null): number => {
  if (progress === null || seconds === null) return WALK_BASE;
  if (state.kind === 'break') return WALK_BASE;
  if (state.kind !== 'task' || state.status === 'missed') return WALK_BASE;
  if (progress >= 0.5 && seconds <= RUN_FROM_SEC) {
    return 0.6 + 0.4 * Math.min(1, Math.max(0, (RUN_FROM_SEC - seconds) / (RUN_FROM_SEC - FULL_RUN_SEC)));
  }
  return progress < 0.5 ? WALK_BASE : WALK_BASE + (0.5 - WALK_BASE) * ((progress - 0.5) / 0.5);
};

// 시작 시각 전("시작까지")에도 기본 걸음으로 걷는다(사용자 요청: 가만히 서 있으면 멈춘 것처럼 보임).
const isWalking = (state: NowState) =>
  (state.kind === 'task' && state.status !== 'missed') || state.kind === 'break' || state.kind === 'before';

// 1초마다 바뀌는 진행률을 1초에 걸쳐 부드럽게 따라가게 해서 유인원이 뚝뚝 끊기지 않고 걸어간다.
const useSmoothProgress = (progress: number) => {
  const value = useRef(new Animated.Value(progress)).current;
  const last = useRef(progress);

  useEffect(() => {
    // 일정이 바뀌어 뒤로 가거나 크게 건너뛰면 바로 옮긴다.
    if (progress < last.current || progress - last.current > 0.2) {
      value.setValue(progress);
    } else {
      Animated.timing(value, { toValue: progress, duration: 1000, easing: Easing.linear, useNativeDriver: false }).start();
    }
    last.current = progress;
  }, [progress, value]);

  return { percent: value.interpolate({ inputRange: [0, 1], outputRange: ['0%', '100%'] }), raw: value };
};

// 시작해서(성공) 초록으로 바뀌는 순간의 효과:
// 1) [시작] 버튼 자리(오른쪽 위)에서 초록 원이 퍼지며 카드를 채운다 2) 카드가 살짝 커졌다 돌아온다
// 3) 체크 배지가 빙글 돌며 튀어나온다. 화면을 처음 열 때 이미 완료 상태면 효과 없이 바로 초록이다.
const useDoneTransition = (done: boolean) => {
  const fill = useRef(new Animated.Value(done ? 1 : 0)).current;
  const pop = useRef(new Animated.Value(1)).current;
  const badge = useRef(new Animated.Value(done ? 1 : 0)).current;
  const wasDone = useRef(done);

  useEffect(() => {
    if (done === wasDone.current) return;
    wasDone.current = done;
    if (!done) {
      // 다음 일정으로 넘어갈 때 초록이 오른쪽 위로 빠르게 걷힌다.
      badge.setValue(0);
      Animated.timing(fill, { toValue: 0, duration: 320, easing: Easing.in(Easing.quad), useNativeDriver: USE_NATIVE_DRIVER }).start();
      return;
    }
    fill.setValue(0);
    badge.setValue(0);
    Animated.parallel([
      Animated.timing(fill, { toValue: 1, duration: 700, easing: Easing.inOut(Easing.quad), useNativeDriver: USE_NATIVE_DRIVER }),
      Animated.sequence([
        Animated.timing(pop, { toValue: 1.04, duration: 160, easing: Easing.out(Easing.quad), useNativeDriver: USE_NATIVE_DRIVER }),
        Animated.spring(pop, { toValue: 1, friction: 4, tension: 160, useNativeDriver: USE_NATIVE_DRIVER }),
      ]),
      Animated.sequence([
        Animated.delay(260),
        Animated.spring(badge, { toValue: 1, friction: 4, tension: 120, useNativeDriver: USE_NATIVE_DRIVER }),
      ]),
    ]).start();
  }, [done, fill, pop, badge]);

  return { fill, pop, badge };
};

type CardView = {
  title: string;
  range: string;
  label: string | null;
  // 남은 초. null이면 타이머를 숨긴다.
  seconds: number | null;
  progress: number | null;
  // 카드 오른쪽 위 버튼: 시작할 시간이 된 할 일 = [시작], 시작 전 = [지금 시작], 5분을 놓친 할 일 = [늦었어도 시작], 휴식 = [건너뛰기]
  action: 'start' | 'now' | 'late' | 'skip' | null;
  // 타이머 대신 보여 줄 한 줄(시작을 못 한 일정)
  note?: string;
};

const clamp01 = (n: number) => Math.min(1, Math.max(0, n));

const viewOf = (state: NowState, nowSec: number): CardView => {
  if (state.kind === 'finished') {
    return { title: t('card.dayDone'), range: t('card.startedCount', { done: state.done, total: state.total }), label: null, seconds: null, progress: null, action: null };
  }

  const range = `${formatClock(state.item.startMin)} - ${formatClock(state.item.endMin)}`;
  const title = state.item.kind === 'task' ? state.item.title : t('common.break');

  switch (state.kind) {
    case 'task': {
      if (state.status === 'missed') {
        return { title, range, label: null, seconds: null, progress: null, action: 'late', note: t('card.missedNote') };
      }
      if (state.status === 'pending') {
        // 시작 시각부터 5분 동안: 마감까지 줄어드는 시간. 바는 마감을 향해 걷는다.
        const span = state.deadlineSec - state.startSec;
        return {
          title,
          range,
          label: t('card.untilDeadline'),
          seconds: state.deadlineSec - nowSec,
          progress: clamp01((nowSec - state.startSec) / span),
          action: 'start',
        };
      }
      return {
        title,
        range,
        label: t('card.remaining'),
        seconds: state.endSec - nowSec,
        progress: clamp01((nowSec - state.startSec) / (state.endSec - state.startSec)),
        action: null,
        ...(state.status === 'late' ? { note: t('card.lateNote') } : {}),
      };
    }
    case 'break':
      return {
        title,
        range,
        label: t('card.remaining'),
        seconds: state.endSec - nowSec,
        progress: clamp01((nowSec - state.startSec) / (state.endSec - state.startSec)),
        action: 'skip',
      };
    case 'before':
      return {
        title,
        range,
        label: t('card.untilStart'),
        seconds: state.endSec - nowSec,
        progress: 0,
        // 첫 일정이 할 일일 때만 미리 시작할 수 있다.
        action: state.item.kind === 'task' ? 'now' : null,
      };
  }
};

// 카드 내용이 다른 일정으로 바뀌면 새 내용이 오른쪽에서 밀려 들어온다(사용자 요청: 다음 일정이 카드에 들어오는 모션).
const useEnterOnChange = (key: string) => {
  const enter = useRef(new Animated.Value(1)).current;
  const lastKey = useRef(key);
  useEffect(() => {
    if (key === lastKey.current) return;
    lastKey.current = key;
    enter.setValue(0);
    Animated.timing(enter, { toValue: 1, duration: 420, easing: Easing.out(Easing.cubic), useNativeDriver: USE_NATIVE_DRIVER }).start();
  }, [key, enter]);
  return {
    opacity: enter,
    transform: [{ translateX: enter.interpolate({ inputRange: [0, 1], outputRange: [60, 0] }) }],
  };
};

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
};

// 글자 크기 설정에 따라 카드가 커질 수 있어서 위치를 고정하지 않고 위에서부터 쌓는다.
// 보통 크기에서는 디자인(높이 185)과 같다.
export const CurrentCard = ({ state: liveState, nowSec, onStart, onStartNow, onLateStart, onSkipBreak, showTapHint = true }: CurrentCardProps) => {
  const colors = useColors();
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
  useEffect(() => setApeGone(false), [itemKey]);
  // 휴식 중에는 유인원이 걸을 필요가 없어서 그리지 않고 바만 움직인다(사용자 요청).
  const apeHidden = started || state.kind === 'break' || apeGone;
  // 시작할 일정이 있는 카드(시작 마감 / 시작 전 / 놓침)는 시작 버튼만 크게 둔다(사용자 요청: 시작하는 느낌이 나게).
  const bigAction = view.action === 'start' || view.action === 'now' || view.action === 'late';
  // 시작하기 전(시작 마감 중·시작 시각 전)에는 카드 아무 곳이나 눌러도 시작된다(사용자 요청). 놓친 일정([늦었어도 시작])은 실수로 누르지 않게 버튼만.
  const tapStart = view.action === 'start' || view.action === 'now';
  // 안내 문구가 투명해졌다 돌아오기를 반복한다.
  const pulse = useRef(new Animated.Value(1)).current;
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
  const cardMin = useRef(new Animated.Value(tapStart ? CARD_TALL : CARD_MIN)).current;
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
  const ringA = useRef(new Animated.Value(0)).current;
  const ringB = useRef(new Animated.Value(0)).current;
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
  type HumanMode = 'walk' | 'fly' | 'tilt' | 'tiltBack' | 'kick' | 'rest';
  const [seqActive, setSeqActive] = useState(false);
  const seq = useRef(false);
  const [humanMode, setHumanModeState] = useState<HumanMode>('walk');
  const humanModeRef = useRef<HumanMode>('walk');
  const setHumanMode = (mode: HumanMode) => {
    humanModeRef.current = mode;
    setHumanModeState(mode);
  };
  const [humanFlip, setHumanFlip] = useState(false);
  const hx = useRef(new Animated.Value(0)).current; // 사람 가운데 가로 위치(카드 안). 바 위에서는 진행 위치에 더하는 보정값
  const hb = useRef(new Animated.Value(BAR_HIP)).current; // 엉덩이 높이(카드 바닥에서). 크기·기울기는 엉덩이 기준
  const hs = useRef(new Animated.Value(1)).current; // 크기
  const hr = useRef(new Animated.Value(0)).current; // 날아가는 방향으로 기울이는 각도(도)
  const ho = useRef(new Animated.Value(1)).current; // 투명도
  const hw = useRef(new Animated.Value(started ? 1 : 0)).current; // 1이면 진행 위치를 따라간다
  const burst = useRef(new Animated.Value(0)).current; // 벽이 깨지는 금
  const progressNow = useRef(0);
  const sizeRef = useRef(cardSize);
  sizeRef.current = cardSize;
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

  // 시작 버튼(키보드·화면 읽기 도구)으로 눌렀을 때는 카드 가운데 위쪽에서 나온다. 카드를 직접 누르면 누른 자리에서 나온다.
  const pressButton = () => {
    if (tapStart) runKick(null);
    else press();
  };
  const pressCard = (event: GestureResponderEvent) => {
    // 앱은 locationX/Y, 웹은 offsetX/Y(오버레이가 카드 전체라 카드 안 좌표와 같다)
    const ne = event.nativeEvent as unknown as { locationX?: number; locationY?: number; offsetX?: number; offsetY?: number };
    const x = ne.locationX ?? ne.offsetX;
    const y = ne.locationY ?? ne.offsetY;
    runKick(typeof x === 'number' && typeof y === 'number' && Number.isFinite(x) && Number.isFinite(y) ? { x, y } : null);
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
          <HumanFigure mode={humanMode} height={HUMAN_HEIGHT} color={colors.onCard} flip={humanFlip} onContact={kickContact} onDone={handleHumanDone} />
        </Animated.View>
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

// 읽을 때마다 지금 언어로(언어를 바꾸면 바로 바뀐다).
const ACTION_TEXT = {
  get start() {
    return t('action.start');
  },
  get now() {
    return t('action.now');
  },
  get late() {
    return t('action.late');
  },
  get skip() {
    return t('action.skip');
  },
};
const ACTION_LABEL = {
  get start() {
    return t('action.start');
  },
  get now() {
    return t('action.now');
  },
  get late() {
    return t('action.late');
  },
  get skip() {
    return t('action.skipA11y');
  },
};

const CARD_RADIUS = 20;
const CARD_MIN = 185; // 평소 카드 높이(디자인)
const CARD_TALL = 330; // 시작하기 전 카드 높이(누를 곳을 넓게)
const CARD_PADDING_X = 20;
const CARD_PADDING_BOTTOM = 22;
const BAR_HEIGHT = 4;
const BAR_FOOT = CARD_PADDING_BOTTOM + BAR_HEIGHT; // 사람 발이 서는 높이(카드 바닥에서 진행 바 위쪽까지)
const BAR_HIP = BAR_FOOT + HUMAN_HEIGHT * HIP_OFF; // 그때의 엉덩이 높이

// 날아가는 방향(가로 dx, 화면 아래쪽이 +인 dy)에 맞춰 눕힌 몸을 기울이는 각도. 왼쪽으로 가면(그림을 뒤집어 놓았으니) 부호가 반대.
const slopeDeg = (dx: number, dy: number) => {
  const deg = (Math.atan2(dy, Math.max(1, Math.abs(dx))) * 180) / Math.PI;
  const clamped = Math.max(-50, Math.min(50, deg));
  return dx >= 0 ? clamped : -clamped;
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
