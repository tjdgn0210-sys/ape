import { useEffect, useRef, useState } from 'react';
import { Animated, Easing } from 'react-native';

import { isReduceMotion, useReduceMotion } from '@/lib/reduceMotion';

import { useStartEffectStore } from '../startEffectStore';
import { CARD_MIN, DROP_DELAY_MS, DROP_FROM, USE_NATIVE_DRIVER } from './cardLayout';

// 계획표 카드의 애니메이션 훅들(시작 때 떨어지기, 진행률 부드럽게, 시작 성공 전환, 내용 밀려 들어오기, ▶ 숨쉬기, 카드 키).
// 기기의 "동작 줄이기"가 켜져 있으면 움직이지 않고 끝 모습으로 바로 바뀐다(내용이 바뀔 때만 흐려지며 바뀐다).

export const useStartDrop = () => {
  const [armed] = useState(() => useStartEffectStore.getState().armed && !isReduceMotion());
  // 떨어지는 동안만 카드 밖(위쪽)을 잘라 낸다. 끝나면 완료 효과의 유인원이 카드 밖으로 나갈 수 있게 푼다.
  const [clipping, setClipping] = useState(armed);
  const [fall] = useState(() => new Animated.Value(armed ? DROP_FROM : 0));
  const [thud] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (!armed) {
      // 동작 줄이기로 건너뛴 효과가 다음에 나오지 않게 끈다.
      if (useStartEffectStore.getState().armed) useStartEffectStore.getState().disarm();
      return;
    }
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

// 1초마다 바뀌는 진행률을 1초에 걸쳐 부드럽게 따라가게 해서 유인원이 뚝뚝 끊기지 않고 걸어간다.
export const useSmoothProgress = (progress: number) => {
  const [value] = useState(() => new Animated.Value(progress));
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
export const useDoneTransition = (done: boolean) => {
  const [fill] = useState(() => new Animated.Value(done ? 1 : 0));
  const [pop] = useState(() => new Animated.Value(1));
  const [badge] = useState(() => new Animated.Value(done ? 1 : 0));
  const wasDone = useRef(done);

  useEffect(() => {
    if (done === wasDone.current) return;
    wasDone.current = done;
    if (isReduceMotion()) {
      fill.setValue(done ? 1 : 0);
      badge.setValue(done ? 1 : 0);
      return;
    }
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


// 카드 내용이 다른 일정으로 바뀌면 새 내용이 오른쪽에서 밀려 들어온다(사용자 요청: 다음 일정이 카드에 들어오는 모션).
export const useEnterOnChange = (key: string) => {
  const [enter] = useState(() => new Animated.Value(1));
  const lastKey = useRef(key);
  const reduce = useReduceMotion();
  useEffect(() => {
    if (key === lastKey.current) return;
    lastKey.current = key;
    enter.setValue(0);
    Animated.timing(enter, { toValue: 1, duration: 420, easing: Easing.out(Easing.cubic), useNativeDriver: USE_NATIVE_DRIVER }).start();
  }, [key, enter]);
  return {
    opacity: enter,
    transform: [{ translateX: enter.interpolate({ inputRange: [0, 1], outputRange: [reduce ? 0 : 60, 0] }) }],
  };
};

// 시작 마감이 줄어드는 5분 동안에만 ▶가 숨 쉬듯 옅어졌다 돌아온다(지금 눌러야 한다는 뜻).
export const usePulse = (pending: boolean) => {
  const [pulse] = useState(() => new Animated.Value(1));
  const reduce = useReduceMotion();
  useEffect(() => {
    if (!pending || reduce) return;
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
  }, [pending, reduce, pulse]);
  return pulse;
};

// 누를 때가 된 카드는 누를 곳이 넓게 키가 크고(readyHeight), 시작을 누르면 원래 크기(CARD_MIN)로 줄어들며 시작한 카드가 된다(사용자 요청).
// 처음 그릴 때는 바로 그 크기이고, 이후 바뀔 때만 움직인다. 키(minHeight)는 JS 구동이라 변형(네이티브)을 쓰는 바깥 View와 나눠 둔다.
export const useCardGrow = (ready: boolean, readyHeight: number) => {
  const [cardMin] = useState(() => new Animated.Value(ready ? readyHeight : CARD_MIN));
  const sizeMounted = useRef(false);
  useEffect(() => {
    if (!sizeMounted.current) {
      sizeMounted.current = true;
      return;
    }
    if (isReduceMotion()) {
      cardMin.setValue(ready ? readyHeight : CARD_MIN);
      return;
    }
    // 줄어들기는 유인원이 날아갈 자리를 재는 시간(measureInWindow)을 주려고 살짝 늦게 시작한다.
    const animation = Animated.timing(cardMin, {
      toValue: ready ? readyHeight : CARD_MIN,
      duration: ready ? 450 : 560,
      delay: ready ? 0 : 90,
      easing: Easing.inOut(Easing.cubic),
      useNativeDriver: false,
    });
    animation.start();
    return () => animation.stop();
  }, [ready, readyHeight, cardMin]);
  return cardMin;
};
