import { t, useLanguage } from '@/i18n';
import { Redirect, useRouter } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';

import { AppText, Screen, SegmentedControl } from '@/components/ui';
import { showConfirm } from '@/features/confirm/confirmStore';
import { MainTabs } from '@/features/navigation/MainTabs';
import { StepFooter } from '@/features/plan/StepFooter';
import { StepHeader } from '@/features/plan/StepHeader';
import { useFlowGate } from '@/features/plan/useFlowGate';
import { usePlanDraft } from '@/features/plan/usePlanDraft';
import { settleStalePlan } from '@/features/history/useSettlement';
import { breakPolicyOf, buildSchedule } from '@/features/schedule/buildSchedule';
import { carryOverOf, lockedByRebuild, planningTasksOf, rebuildsLeft } from '@/features/schedule/carryOver';
import { useDraftStore } from '@/features/schedule/draftStore';
import { useLastPlanStore } from '@/features/schedule/lastPlanStore';
import { usePlanStore } from '@/features/schedule/planStore';
import { usePrefsStore } from '@/features/schedule/prefsStore';
import { useStartEffectStore } from '@/features/schedule/startEffectStore';
import {
  MANUAL_BREAK,
  MAX_REBUILDS_PER_DAY,
  STYLE_HINT,
  STYLE_LABEL,
  STYLE_ORDER,
  type BreakMode,
} from '@/features/schedule/types';
import { usePreviousPlanStore } from '@/features/tasks/previousPlanStore';
import { useTaskStore } from '@/features/tasks/taskStore';
import { dateKeyOf, formatClock12, formatDuration, minuteOfDayOf, secondOfDayOf } from '@/lib/time';
import { layout } from '@/theme';

// 언어가 바뀌면 다시 만들어야 해서 함수로 둔다.
const modeOptions = (): readonly { value: BreakMode; label: string }[] => [
  { value: 'auto', label: t('breakMode.auto') },
  { value: 'manual', label: t('breakMode.manual') },
];
const styleOptions = () => STYLE_ORDER.map((option) => ({ value: option, label: STYLE_LABEL[option] }));

// "오후 2:30"(영어는 "2:30 PM")
const clockLabel = (minuteOfDay: number) => {
  const { period, text, periodAfter } = formatClock12(minuteOfDay);
  return periodAfter ? `${text} ${period}` : `${period} ${text}`;
};

// 3단계 — 쉬는 시간(자동 / 직접). 자동이면 빠르게·보통·여유 중에서 고른다.
// 마지막 [계획 만들기]를 누르면 지금 시각을 기준으로 시간표를 짜서 저장하고 계획표로 간다(거기서 시작).
const BreakStep = () => {
  // 언어를 바꾸면 이 화면을 다시 그린다.
  useLanguage();
  const router = useRouter();
  const { width } = useWindowDimensions();
  const gate = useFlowGate();
  // BUG-02: 미리보기(총 쉬는 시간·시작 가능 여부)도 실제 저장과 같은 기준(첫 할 일은 다음 분부터)으로 계산한다.
  const { planStartMin: startMin, endMin, draftStart, planTimeValid: timeValid } = usePlanDraft();

  const breakMode = usePrefsStore((state) => state.breakMode);
  const manualBreakMin = usePrefsStore((state) => state.manualBreakMin);
  const style = usePrefsStore((state) => state.style);
  const setPrefs = usePrefsStore((state) => state.setPrefs);
  const prefs = useMemo(() => ({ breakMode, manualBreakMin, style }), [breakMode, manualBreakMin, style]);
  const breaks = useMemo(() => breakPolicyOf(prefs), [prefs]);

  const allTasks = useTaskStore((state) => state.tasks);
  const currentPlan = usePlanStore((state) => state.plan);
  const todayKey = dateKeyOf(new Date());
  const hasTodayPlan = currentPlan?.dateKey === todayKey;
  const setPlan = usePlanStore((state) => state.setPlan);
  // 오늘 이미 제때 시작한 할 일은 다시 짜지 않는다(성공으로 남는다).
  const tasks = useMemo(() => planningTasksOf(allTasks, currentPlan, todayKey), [allTasks, currentPlan, todayKey]);

  const result = useMemo(() => buildSchedule({ tasks, startMin, endMin, breaks }), [tasks, startMin, endMin, breaks]);
  const taskCount = result.items.filter((item) => item.kind === 'task').length;
  // 쉬는 시간 전체 합
  const breakTotal = result.items.reduce((sum, item) => (item.kind === 'break' ? sum + (item.endMin - item.startMin) : sum), 0);
  const canStart = timeValid && result.items.length > 0;

  const stepBreak = (delta: number) =>
    setPrefs({ ...prefs, manualBreakMin: Math.min(MANUAL_BREAK.max, Math.max(MANUAL_BREAK.min, manualBreakMin + delta)) });

  // 누르는 순간의 시각으로 시간표를 다시 만들어 저장하고 계획표로 간다.
  const startPlan = () => {
    const pressed = new Date();
    const pressKey = dateKeyOf(pressed);
    // 자정이 막 지나 아직 정산 전인 지난 계획이 있으면 먼저 확정한다(덮어쓰면 그날 실패가 사라진다).
    settleStalePlan(pressKey, true);
    const previous = usePlanStore.getState().plan;
    const planTasks = planningTasksOf(useTaskStore.getState().tasks, previous, pressKey);
    // 첫 할 일은 다음 분부터 시작한다. 지금 분에서 시작하면 이미 지난 초만큼 5분 시작 시간이 줄어든다(최대 59초).
    const nextMin = minuteOfDayOf(pressed) + 1;
    const from = Math.max(draftStart, nextMin);
    const built = endMin > from ? buildSchedule({ tasks: planTasks, startMin: from, endMin, breaks }) : null;
    if (built === null || built.items.length === 0) {
      showConfirm(
        t('break.cannotStartTitle'),
        built === null
          ? t('break.noTimeLeft')
          : t('break.noTaskFits'),
        [{ text: t('common.ok') }],
      );
      return;
    }
    // 오늘 계획을 바꾸는 경우: 이미 시작한 일은 성공으로, 시작을 놓친 일은 실패로 넘겨받는다.
    const carried = previous !== null && previous.dateKey === pressKey ? carryOverOf(previous, secondOfDayOf(pressed)) : [];
    // 다음에 [지난 계획 불러오기]로 쓸 수 있게 이 계획의 모양을 기억한다.
    useLastPlanStore.getState().save({
      spanMin: endMin - from,
      tasks: planTasks.map(({ title, importance, minutes }) => ({ title, importance, minutes })),
    });
    // 새 계획을 시작하면 "되살리기"용 보관은 비운다.
    usePreviousPlanStore.getState().clear();
    // 계획표 첫 화면에서 유인원이 떨어지는 효과를 한 번 보여 준다.
    useStartEffectStore.getState().arm();
    setPlan({
      dateKey: pressKey,
      items: built.items,
      excludedTitles: built.excluded.map((task) => task.title),
      completedTaskIds: [],
      ...(carried.length > 0 ? { carried } : {}),
      // 오늘 계획을 바꾼 횟수(처음 만들 때는 0). 하루 MAX_REBUILDS_PER_DAY번까지만 바꿀 수 있다.
      rebuilds: previous !== null && previous.dateKey === pressKey ? (previous.rebuilds ?? 0) + 1 : 0,
      // 나중에 계획표 맨 뒤에 할 일을 붙일 때 남은 자리를 재는 기준(1단계에서 정한 종료 시각).
      windowEndMin: endMin,
    });
    router.replace('/schedule');
    // REM-01(사용자 승인): 2단계 "시간이 모자라요"에서 이미 [진행]으로 확인한 일은 다시 묻지 않는다.
    // 3단계에서 쉬는 시간을 바꿔 새로 빠지게 된 일이 있을 때만 알린다(계획표 아래 안내 칸은 그대로 있다).
    const acknowledged = new Set(useDraftStore.getState().acknowledgedExcluded);
    const newlyExcluded = built.excluded.filter((task) => !acknowledged.has(task.title));
    if (newlyExcluded.length > 0) {
      showConfirm(
        t('break.excludedTitle', { count: newlyExcluded.length }),
        t('break.excludedBody', { titles: newlyExcluded.map((task) => task.title).join(', ') }),
        [{ text: t('common.ok') }],
      );
    }
  };

  // 오늘 계획이 이미 있으면 바꿀지 한 번 묻는다. 이미 시작한 일·놓친 일의 결과는 그대로 남는다.
  const pressNext = () => {
    if (!canStart) {
      showConfirm(t('break.cannotStartTitle'), !timeValid ? t('break.endBeforeStart') : t('break.noTaskFits'), [{ text: t('common.ok') }]);
      return;
    }
    if (!hasTodayPlan) {
      startPlan();
      return;
    }
    // 시간 안에 계획을 계속 갈아엎어 시작을 미루지 못하게 하루에 바꿀 수 있는 횟수를 제한한다.
    const pressedAt = new Date();
    const left = rebuildsLeft(currentPlan, dateKeyOf(pressedAt));
    if (left <= 0) {
      showConfirm(t('break.replaceLimitTitle'), t('break.replaceLimitBody', { max: MAX_REBUILDS_PER_DAY }), [{ text: t('common.ok') }]);
      return;
    }
    // 시작 시각이 됐는데 아직 시작하지 않은 일은 바꾸면 실패로 남는다. 미리 알린다.
    const locked = lockedByRebuild(currentPlan, dateKeyOf(pressedAt), secondOfDayOf(pressedAt));
    const body =
      locked.length > 0
        ? t('break.replaceLockedBody', { titles: locked.map((item) => item.title).join(', '), n: left - 1 })
        : t('break.replaceBody', { n: left - 1 });
    showConfirm(t('break.replaceTitle'), body, [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('break.replaceConfirm'), style: 'destructive', onPress: startPlan },
    ]);
  };


  if (!gate.ready) return <Screen>{null}</Screen>;
  if (gate.ended) return <Redirect href="/ended" />;

  // 결과는 두 줄만: 만들어질 계획표의 처음~끝 시각(누르기 전에 언제 끝나는지 보이게)과 총 쉬는 시간(사용자 요청: 단순하게).
  // 시각 표기는 1단계에서 고른 모양 그대로(오전/오후): 방금 정한 종료 시각과 바로 견줘 볼 수 있게.
  const firstItem = result.items[0];
  const lastItem = result.items[result.items.length - 1];
  const range = firstItem !== undefined && lastItem !== undefined ? `${clockLabel(firstItem.startMin)} - ${clockLabel(lastItem.endMin)}` : null;
  const summary = t('break.total', { duration: formatDuration(breakTotal) });
  // 좁은 폰(320~360pt)에서도 한 줄에 들어가도록 글자를 한 단계 줄인다.
  const narrow = width < 360;

  return (
    <Screen bottomBar={<MainTabs active="tasks" />}>
      <StepHeader step={3} title={t('break.stepTitle')} onBack={() => router.dismissTo('/tasks')} />
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* 자동을 먼저, 크게, "추천"과 함께 보여 유도한다. */}
        <View style={styles.section}>
          <SegmentedControl boxed tone="soft" options={modeOptions()} value={breakMode} onChange={(mode) => setPrefs({ ...prefs, breakMode: mode })} />
        </View>

        {breakMode === 'manual' ? (
          // 직접: 모든 사이에 같은 길이. 가운데 큰 숫자, 양옆 [−][+]
          <View style={styles.stepper}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('break.decrease')}
              disabled={manualBreakMin <= MANUAL_BREAK.min}
              onPress={() => stepBreak(-MANUAL_BREAK.step)}
              style={[styles.stepButton, { opacity: manualBreakMin <= MANUAL_BREAK.min ? 0.25 : 1 }]}
            >
              <AppText variant="display" color="textTertiary">
                −
              </AppText>
            </Pressable>
            <AppText variant="numberLarge" style={styles.stepCenter}>{t('fmt.min', { n: manualBreakMin })}</AppText>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={t('break.increase')}
              disabled={manualBreakMin >= MANUAL_BREAK.max}
              onPress={() => stepBreak(MANUAL_BREAK.step)}
              style={[styles.stepButton, { opacity: manualBreakMin >= MANUAL_BREAK.max ? 0.25 : 1 }]}
            >
              <AppText variant="display" color="textTertiary">
                +
              </AppText>
            </Pressable>
          </View>
        ) : (
          // 자동: 빠르게 · 보통 · 여유
          <View style={styles.styleRow}>
            <SegmentedControl boxed tone="soft" size="small" options={styleOptions()} value={style} onChange={(option) => setPrefs({ ...prefs, style: option })} />
          </View>
        )}

        {/* 자동: 고른 스타일이 무슨 뜻인지 한 줄(쉬는 시간에 "빠르게"가 무엇인지 글자만으로는 알기 어렵다). */}
        {breakMode === 'auto' ? (
          <AppText variant="subtitle" color="textTertiary" numberOfLines={2} style={styles.styleHint}>
            {STYLE_HINT[style]}
          </AppText>
        ) : null}

        {/* 만들어질 계획표 미리보기: 처음~끝 시각 + 총 쉬는 시간. 스타일·길이를 바꾸면 바로 따라 바뀐다. */}
        {timeValid && taskCount > 0 && range !== null ? (
          <View style={styles.summary} accessibilityLiveRegion="polite">
            <AppText variant="label" numberOfLines={1} style={styles.center}>
              {range}
            </AppText>
            {/* UX-10: 쉬는 시간이 0분이면(할 일 1개 등) 이 줄은 통째로 숨긴다(빈칸도 남기지 않음). */}
            {breakTotal > 0 ? (
              <AppText variant={narrow ? 'subtitle' : 'body'} color="textSecondary" numberOfLines={2} style={[styles.center, styles.summaryTotal]}>
                {summary}
              </AppText>
            ) : null}
          </View>
        ) : null}
      </ScrollView>

      {/* 마지막 버튼은 [다음]이 아니라 하는 일 그대로: 누르면 바로 계획표가 만들어진다(오늘 계획이 있으면 바꾼다). */}
      <StepFooter onPrev={() => router.dismissTo('/tasks')} onNext={pressNext} nextLabel={hasTodayPlan ? t('break.replace') : t('break.create')} />
    </Screen>
  );
};

const styles = StyleSheet.create({
  scroll: { flex: 1, marginHorizontal: -layout.screenMargin, marginTop: 8 },
  content: { paddingHorizontal: layout.screenMargin, paddingBottom: 16 },
  section: { marginTop: 28 },
  styleRow: { marginTop: 8 },
  stepper: { marginTop: 26, flexDirection: 'row', alignItems: 'center', gap: 12 },
  stepButton: { width: 56, height: 56, alignItems: 'center', justifyContent: 'center' },
  stepCenter: { flex: 1, textAlign: 'center' },
  styleHint: { marginTop: 12, textAlign: 'center' },
  summary: { marginTop: 40 },
  summaryTotal: { marginTop: 4 },
  center: { textAlign: 'center' },
});

export default BreakStep;
