import { Redirect, useFocusEffect, useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { AppState, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';

import { AppHeader, Button, Screen } from '@/components/ui';
import { showConfirm } from '@/features/confirm/confirmStore';
import { EventHero } from '@/features/holidays/EventHero';
import { specialDayLine } from '@/features/holidays/holidays';
import { MainTabs } from '@/features/navigation/MainTabs';
import { useFlowGate } from '@/features/plan/useFlowGate';
import { usePlanDraft } from '@/features/plan/usePlanDraft';
import { rebuildsLeft } from '@/features/schedule/carryOver';
import { TimeRangeCard, type TimeSide } from '@/features/schedule/components/TimeRangeCard';
import { TimeWheels } from '@/features/schedule/components/TimeWheels';
import { WHEEL_ROW } from '@/features/schedule/components/WheelColumn';
import { dropYesterdayDraft, refreshStaleDraft, useDraftStore } from '@/features/schedule/draftStore';
import { usePlanStore } from '@/features/schedule/planStore';
import { LATEST_END, clampEnd, isTooLateToday, isTooShort } from '@/features/schedule/presets';
import { MAX_REBUILDS_PER_DAY } from '@/features/schedule/types';
import { t, useLanguage } from '@/i18n';
import { dateKeyOf, formatClockLabel, formatDuration, minuteOfDayOf } from '@/lib/time';
import { layout, useFontScale } from '@/theme';

// 휠 다섯 줄 + 위 흑백 직사각형이 들어가는 높이. 이보다 낮으면(320×568 등) 세 줄만 보인다(Estimate).
const FULL_ROWS = 5;
const SHORT_ROWS = 3;
const ABOVE_WHEEL = 160;
// 높이를 재기 전 첫 그림에 쓰는 짐작(머리글·버튼·탭이 차지하는 높이, Estimate)
const OUTSIDE_WHEEL = 330;
// 이보다 낮은 화면에서 글자를 크게 했거나 쉬는 날 줄이 있으면 제목·여백을 줄인다. 안 줄이면 휠 아랫줄이 가려진다(Estimate).
const TIGHT_HEIGHT = 600;

// 1단계 — 오늘 쓸 수 있는 시간. 위의 흑백 직사각형에서 시작·종료 중 고칠 쪽을 누르고 아래 휠을 돌린다. 휠이 멈추면 그대로 정해진다([확인] 없음).
// 오늘 계획이 있으면 계획표로 보낸다. 계획표의 [계획 바꾸기](/?edit=1)로 왔을 때만 여기서 다시 고친다.
const TimeStep = () => {
  // 언어를 바꾸면 이 화면을 다시 그린다.
  useLanguage();
  const router = useRouter();
  const { edit } = useLocalSearchParams<{ edit?: string }>();
  const gate = useFlowGate();
  const scale = useFontScale();
  const windowHeight = useWindowDimensions().height;
  const { now, nowMin, startMin, endMin, setDraft } = usePlanDraft();
  const plan = usePlanStore((state) => state.plan);
  const todayKey = dateKeyOf(now);
  const hasTodayPlan = plan?.dateKey === todayKey;
  const editing = hasTodayPlan && edit === '1';

  // 시작은 지금으로 맞춰져 있어서 보통 종료만 고친다. 그래서 처음에는 종료가 골라져 있다.
  const [side, setSide] = useState<TimeSide>('end');
  // 휠을 돌리는 동안의 시각(멈추면 저장하고 비운다). 위 숫자와 총 시간이 휠을 바로 따라간다.
  const [turning, setTurning] = useState<number | null>(null);
  // 시작을 지금보다 이르게 돌려 되돌렸으면 다음에 고칠 때까지 까닭을 보여 준다(돌리는 중을 막지 않게 창은 띄우지 않는다).
  const [pastStart, setPastStart] = useState(false);
  // 시작은 지금보다 이를 수 없다.
  const shownStart = side === 'start' && turning !== null ? Math.max(turning, nowMin) : startMin;
  const shownEnd = side === 'end' && turning !== null ? clampEnd(turning) : endMin;
  const available = shownEnd - shownStart;
  // 밤 11시 50분쯤부터는 무엇을 골라도 할 일이 들어가지 않는다. 시간을 고치라고 하지 않고 그 이유를 말한다.
  const checkText = t(isTooLateToday(nowMin) ? 'time.tooLate' : 'time.checkBody');
  const tooShortText = t(isTooLateToday(nowMin) ? 'time.tooLate' : 'time.tooShort');
  const short = isTooShort(shownStart, shownEnd);
  const problem = available <= 0 ? checkText : pastStart ? t('time.pastStart') : short ? tooShortText : null;

  // 휠이 구르는 중에 [다음]이나 시작·종료를 누르면, 멈춰서 값이 정해진 뒤에 한다.
  // (구르는 중의 값으로 넘어가면 맞는 시간인데도 막히거나 다른 시각이 저장된다.)
  const rolling = useRef(false);
  const waiting = useRef<(() => void) | null>(null);
  const whenStill = (action: () => void) => {
    if (rolling.current) waiting.current = action;
    else action();
  };
  const onRollingChange = (moving: boolean) => {
    rolling.current = moving;
    if (moving) return;
    const action = waiting.current;
    waiting.current = null;
    action?.();
  };
  // 휠을 다시 만지면 앞서 누른 것은 없던 일로 한다.
  const onTouchingChange = (next: boolean) => {
    if (next) waiting.current = null;
    setTouching(next);
  };
  // 기다리는 사이 다른 화면으로 가면 [다음]이 뒤늦게 눌리지 않게 비운다.
  useFocusEffect(
    useCallback(() => {
      rolling.current = false;
      return () => {
        waiting.current = null;
      };
    }, []),
  );

  const selectSide = (next: TimeSide) =>
    whenStill(() => {
      setTurning(null);
      setPastStart(false);
      setSide(next);
    });
  const saveTime = (minuteOfDay: number) => {
    setTurning(null);
    // 이 화면을 켜 둔 채 자정이 지났으면 어제 시간부터 버린다(다른 쪽 시각이 어제 값으로 저장되지 않게).
    dropYesterdayDraft();
    const draft = useDraftStore.getState();
    const from = minuteOfDayOf(new Date());
    setPastStart(side === 'start' && minuteOfDay < from);
    if (side === 'start') {
      setDraft({ startMin: Math.max(minuteOfDay, from), endMin: draft.endMin });
      return;
    }
    const end = clampEnd(minuteOfDay);
    setDraft({ startMin: Math.max(draft.startMin, from), endMin: end });
    // 고른 시각이 말없이 바뀌지 않게 이유를 알린다.
    if (end !== minuteOfDay) showConfirm(t('time.latestTitle', { time: formatClockLabel(LATEST_END) }), undefined, [{ text: t('common.ok') }]);
  };

  // BUG-01: 화면이 보일 때·앱이 다시 앞으로 나올 때, 지난 시간(종료가 이미 지났거나 날짜가 바뀜)이면 기본값으로 다시 맞춘다.
  useFocusEffect(
    useCallback(() => {
      refreshStaleDraft();
      const subscription = AppState.addEventListener('change', (state) => {
        if (state === 'active') refreshStaleDraft();
      });
      return () => subscription.remove();
      // eslint-disable-next-line react-hooks/exhaustive-deps -- 화면을 켜 둔 채 자정이 지나도(todayKey가 바뀌면) 다시 확인한다.
    }, [todayKey]),
  );

  const backToSchedule = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace('/schedule');
  }, [router]);

  // 오늘 바꿀 수 있는 횟수를 다 썼으면 시간과 할 일을 다 고친 뒤가 아니라 여기 들어오자마자 알린다.
  const limitReached = editing && rebuildsLeft(plan, todayKey) <= 0;
  const showLimit = useCallback(
    () =>
      showConfirm(t('break.replaceLimitTitle'), t('break.replaceLimitBody', { max: MAX_REBUILDS_PER_DAY }), [
        { text: t('common.ok'), onPress: backToSchedule },
      ]),
    [backToSchedule],
  );
  useFocusEffect(
    useCallback(() => {
      if (limitReached) showLimit();
    }, [limitReached, showLimit]),
  );

  const goNext = () => {
    if (limitReached) {
      showLimit();
      return;
    }
    // 지금 시각으로 맞춘 시작을 저장해 두고 넘어간다(그 사이 시작 시각이 지났으면 지금으로).
    // 휠이 막 멈춘 직후에도 불리므로 화면 값이 아니라 저장된 값을 읽는다.
    dropYesterdayDraft();
    const draft = useDraftStore.getState();
    const from = Math.max(draft.startMin, minuteOfDayOf(new Date()));
    if (isTooShort(from, draft.endMin)) {
      showConfirm(t('time.checkTitle'), draft.endMin <= from ? checkText : tooShortText, [{ text: t('common.ok') }]);
      return;
    }
    setTurning(null);
    setDraft({ startMin: from, endMin: draft.endMin });
    router.navigate('/tasks');
  };

  // 휠과 직사각형이 놓이는 자리의 높이. 재기 전에는 화면 높이로 짐작한다.
  const [room, setRoom] = useState<number | null>(null);
  const rows = (room ?? windowHeight - OUTSIDE_WHEEL) >= WHEEL_ROW * FULL_ROWS + ABOVE_WHEEL * scale ? FULL_ROWS : SHORT_ROWS;
  // 휠을 만지는 동안에는 바깥이 같이 스크롤되지 않게 잠근다(바깥은 글자를 아주 크게 한 낮은 화면에서만 스크롤된다).
  const [touching, setTouching] = useState(false);
  const special = specialDayLine(todayKey);
  const tight = windowHeight < TIGHT_HEIGHT && (scale > 1 || special !== null);

  // 저장된 값을 다 읽기 전에는 빈 화면(기본값이 잠깐 보였다가 바뀌지 않게).
  if (!gate.ready) return <Screen>{null}</Screen>;
  // 이번 달 5번째 실패가 나면 새 계획을 만들 수 없다.
  if (gate.ended) return <Redirect href="/ended" />;
  if (hasTodayPlan && !editing) return <Redirect href="/schedule" />;

  return (
    <Screen bottomBar={<MainTabs active="today" />}>
      <AppHeader
        title={t('time.stepTitle')}
        special={special}
        compact={tight}
        subtitle={problem ?? t('time.total', { duration: formatDuration(available) })}
        subtitleTone={problem === null ? 'secondary' : 'danger'}
        onBack={editing ? backToSchedule : undefined}
        step={{ now: 1, total: 2 }}
      />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.content, tight && styles.contentTight]}
        scrollEnabled={!touching}
        bounces={false}
        showsVerticalScrollIndicator={false}
        onLayout={(event) => setRoom(event.nativeEvent.layout.height)}
      >
        {/* 직사각형이 남는 높이를 차지해서 휠은 늘 아래에 있다. */}
        <TimeRangeCard startMin={shownStart} endMin={shownEnd} side={side} onSelect={selectSide} compact={tight} />
        <View style={tight ? styles.wheelsTight : styles.wheels}>
          <TimeWheels value={side === 'start' ? startMin : endMin} onChange={saveTime} onPreview={setTurning} rows={rows} onTouchingChange={onTouchingChange} onRollingChange={onRollingChange} />
        </View>
        <EventHero onlySpecial />
      </ScrollView>
      <Button label={t('common.next')} onPress={() => whenStill(goNext)} style={styles.next} />
    </Screen>
  );
};

const styles = StyleSheet.create({
  scroll: { flex: 1, marginHorizontal: -layout.screenMargin },
  content: { flexGrow: 1, paddingHorizontal: layout.screenMargin, paddingVertical: 8 },
  contentTight: { paddingVertical: 2 },
  wheels: { marginTop: 12 },
  wheelsTight: { marginTop: 4 },
  next: { marginTop: 8 },
});

export default TimeStep;
