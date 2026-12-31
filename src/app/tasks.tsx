import { Redirect, Stack, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { AppState, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { AppHeader, AppText, Button, Icon, ListRow, Screen, TextField } from '@/components/ui';
import { EventHero } from '@/features/holidays/EventHero';
import { MainTabs } from '@/features/navigation/MainTabs';
import { BreakLine } from '@/features/plan/BreakLine';
import { BreakSheet } from '@/features/plan/BreakSheet';
import { breakChoicesOf } from '@/features/plan/breakChoices';
import { useFlowGate } from '@/features/plan/useFlowGate';
import { useMakePlan } from '@/features/plan/useMakePlan';
import { usePlanDraft } from '@/features/plan/usePlanDraft';
import { breakPolicyOf, minBreakOf } from '@/features/schedule/buildSchedule';
import { planningTasksOf, runningItemOf, settledMarksOf, startAfterRunning } from '@/features/schedule/carryOver';
import { dropYesterdayDraft } from '@/features/schedule/draftStore';
import { usePlanStore } from '@/features/schedule/planStore';
import { usePrefsStore } from '@/features/schedule/prefsStore';
import { timeFitOf } from '@/features/schedule/timeFit';
import { QuickAddRow } from '@/features/tasks/components/QuickAddRow';
import { QuickOptions } from '@/features/tasks/components/QuickOptions';
import { StartedTaskRow, TaskRow } from '@/features/tasks/components/TaskRow';
import { TaskSheet } from '@/features/tasks/components/TaskSheet';
import { useTaskStore } from '@/features/tasks/taskStore';
import { IMPORTANCE_ORDER } from '@/features/tasks/types';
import { useDiscardGuard } from '@/features/tasks/useDiscardGuard';
import { useQuickAdd } from '@/features/tasks/useQuickAdd';
import { useTaskDraft } from '@/features/tasks/useTaskDraft';
import { useTaskEdit } from '@/features/tasks/useTaskEdit';
import { t, useLanguage } from '@/i18n';
import { dateKeyOf, secondOfDayOf } from '@/lib/time';
import { layout, spacing, useColors } from '@/theme';

// [전체 지우기]는 하나씩 지우기 번거로울 만큼 있을 때만 보인다(Estimate).
const CLEAR_ALL_FROM = 3;
// 화면이 다 바뀐 뒤에 키보드를 띄운다.
const FOCUS_DELAY_MS = 350;

// 2단계(마지막) — 할 일을 적고 [계획 만들기]. 글을 쓰면 입력 칸 아래에 중요도·걸리는 시간·매일 반복이 나온다(안 골라도 보통·30분).
// 버튼은 한 번에 하나: 키보드가 떠 있는 동안은 입력 칸 안의 [+](글이 있을 때만), 내려가면 아래 [계획 만들기].
// 목록의 할 일은 눌러 수정, 길게 눌러 삭제. 쉬는 시간은 [계획 만들기] 위 한 줄에서 고른다.
const TasksStep = () => {
  // 언어를 바꾸면 이 화면을 다시 그린다.
  useLanguage();
  const colors = useColors();
  const gate = useFlowGate();
  // BUG-02: 화면의 계산은 실제 저장과 같은 기준(첫 할 일은 다음 분부터)으로 한다.
  const { now, planStartMin, endMin, planTimeValid: timeValid } = usePlanDraft();

  const breakMode = usePrefsStore((state) => state.breakMode);
  const manualBreakMin = usePrefsStore((state) => state.manualBreakMin);
  const style = usePrefsStore((state) => state.style);
  const breaks = useMemo(() => breakPolicyOf({ breakMode, manualBreakMin, style }), [breakMode, manualBreakMin, style]);

  const tasks = useTaskStore((state) => state.tasks);
  // 오늘 시작했거나 시작 시각이 지난 일은 다시 짜지 않는다. 목록 아래쪽에 흐린 글자로 따로 보인다(StartedTaskRow).
  const plan = usePlanStore((state) => state.plan);
  const todayKey = dateKeyOf(now);
  const nowSec = secondOfDayOf(now);
  const hasTodayPlan = plan?.dateKey === todayKey;
  // 시작한 일이 진행 중이면 새 계획은 그 일이 끝난 뒤부터다(createPlan과 같은 기준).
  const running = runningItemOf(plan, todayKey, nowSec);
  const startMin = Math.min(startAfterRunning(planStartMin, running, minBreakOf(breaks)), Math.max(endMin, planStartMin));
  const planTasks = useMemo(() => planningTasksOf(tasks, plan, todayKey, nowSec), [tasks, plan, todayKey, nowSec]);
  const settledTasks = useMemo(() => {
    const marks = settledMarksOf(plan, todayKey, nowSec);
    return tasks.flatMap((task) => {
      const mark = marks.get(task.id);
      return mark === undefined ? [] : [{ task, mark }];
    });
  }, [tasks, plan, todayKey, nowSec]);
  // 중요도 높은 순으로 위에서 아래로(같으면 입력 순). 위에 있을수록 오늘 꼭 해야 할 일이다.
  const sortedTasks = useMemo(
    () => [...planTasks].sort((a, b) => IMPORTANCE_ORDER.indexOf(a.importance) - IMPORTANCE_ORDER.indexOf(b.importance)),
    [planTasks],
  );

  // 쉬는 시간 네 가지로 다 짜 본 결과(시트의 네 줄). [계획 만들기] 위 한 줄은 그중 지금 고른 것이다.
  const [breakSheetOpen, setBreakSheetOpen] = useState(false);
  const choices = useMemo(
    () => breakChoicesOf({ tasks: planTasks, startMin: planStartMin, endMin, manualBreakMin, running }),
    [planTasks, planStartMin, endMin, manualBreakMin, running],
  );
  const chosen = choices.find((choice) => choice.key === (breakMode === 'manual' ? 'manual' : style));
  const fitNow = useMemo(() => timeFitOf(planTasks, startMin, endMin, breaks), [planTasks, startMin, endMin, breaks]);

  // ── 할 일 입력
  const {
    text,
    textRef,
    changeText,
    hasText,
    importance,
    setImportance,
    minutes,
    setMinutes,
    repeatDaily,
    setRepeatDaily,
    inputRef,
    setFocused,
    writing,
    resetDraft,
    commitDraft,
    submitFromKeyboard,
  } = useTaskDraft();

  // 할 일이 하나도 없으면 바로 쓸 수 있게 키보드를 띄운다.
  const { ready } = gate;
  useFocusEffect(
    useCallback(() => {
      if (!ready || useTaskStore.getState().tasks.length > 0) return;
      const id = setTimeout(() => inputRef.current?.focus(), FOCUS_DELAY_MS);
      return () => clearTimeout(id);
    }, [ready, inputRef]),
  );

  // 이 화면에 둔 채 날이 바뀌면 어제 고른 시간을 버리고 오늘 기본값으로 다시 맞춘다.
  useFocusEffect(
    useCallback(() => {
      dropYesterdayDraft();
      const subscription = AppState.addEventListener('change', (state) => {
        if (state === 'active') dropYesterdayDraft();
      });
      return () => subscription.remove();
      // eslint-disable-next-line react-hooks/exhaustive-deps -- 화면을 켜 둔 채 자정이 지나도(todayKey가 바뀌면) 다시 확인한다.
    }, [todayKey]),
  );

  const { leave, askLeave } = useDiscardGuard({ hasText, resetDraft });
  const { hasQuickRow, shownQuickItems, addQuick, confirmForget } = useQuickAdd({ now, text, resetDraft });
  const { sheet, closeSheet, openEdit, saveEdit, confirmRemove, deleteEditing, confirmClearAll } = useTaskEdit();
  const { pressMain } = useMakePlan({
    todayKey,
    startMin,
    endMin,
    timeValid,
    breaks,
    commitPendingText: () => {
      if (textRef.current.trim().length > 0) commitDraft(textRef.current, false);
    },
  });

  if (!gate.ready) return <Screen>{null}</Screen>;
  if (gate.ended) return <Redirect href="/ended" />;

  return (
    // 쓰는 동안에는 하단 탭을 숨긴다. 글이 남아 있을 때도 숨겨서 탭으로 나가 글을 조용히 잃지 않게 한다.
    <Screen bottomBar={writing || hasText ? null : <MainTabs active="today" />}>
      <Stack.Screen options={{ gestureEnabled: !hasText }} />
      <AppHeader title={t('tasks.stepTitle')} onBack={hasText ? askLeave : leave} step={{ now: 2, total: 2 }} />
      <ScrollView style={styles.scroll} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <TextField
          value={text}
          onChangeText={changeText}
          placeholder={t('tasks.placeholder')}
          inputRef={inputRef}
          returnKeyType="done"
          submitBehavior="blurAndSubmit"
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          onSubmitEditing={submitFromKeyboard}
          trailing={
            hasText ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t('tasks.addA11y')}
                onPress={() => commitDraft(textRef.current, true)}
                style={({ pressed }) => [styles.add, pressed && styles.pressed]}
              >
                <View style={[styles.addCircle, { backgroundColor: colors.ink }]}>
                  <Icon name="plus" size={14} color="onInk" />
                </View>
              </Pressable>
            ) : null
          }
        />
        {hasQuickRow ? (
          <View style={styles.quickRow}>
            <QuickAddRow items={shownQuickItems} onAdd={addQuick} onForget={confirmForget} />
          </View>
        ) : null}

        {/* 글을 쓰는 동안에만: 중요도 · 걸리는 시간 · 매일 반복 */}
        {hasText ? (
          <View style={styles.options}>
            <QuickOptions importance={importance} minutes={minutes} onImportance={setImportance} onMinutes={setMinutes} />
            <ListRow
              label={t('tasks.repeatDaily')}
              value={repeatDaily ? t('common.onState') : t('common.offState')}
              checked={repeatDaily}
              onPress={() => setRepeatDaily((value) => !value)}
            />
          </View>
        ) : null}

        <View style={styles.list}>
          {sortedTasks.map((task) => (
            <TaskRow key={task.id} task={task} onPress={openEdit} onLongPress={confirmRemove} />
          ))}
          {settledTasks.map(({ task, mark }) => (
            <StartedTaskRow key={task.id} task={task} mark={mark} />
          ))}
        </View>

        {tasks.length >= CLEAR_ALL_FROM && !writing && !hasText ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('tasks.clearAllA11y')}
            onPress={confirmClearAll}
            style={({ pressed }) => [styles.clearAll, pressed && styles.pressed]}
          >
            <AppText variant="body" color="textTertiary">
              {t('tasks.clearAll')}
            </AppText>
          </Pressable>
        ) : null}
        {writing || hasText ? null : <EventHero />}
      </ScrollView>

      {writing ? null : (
        <View style={styles.bottom}>
          {timeValid && planTasks.length > 0 && chosen !== undefined ? (
            <BreakLine choice={chosen} manualBreakMin={manualBreakMin} shortMin={fitNow.needed - fitNow.available} onPress={() => setBreakSheetOpen(true)} />
          ) : null}
          {/* 목록이 비었을 때만 끈다. 모두 이미 시작했거나 시간이 지난 일이면 눌렀을 때 왜 안 되는지 알려 준다(useMakePlan). */}
          {/* 하는 일 그대로 적는다: 누르면 바로 계획표가 만들어진다(오늘 계획이 있으면 바꾼다). */}
          <Button label={hasTodayPlan ? t('break.replace') : t('break.create')} disabled={tasks.length === 0 && !hasText} onPress={pressMain} style={styles.main} />
        </View>
      )}

      <BreakSheet visible={breakSheetOpen} choices={choices} onClose={() => setBreakSheetOpen(false)} />
      <TaskSheet visible={sheet.open} initial={sheet.initial} isNew={false} onClose={closeSheet} onSave={saveEdit} onDelete={deleteEditing} note={sheet.repeats ? t('sheet.todayOnly') : undefined} />
    </Screen>
  );
};

const styles = StyleSheet.create({
  // 가로로 미는 줄과 [−][+]의 누르는 칸이 잘리지 않게 화면 끝까지 넓히고, 안쪽 여백으로 되돌린다.
  scroll: { flex: 1, marginHorizontal: -layout.screenMargin, marginTop: spacing.lg },
  content: { flexGrow: 1, paddingHorizontal: layout.screenMargin, paddingBottom: spacing.lg },
  // 누르는 칸 48×48, 보이는 동그라미 34. 칸 테두리에서 위아래와 같은 간격이 되게 오른쪽으로 당긴다.
  add: { width: layout.hitTarget, height: layout.hitTarget, marginRight: -11, alignItems: 'center', justifyContent: 'center' },
  addCircle: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  pressed: { opacity: 0.5 },
  quickRow: { marginTop: spacing.xs },
  options: { marginTop: spacing.xs },
  list: { marginTop: spacing.sm },
  clearAll: { minHeight: layout.hitTarget, alignSelf: 'flex-start', justifyContent: 'center', paddingRight: spacing.xl },
  // 스크롤되다 잘린 목록 글자가 바로 아래 "쉬는 시간" 줄에 붙어 보이지 않게 띄운다.
  bottom: { marginTop: spacing.sm },
  main: { marginTop: spacing.xs },
});

export default TasksStep;
