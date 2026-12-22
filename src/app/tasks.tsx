import { Redirect, Stack, useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AppState, BackHandler, Keyboard, Pressable, ScrollView, StyleSheet, View, type TextInputInstance } from 'react-native';

import { AppHeader, AppText, Button, Icon, ListRow, Screen, TextField } from '@/components/ui';
import { showConfirm, useConfirmStore } from '@/features/confirm/confirmStore';
import { useFrequentStore } from '@/features/frequent/frequentStore';
import { EventHero } from '@/features/holidays/EventHero';
import { isRestDay } from '@/features/holidays/holidays';
import { MainTabs } from '@/features/navigation/MainTabs';
import { resetTo } from '@/features/navigation/resetTo';
import { BreakLine } from '@/features/plan/BreakLine';
import { BreakSheet } from '@/features/plan/BreakSheet';
import { breakChoicesOf } from '@/features/plan/breakChoices';
import { createPlan } from '@/features/plan/createPlan';
import { useFlowGate } from '@/features/plan/useFlowGate';
import { usePlanDraft } from '@/features/plan/usePlanDraft';
import { useRoutineStore } from '@/features/routines/routineStore';
import { ALL_DAYS } from '@/features/routines/types';
import { breakPolicyOf } from '@/features/schedule/buildSchedule';
import { lockedByRebuild, planningTasksOf, rebuildsLeft, startedTodayIds } from '@/features/schedule/carryOver';
import { dropYesterdayDraft, useDraftStore } from '@/features/schedule/draftStore';
import { useLastPlanStore } from '@/features/schedule/lastPlanStore';
import { usePlanStore } from '@/features/schedule/planStore';
import { usePrefsStore } from '@/features/schedule/prefsStore';
import { overloadOf, timeFitOf } from '@/features/schedule/timeFit';
import { MAX_REBUILDS_PER_DAY } from '@/features/schedule/types';
import { afterSheetClosed } from '@/features/settings/afterSheetClosed';
import { QuickAddRow } from '@/features/tasks/components/QuickAddRow';
import { QuickOptions } from '@/features/tasks/components/QuickOptions';
import { StartedTaskRow, TaskRow } from '@/features/tasks/components/TaskRow';
import { TaskSheet } from '@/features/tasks/components/TaskSheet';
import { quickAddItems, type QuickAddItem } from '@/features/tasks/quickAdd';
import { dueRoutineTasks } from '@/features/tasks/rollover';
import { useTaskStore } from '@/features/tasks/taskStore';
import { DEFAULT_DRAFT, DEFAULT_FORM, IMPORTANCE_ORDER, type Importance, type Task, type TaskForm } from '@/features/tasks/types';
import { useKeyboardHeight } from '@/features/tasks/useKeyboardHeight';
import { t, useLanguage } from '@/i18n';
import { dateKeyOf, formatDuration, secondOfDayOf } from '@/lib/time';
import { layout, spacing, useColors } from '@/theme';

type SheetState = { open: boolean; editingId: string | null; initial: TaskForm };

const CLOSED: SheetState = { open: false, editingId: null, initial: DEFAULT_FORM };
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
  const router = useRouter();
  const colors = useColors();
  const gate = useFlowGate();
  // BUG-02: 화면의 계산은 실제 저장과 같은 기준(첫 할 일은 다음 분부터)으로 한다.
  const { now, planStartMin: startMin, endMin, planTimeValid: timeValid } = usePlanDraft();

  const breakMode = usePrefsStore((state) => state.breakMode);
  const manualBreakMin = usePrefsStore((state) => state.manualBreakMin);
  const style = usePrefsStore((state) => state.style);
  const breaks = useMemo(() => breakPolicyOf({ breakMode, manualBreakMin, style }), [breakMode, manualBreakMin, style]);

  const tasks = useTaskStore((state) => state.tasks);
  const addTask = useTaskStore((state) => state.addTask);
  const updateTask = useTaskStore((state) => state.updateTask);
  const removeTask = useTaskStore((state) => state.removeTask);
  const addMany = useTaskStore((state) => state.addMany);
  const routines = useRoutineStore((state) => state.routines);
  const addRoutine = useRoutineStore((state) => state.addRoutine);
  const updateRoutine = useRoutineStore((state) => state.updateRoutine);
  const removeRoutine = useRoutineStore((state) => state.removeRoutine);
  const frequent = useFrequentStore((state) => state.items);
  const recordFrequent = useFrequentStore((state) => state.record);
  const forgetFrequent = useFrequentStore((state) => state.forget);
  const lastPlan = useLastPlanStore((state) => state.lastPlan);

  // 오늘 이미 제때 시작한 일은 다시 짜지 않는다. 목록 아래쪽에 초록 체크와 흐린 글자로 따로 보인다.
  const plan = usePlanStore((state) => state.plan);
  const todayKey = dateKeyOf(now);
  const hasTodayPlan = plan?.dateKey === todayKey;
  const planTasks = useMemo(() => planningTasksOf(tasks, plan, todayKey), [tasks, plan, todayKey]);
  const startedIds = useMemo(() => startedTodayIds(plan, todayKey), [plan, todayKey]);
  const startedTasks = useMemo(() => tasks.filter((task) => startedIds.has(task.id)), [tasks, startedIds]);
  // 중요도 높은 순으로 위에서 아래로(같으면 입력 순). 위에 있을수록 오늘 꼭 해야 할 일이다.
  const sortedTasks = useMemo(
    () => [...planTasks].sort((a, b) => IMPORTANCE_ORDER.indexOf(a.importance) - IMPORTANCE_ORDER.indexOf(b.importance)),
    [planTasks],
  );

  // 쉬는 시간 네 가지로 다 짜 본 결과(시트의 네 줄). [계획 만들기] 위 한 줄은 그중 지금 고른 것이다.
  const [breakSheetOpen, setBreakSheetOpen] = useState(false);
  const choices = useMemo(() => breakChoicesOf({ tasks: planTasks, startMin, endMin, manualBreakMin }), [planTasks, startMin, endMin, manualBreakMin]);
  const chosen = choices.find((choice) => choice.key === (breakMode === 'manual' ? 'manual' : style));
  const fitNow = useMemo(() => timeFitOf(planTasks, startMin, endMin, breaks), [planTasks, startMin, endMin, breaks]);

  // ── 할 일 입력
  const [text, setText] = useState('');
  // 가장 최근 입력값. state는 다음 그리기 전까지 낡을 수 있어서(특히 한글 조합 중 [완료]) 제출할 때는 이 값과 키보드가 준 값을 쓴다.
  const textRef = useRef('');
  const changeText = useCallback((value: string) => {
    textRef.current = value;
    setText(value);
  }, []);
  // 방금 넣은 제목·시각: 같은 제출 이벤트가 연달아 두 번 와도 한 번만 넣는다.
  const lastCommit = useRef({ title: '', at: 0 });
  const [importance, setImportance] = useState<Importance>(DEFAULT_DRAFT.importance);
  const [minutes, setMinutes] = useState(DEFAULT_DRAFT.minutes);
  // 켜 두고 추가하면 매일 반복 할 일로 저장된다.
  const [repeatDaily, setRepeatDaily] = useState(false);
  const inputRef = useRef<TextInputInstance>(null);
  const hasText = text.trim().length > 0;

  // 이 화면의 입력 칸 때문에 키보드가 떠 있는지. 그동안은 쉬는 시간 줄·큰 버튼·하단 탭을 숨겨 자리를 준다.
  // (포커스만 보면 안드로이드에서 [완료]·뒤로 가기로 키보드만 내렸을 때 굳고, 키보드만 보면 고치기 시트의 키보드에도 반응한다.)
  const [focused, setFocused] = useState(false);
  const keyboardUp = useKeyboardHeight() > 0;
  const writing = focused && keyboardUp;
  useEffect(() => {
    // 키보드가 내려가면 입력 칸도 포커스를 놓는다.
    const hide = Keyboard.addListener('keyboardDidHide', () => inputRef.current?.blur());
    return () => hide.remove();
  }, []);

  const resetDraft = useCallback(() => {
    changeText('');
    setImportance(DEFAULT_DRAFT.importance);
    setMinutes(DEFAULT_DRAFT.minutes);
    setRepeatDaily(false);
  }, [changeText]);
  // 입력한 글을 목록에 넣는다. [+], 키보드 [완료], [계획 만들기]가 모두 이 함수 하나를 쓴다.
  // raw = 지금 입력값(키보드가 준 값 또는 textRef).
  const commitDraft = useCallback(
    (raw: string, keepKeyboard: boolean) => {
      const title = raw.trim();
      const pressedAt = Date.now();
      // 같은 제목이 0.35초 안에 또 오면 중복 제출로 보고 무시한다.
      const repeated = title === lastCommit.current.title && pressedAt - lastCommit.current.at < 350;
      if (title.length > 0 && !repeated) {
        lastCommit.current = { title, at: pressedAt };
        const draft = { title, importance, minutes };
        addTask(draft, repeatDaily ? addRoutine(draft, [...ALL_DAYS]) : undefined);
        recordFrequent(draft);
        resetDraft();
      }
      // 엔터를 누르면 웹 등에서 입력창이 포커스를 잃을 수 있어서 다음 틱에 다시 준다(키보드가 안 내려가게).
      if (keepKeyboard) setTimeout(() => inputRef.current?.focus(), 0);
      else {
        Keyboard.dismiss();
        inputRef.current?.blur();
      }
    },
    [importance, minutes, repeatDaily, addTask, addRoutine, recordFrequent, resetDraft],
  );
  // 키보드 [완료]: 키보드가 준 최신 글(한글 조합 중인 마지막 글자 포함)을 넣고 키보드를 내린다.
  const submitFromKeyboard = useCallback(
    (event: { nativeEvent: { text?: string } }) => {
      const typed = event.nativeEvent.text;
      commitDraft(typeof typed === 'string' ? typed : textRef.current, false);
    },
    [commitDraft],
  );

  // 할 일이 하나도 없으면 바로 쓸 수 있게 키보드를 띄운다.
  const { ready } = gate;
  useFocusEffect(
    useCallback(() => {
      if (!ready || useTaskStore.getState().tasks.length > 0) return;
      const id = setTimeout(() => inputRef.current?.focus(), FOCUS_DELAY_MS);
      return () => clearTimeout(id);
    }, [ready]),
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

  // ── 뒤로 가기: 1단계로. 쓰던 글이 있으면 한 번 묻는다(글을 조용히 잃지 않게).
  const leave = useCallback(() => {
    if (router.canGoBack()) router.back();
    else router.replace('/');
  }, [router]);
  const askLeave = useCallback(() => {
    showConfirm(t('tasks.discardTitle'), t('tasks.discardBody'), [
      { text: t('tasks.discardKeep'), style: 'cancel' },
      {
        text: t('tasks.discardLeave'),
        style: 'destructive',
        onPress: () => {
          Keyboard.dismiss();
          resetDraft();
          leave();
        },
      },
    ]);
  }, [resetDraft, leave]);
  // 안드로이드 뒤로 가기도 같다. 키보드가 떠 있으면 첫 번째는 키보드만 내리고, 두 번째부터 여기로 온다.
  // 아이폰의 밀어서 뒤로 가기는 아래 gestureEnabled로 막는다.
  useEffect(() => {
    if (!hasText) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      // 다른 확인창이 떠 있으면 그 창이 먼저 닫히게 둔다.
      if (useConfirmStore.getState().request !== null) return false;
      askLeave();
      return true;
    });
    return () => subscription.remove();
  }, [hasText, askLeave]);

  // ── 빠른 추가 한 줄: 오늘 반복 할 일 · 지난 계획 · 자주 한 일
  const quickItems = useCallback(
    (query: string) =>
      quickAddItems({
        due: dueRoutineTasks(routines, tasks, now.getDay()),
        lastPlan: lastPlan?.tasks ?? [],
        frequent,
        listedTitles: tasks.map((task) => task.title),
        query,
      }),
    [routines, tasks, now, lastPlan, frequent],
  );
  // 글과 맞는 것이 없어도 줄 자리는 남겨 둔다(쓰는 동안 아래 내용이 오르내리지 않게).
  const hasQuickRow = useMemo(() => quickItems('').length > 0, [quickItems]);
  const shownQuickItems = useMemo(() => quickItems(text), [quickItems, text]);
  const addQuick = useCallback(
    (item: QuickAddItem) => {
      if (item.kind === 'last') addMany(item.tasks);
      else if (item.kind === 'routine') addMany([item.task]);
      else {
        const { title, importance: level, minutes: length } = item.task;
        addTask({ title, importance: level, minutes: length });
        recordFrequent({ title, importance: level, minutes: length });
      }
      // 쓰던 글은 이걸 찾으려던 것이므로 비운다.
      resetDraft();
    },
    [addMany, addTask, recordFrequent, resetDraft],
  );
  const confirmForget = useCallback(
    (title: string) => {
      showConfirm(t('tasks.forgetTitle'), title, [
        { text: t('common.cancel'), style: 'cancel' },
        { text: t('tasks.forgetConfirm'), style: 'destructive', onPress: () => forgetFrequent(title) },
      ]);
    },
    [forgetFrequent],
  );

  // ── 할 일 고치기(시트)
  const [sheet, setSheet] = useState<SheetState>(CLOSED);
  const closeSheet = useCallback(() => setSheet((prev) => ({ ...prev, open: false })), []);
  const openEdit = useCallback(
    (task: Task) => {
      const days = routines.find((routine) => routine.id === task.routineId)?.days ?? [];
      setSheet({ open: true, editingId: task.id, initial: { title: task.title, importance: task.importance, minutes: task.minutes, days } });
    },
    [routines],
  );
  const saveEdit = useCallback(
    ({ days, ...draft }: TaskForm) => {
      if (sheet.editingId === null) return;
      const current = tasks.find((task) => task.id === sheet.editingId)?.routineId;
      if (days.length === 0) {
        if (current !== undefined) removeRoutine(current);
        updateTask(sheet.editingId, draft, null);
      } else if (current !== undefined) {
        updateRoutine(current, draft, days);
        updateTask(sheet.editingId, draft);
      } else {
        updateTask(sheet.editingId, draft, addRoutine(draft, days));
      }
      closeSheet();
    },
    [sheet.editingId, tasks, updateTask, addRoutine, updateRoutine, removeRoutine, closeSheet],
  );
  const confirmRemove = useCallback(
    (task: Task) => {
      // 지우는 건 오늘 목록의 이 할 일뿐이고, 반복 자체는 설정에서 지운다.
      showConfirm(t('tasks.deleteTitle'), task.title, [
        { text: t('common.cancel'), style: 'cancel' },
        { text: t('common.delete'), style: 'destructive', onPress: () => removeTask(task.id) },
      ]);
    },
    [removeTask],
  );
  // 시트의 빨간 [삭제]: 시트가 다 닫힌 뒤 길게 눌렀을 때와 같은 확인창을 띄운다.
  const deleteEditing = useCallback(() => {
    const task = tasks.find((item) => item.id === sheet.editingId);
    closeSheet();
    if (task !== undefined) afterSheetClosed(() => confirmRemove(task));
  }, [tasks, sheet.editingId, closeSheet, confirmRemove]);
  // 전체 지우기: 한 번 더 확인하고 목록을 비운다(반복 할 일은 빠른 추가 줄에 남는다).
  const confirmClearAll = useCallback(() => {
    showConfirm(t('tasks.clearAllTitle'), t('tasks.clearAllBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('tasks.clearAll'), style: 'destructive', onPress: () => useTaskStore.getState().replaceAll([]) },
    ]);
  }, []);

  // ── 계획 만들기 / 바꾸기
  // 누르는 순간의 시각으로 시간표를 만들어 저장하고, 쌓인 화면을 비우고 계획표로 간다.
  const made = useRef(false);
  const makePlan = () => {
    const result = createPlan(new Date());
    if (!result.ok) {
      if (result.reason === 'ended') {
        resetTo(router, '/ended');
        return;
      }
      showConfirm(t('break.cannotStartTitle'), t(result.reason === 'noTimeLeft' ? 'break.noTimeLeft' : 'break.noTaskFits'), [{ text: t('common.ok') }]);
      return;
    }
    made.current = true;
    resetTo(router, '/schedule');
    if (result.newlyExcluded.length > 0) {
      showConfirm(
        t('break.excludedTitle', { count: result.newlyExcluded.length }),
        t('break.excludedBody', { titles: result.newlyExcluded.join(', ') }),
        [{ text: t('common.ok') }],
      );
    }
  };
  // 오늘 계획이 이미 있으면 바꿀지 한 번 묻는다. 이미 시작한 일·놓친 일의 결과는 그대로 남는다.
  const confirmPlan = () => {
    const pressed = new Date();
    const pressKey = dateKeyOf(pressed);
    const current = usePlanStore.getState().plan;
    if (current?.dateKey !== pressKey) {
      makePlan();
      return;
    }
    // 시간 안에 계획을 계속 갈아엎어 시작을 미루지 못하게 하루에 바꿀 수 있는 횟수를 제한한다(1단계에서도 먼저 알린다).
    const left = rebuildsLeft(current, pressKey);
    if (left <= 0) {
      showConfirm(t('break.replaceLimitTitle'), t('break.replaceLimitBody', { max: MAX_REBUILDS_PER_DAY }), [{ text: t('common.ok') }]);
      return;
    }
    // 시작 시각이 됐는데 아직 시작하지 않은 일은 바꾸면 실패로 남는다. 미리 알린다. 쉬는 날에는 놓쳐도 실패가 아니라서 그 말을 하지 않는다.
    const locked = lockedByRebuild(current, pressKey, secondOfDayOf(pressed));
    const body = isRestDay(pressKey)
      ? t('break.replaceRestBody', { n: left - 1 })
      : locked.length > 0
        ? t('break.replaceLockedBody', { titles: locked.map((item) => item.title).join(', '), n: left - 1 })
        : t('break.replaceBody', { n: left - 1 });
    showConfirm(t('break.replaceTitle'), body, [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('break.replaceConfirm'), style: 'destructive', onPress: makePlan },
    ]);
  };
  // REM-01: 여기서 [진행]으로 확인한 "빠지는 일"을 기억해 두고, 계획을 만들 때 같은 내용을 또 묻지 않는다.
  const proceed = (acknowledgedExcluded: string[] = []) => {
    useDraftStore.getState().setAcknowledgedExcluded(acknowledgedExcluded);
    confirmPlan();
  };
  const pressMain = () => {
    // 이미 만들어 화면이 넘어가는 중이면 또 눌러도 무시한다("계획을 바꿀까요?"가 뜨지 않게).
    if (made.current) return;
    // 쓰다 만 글이 남아 있으면 먼저 목록에 넣는다(글을 잃지 않게).
    if (textRef.current.trim().length > 0) commitDraft(textRef.current, false);
    const list = useTaskStore.getState().tasks;
    const target = planningTasksOf(list, plan, todayKey);
    if (!timeValid) {
      showConfirm(t('time.checkTitle'), t('time.checkBody'), [{ text: t('common.ok') }]);
      return;
    }
    if (target.length === 0) {
      showConfirm(t('tasks.noTasksTitle'), list.length === 0 ? t('tasks.noTasksBody') : t('tasks.allStartedBody'), [{ text: t('common.ok') }]);
      return;
    }
    const fit = timeFitOf(target, startMin, endMin, breaks);
    if (fit.fitCount === 0) {
      showConfirm(t('tasks.noneFitTitle'), t('tasks.noneFitBody', { available: formatDuration(fit.available) }), [{ text: t('common.ok') }]);
      return;
    }
    if (fit.needed > fit.available) {
      showConfirm(t('tasks.shortTitle'), t('tasks.shortBody', { count: fit.excludedTitles.length, titles: fit.excludedTitles.join(', ') }), [
        { text: t('common.edit'), style: 'cancel' },
        { text: t('common.proceed'), onPress: () => proceed(fit.excludedTitles) },
      ]);
      return;
    }
    // SIM-01: 과계획 안내는 하루에 한 번만. 오늘 이미 [진행]을 눌렀으면 다시 묻지 않는다.
    const overload = overloadOf(target.length, fit.needed, fit.available);
    if (overload !== null && usePrefsStore.getState().overloadAckOn !== todayKey) {
      showConfirm(
        overload.kind === 'many' ? t('tasks.manyTitle', { count: overload.count }) : t('tasks.tightTitle', { percent: overload.percent }),
        overload.kind === 'many' ? t('tasks.manyBody') : t('tasks.tightBody'),
        [
          { text: t('common.edit'), style: 'cancel' },
          {
            text: t('common.proceed'),
            onPress: () => {
              usePrefsStore.getState().acknowledgeOverload(todayKey);
              proceed();
            },
          },
        ],
      );
      return;
    }
    proceed();
  };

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
          {startedTasks.map((task) => (
            <StartedTaskRow key={task.id} task={task} />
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
        <View>
          {timeValid && planTasks.length > 0 && chosen !== undefined ? (
            <BreakLine choice={chosen} manualBreakMin={manualBreakMin} shortMin={fitNow.needed - fitNow.available} onPress={() => setBreakSheetOpen(true)} />
          ) : null}
          {/* 하는 일 그대로 적는다: 누르면 바로 계획표가 만들어진다(오늘 계획이 있으면 바꾼다). */}
          <Button label={hasTodayPlan ? t('break.replace') : t('break.create')} disabled={planTasks.length === 0 && !hasText} onPress={pressMain} style={styles.main} />
        </View>
      )}

      <BreakSheet visible={breakSheetOpen} choices={choices} onClose={() => setBreakSheetOpen(false)} />
      <TaskSheet visible={sheet.open} initial={sheet.initial} isNew={false} onClose={closeSheet} onSave={saveEdit} onDelete={deleteEditing} />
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
  main: { marginTop: spacing.xs },
});

export default TasksStep;
