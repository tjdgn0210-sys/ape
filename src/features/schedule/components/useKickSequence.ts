import { useEffect, useMemo, useRef, useState } from 'react';
import { Animated, Easing } from 'react-native';

import { useLatest } from '@/lib/useLatest';

import { HUMAN_ASPECT_W, type HumanMode } from './HumanFigure';
import { APE_WIDTH, HUMAN_HEIGHT, EMERGE_SCALE, FLY_SPEED, CARD_MIN, CARD_PADDING_X, BAR_HIP, slopeDeg } from './cardLayout';

type KickSequenceOptions = {
  cardSize: { width: number; height: number };
  progressValue: Animated.Value;
  // 이미 시작한 카드로 처음 그려지는지
  started: boolean;
  // 연출이 모두 끝났을 때
  onFinish: () => void;
};

type KickOptions = {
  // 누른 자리(모르면 null)
  point: { x: number; y: number } | null;
  // 누른 순간의 남은 시간 바 진행(0~1)
  progress: number;
  // 발이 닿는 순간에 할 일
  onContact: () => void;
};

// ── 사람(슈퍼맨)이 벽을 뚫고 나와 날아가 유인원을 걷어차고 왔던 길로 돌아가는 연출(사용자 요청) ──
// 누른 자리에서 사람이 벽을 뚫고 나와 → 슈퍼맨처럼 날아서 바 위 유인원 바로 왼쪽에 내려앉아 → 발로 걷어찬다(그 순간 시작이 기록되고
// 카드가 줄어든다) → 다시 날아올라 왔던 길(누른 자리)로 돌아가 벽 속으로 사라진다. 그 뒤 시작한 카드에서는 바 위에는 아무도 없다.
// 시작을 기록하는 시각은 누른 시각 그대로다(연출이 길어도 5분 마감에 불리하지 않게).
export const useKickSequence = ({ cardSize, progressValue, started, onFinish }: KickSequenceOptions) => {
  const [active, setActive] = useState(false);
  const seq = useRef(false);
  const [mode, setModeState] = useState<HumanMode>('walk');
  const modeRef = useRef<HumanMode>('walk');
  const setMode = (next: HumanMode) => {
    modeRef.current = next;
    setModeState(next);
  };
  const [flip, setFlip] = useState(false);
  const [hx] = useState(() => new Animated.Value(0)); // 사람 가운데 가로 위치(카드 안). 바 위에서는 진행 위치에 더하는 보정값
  const [hb] = useState(() => new Animated.Value(BAR_HIP)); // 엉덩이 높이(카드 바닥에서). 크기·기울기는 엉덩이 기준
  const [hs] = useState(() => new Animated.Value(1)); // 크기
  const [hr] = useState(() => new Animated.Value(0)); // 날아가는 방향으로 기울이는 각도(도)
  const [ho] = useState(() => new Animated.Value(1)); // 투명도
  const [hw] = useState(() => new Animated.Value(started ? 1 : 0)); // 1이면 진행 위치를 따라간다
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
  const left = useMemo(() => Animated.add(hx, Animated.multiply(hw, progressX)), [hx, hw, progressX]);

  // 연출이 모두 끝났다: 사람은 벽 속으로 사라졌고, 바 위에는 아무도 없다(사용자 요청).
  const finishSequence = () => {
    seq.current = false;
    hw.setValue(0);
    setActive(false);
    onFinish();
  };

  // 발차기 뒤: 다시 날아올라 왔던 길로 돌아가 벽 속으로 사라진다.
  const flyBack = () => {
    const { startX, startHip, landX } = route.current;
    const backHip = Math.min(startHip, CARD_MIN - 40); // 그 사이 카드가 줄어들어서 카드 안에 들어오게
    const dx = startX - landX;
    setFlip(dx < 0);
    hr.setValue(slopeDeg(dx, BAR_HIP - backHip));
    setMode('fly');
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
  const onDone = () => {
    const current = modeRef.current;
    if (current === 'tilt') setMode('kick');
    else if (current === 'kick') setMode('tiltBack');
    else if (current === 'tiltBack') flyBack();
  };

  // 발이 닿는 순간: 누를 때 맡긴 일을 한 번만 한다.
  const onContact = () => {
    const run = pendingPress.current;
    pendingPress.current = null;
    run?.();
  };

  // 이미 연출 중이면 시작하지 않고 false.
  const isRunning = () => seq.current;

  const start = ({ point, progress, onContact: contact }: KickOptions) => {
    seq.current = true;
    pendingPress.current = contact;
    setActive(true);
    const { width, height } = sizeRef.current;
    const from = point ?? { x: width / 2, y: height * 0.35 };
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
    setFlip(dx < 0);
    setMode('fly');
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
      setFlip(false);
      setMode('tilt');
    });
    return from;
  };

  return {
    active,
    isRunning,
    start,
    human: { mode, flip, width: humanW, left, hipBottom: hb, scale: hs, tilt: hr, opacity: ho, onContact, onDone },
  };
};
