import { t, useLanguage } from '@/i18n';
import { Redirect, useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, StyleSheet, View } from 'react-native';

import { Screen } from '@/components/ui';
import { showConfirm } from '@/features/confirm/confirmStore';
import { MainTabs } from '@/features/navigation/MainTabs';
import { StepFooter } from '@/features/plan/StepFooter';
import { StepHeader } from '@/features/plan/StepHeader';
import { useFlowGate } from '@/features/plan/useFlowGate';
import { usePlanDraft } from '@/features/plan/usePlanDraft';
import { TimePickerSheet } from '@/features/schedule/components/TimePickerSheet';
import { TimeRangeCard } from '@/features/schedule/components/TimeRangeCard';
import { refreshStaleDraft } from '@/features/schedule/draftStore';
import { usePlanStore } from '@/features/schedule/planStore';
import { dateKeyOf, formatDuration, minuteOfDayOf } from '@/lib/time';

type PickerTarget = 'start' | 'end' | null;

// 오늘 계획이 있으면 계획표로 보내는 건 앱을 처음 열 때 한 번만 한다(그래야 하단 탭으로 이 화면에 돌아와 계획을 고칠 수 있다).
// (모듈 변수를 그리는 도중에 바꾸지 않도록 객체에 담아 effect에서만 바꾼다.)
const launch = { checked: false };

// 1단계 — 오늘 쓸 수 있는 시간(시작·종료)만 정한다. [다음] → 2단계 할 일 → 3단계 쉬는 시간 → 계획표.
// 누를 곳: 시작, 종료, [다음] (그리고 아래 탭).
const TimeStep = () => {
  // 언어를 바꾸면 이 화면을 다시 그린다.
  useLanguage();
  const router = useRouter();
  const gate = useFlowGate();
  const { now, startMin, endMin, available, timeValid, setDraft } = usePlanDraft();
  const hasTodayPlan = usePlanStore((state) => state.plan?.dateKey) === dateKeyOf(now);
  const [picker, setPicker] = useState<PickerTarget>(null);
  // 시트가 닫히며 내려가는 동안에도 열었던 쪽(시작/종료) 제목·값을 유지한다(닫히는 순간 "시작 시간"으로 바뀌어 보이던 것).
  const [lastPicker, setLastPicker] = useState<'start' | 'end'>('start');
  if (picker !== null && picker !== lastPicker) setLastPicker(picker);
  const shownPicker = picker ?? lastPicker;
  // 앱을 처음 열 때 계획표로 보낼지(저장값을 다 읽은 뒤 한 번 정한다).
  const [launchRedirect, setLaunchRedirect] = useState<boolean | null>(null);
  // 저장값을 다 읽은 뒤(이번 달이 끝나지 않았을 때) 한 번만 정한다. 그리는 도중이 아니라 effect에서 정해서, 결정 전에는 빈 화면을 보여 준다.
  const decided = useRef(false);
  const ready = gate.ready && !gate.ended;
  useEffect(() => {
    if (!ready || decided.current) return;
    decided.current = true;
    const go = !launch.checked && hasTodayPlan;
    launch.checked = true;
    setLaunchRedirect(go);
  }, [ready, hasTodayPlan]);
  // 마지막으로 누른 쪽이 검은 면이 된다(처음에는 시작).
  const [active, setActive] = useState<'start' | 'end'>('start');

  // BUG-01: 화면이 보일 때·앱이 다시 앞으로 나올 때, 지난 시간(종료가 이미 지났거나 날짜가 바뀜)이면 기본값으로 다시 맞춘다.
  useFocusEffect(
    useCallback(() => {
      refreshStaleDraft();
      const subscription = AppState.addEventListener('change', (state) => {
        if (state === 'active') refreshStaleDraft();
      });
      return () => subscription.remove();
    }, []),
  );

  // 시작은 지금보다 이를 수 없다.
  const confirmTime = (minuteOfDay: number) => {
    if (picker === 'start') setDraft({ startMin: Math.max(minuteOfDay, minuteOfDayOf(new Date())), endMin });
    else setDraft({ startMin, endMin: minuteOfDay });
    setPicker(null);
  };

  const goNext = () => {
    // 지금 시각으로 맞춘 시작을 저장해 두고 넘어간다(그 사이 시작 시각이 지났으면 지금으로).
    const from = Math.max(startMin, minuteOfDayOf(new Date()));
    if (endMin <= from) {
      showConfirm(t('time.checkTitle'), t('time.checkBody'), [{ text: t('common.ok') }]);
      return;
    }
    setDraft({ startMin: from, endMin });
    router.push('/tasks');
  };

  // 저장된 계획표를 읽기 전에는 빈 화면, 오늘 계획이 있으면 앱을 처음 열 때만 바로 계획표로 보낸다(깜빡임 방지).
  if (!gate.ready) return <Screen>{null}</Screen>;
  // 이번 달 5번째 실패가 나면 새 계획을 만들 수 없다.
  if (gate.ended) return <Redirect href="/ended" />;
  // 한 번 정한 결과는 이 화면이 사라질 때까지 유지한다. 예전엔 첫 그리기에서만 <Redirect>를 돌려줘서,
  // 바로 이어진 다시 그리기(시간 초안 새로 맞춤 등)가 <Redirect>를 지워 계획표로 가지 않는 경우가 있었다.
  if (launchRedirect === null) return <Screen>{null}</Screen>;
  if (launchRedirect) return <Redirect href="/schedule" />;

  return (
    <Screen bottomBar={<MainTabs active="tasks" />}>
      <View style={styles.body}>
        <StepHeader step={1} title={t('time.stepTitle')} quiet note={timeValid ? t('time.total', { duration: formatDuration(available) }) : undefined} />
        <View style={styles.card}>
          <TimeRangeCard
            startMin={startMin}
            endMin={endMin}
            available={available}
            active={active}
            onPressStart={() => {
              setActive('start');
              setPicker('start');
            }}
            onPressEnd={() => {
              setActive('end');
              setPicker('end');
            }}
          />
        </View>
      </View>

      <StepFooter onNext={goNext} />

      <TimePickerSheet
        visible={picker !== null}
        title={shownPicker === 'end' ? t('time.endTitle') : t('time.startTitle')}
        value={shownPicker === 'end' ? endMin : startMin}
        onClose={() => setPicker(null)}
        onConfirm={confirmTime}
      />
    </Screen>
  );
};

const styles = StyleSheet.create({
  body: { flex: 1 },
  // 화면 좌우 여백을 뚫고 가로 전체를 쓴다(반으로 나눈 흰색/검정이 화면 끝까지 닿게).
  card: { flex: 1, marginTop: 20, marginBottom: 12, marginHorizontal: -24 },
});

export default TimeStep;
