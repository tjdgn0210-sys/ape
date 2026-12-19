import { t, useLanguage } from '@/i18n';
import { Redirect, Stack, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BackHandler, Keyboard, Pressable, ScrollView, StyleSheet, View, type TextInputInstance } from 'react-native';

import { AppText, Chip, Icon, Screen, TextField } from '@/components/ui';
import { showConfirm, useConfirmStore } from '@/features/confirm/confirmStore';
import { suggestionsFor, type FrequentTask } from '@/features/frequent/frequent';
import { useFrequentStore } from '@/features/frequent/frequentStore';
import { MainTabs } from '@/features/navigation/MainTabs';
import { StepFooter } from '@/features/plan/StepFooter';
import { StepHeader } from '@/features/plan/StepHeader';
import { useFlowGate } from '@/features/plan/useFlowGate';
import { usePlanDraft } from '@/features/plan/usePlanDraft';
import { useRoutineStore } from '@/features/routines/routineStore';
import { ALL_DAYS } from '@/features/routines/types';
import { breakPolicyOf } from '@/features/schedule/buildSchedule';
import { useLastPlanStore } from '@/features/schedule/lastPlanStore';
import { useDraftStore } from '@/features/schedule/draftStore';
import { usePrefsStore } from '@/features/schedule/prefsStore';
import { overloadOf, timeFitOf } from '@/features/schedule/timeFit';
import { QuickOptions } from '@/features/tasks/components/QuickOptions';
import { StartedTaskRow, TaskRow } from '@/features/tasks/components/TaskRow';
import { TaskSheet } from '@/features/tasks/components/TaskSheet';
import { useTaskStore } from '@/features/tasks/taskStore';
import { DEFAULT_DRAFT, DEFAULT_FORM, IMPORTANCE_ORDER, type Importance, type Task, type TaskForm } from '@/features/tasks/types';
import { dateKeyOf, formatDuration } from '@/lib/time';
import { dueRoutineTasks } from '@/features/tasks/rollover';
import { planningTasksOf, startedTodayIds } from '@/features/schedule/carryOver';
import { usePlanStore } from '@/features/schedule/planStore';
import { layout, useColors } from '@/theme';

type SheetState = { open: boolean; editingId: string | null; initial: TaskForm };

const CLOSED: SheetState = { open: false, editingId: null, initial: DEFAULT_FORM };
const HIT_SLOP = { top: 12, bottom: 12, left: 12, right: 12 } as const;

// 2단계 — 할 일을 적는다. 칸에 글을 쓰기 시작하면 그 아래에 가장 단순한 두 줄이 나온다(사용자 요청):
//   중요도 [높음|보통|낮음], 걸리는 시간 [−] 30분 [+](5분 단위). 안 골라도 보통·30분.
// 엔터(또는 +)로 추가하고 키보드는 그대로 남아 연달아 입력할 수 있다. [취소][추가]로 끝낼 수도 있다.
// 목록의 할 일은 눌러 수정, 길게 눌러 삭제.
const TasksStep = () => {
  // 언어를 바꾸면 이 화면을 다시 그린다.
  useLanguage();
  const router = useRouter();
  const colors = useColors();
  const gate = useFlowGate();
  // BUG-02: 경고 계산은 실제 저장과 같은 기준(첫 할 일은 다음 분부터)으로 한다.
  const { now, planStartMin: startMin, endMin, planTimeValid: timeValid } = usePlanDraft();

  const breakMode = usePrefsStore((state) => state.breakMode);
  const manualBreakMin = usePrefsStore((state) => state.manualBreakMin);
  const style = usePrefsStore((state) => state.style);
  const overloadAckOn = usePrefsStore((state) => state.overloadAckOn);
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

  // 시간 계산은 3단계와 같게: 오늘 이미 제때 시작한 일은 다시 짜지 않으므로 뺀다.
  const plan = usePlanStore((state) => state.plan);
  const todayKey = dateKeyOf(now);
  const planTasksNow = useMemo(() => planningTasksOf(tasks, plan, todayKey), [tasks, plan, todayKey]);
  // 오늘 이미 제때 시작한 일: 목록 아래쪽에 초록 체크와 흐린 글자로 따로 보인다(새 계획에 다시 들어가지 않는다는 표시).
  const startedIds = useMemo(() => startedTodayIds(plan, todayKey), [plan, todayKey]);
  const fitNow = useMemo(() => timeFitOf(planTasksNow, startMin, endMin, breaks), [planTasksNow, startMin, endMin, breaks]);
  const overloadNow = useMemo(() => overloadOf(planTasksNow.length, fitNow.needed, fitNow.available), [planTasksNow.length, fitNow.needed, fitNow.available]);
  // 오늘 요일의 반복 할 일 중 아직 목록에 없는 것(다음에 이 줄들이 회색으로 나온다)
  const dueRoutines = useMemo(() => dueRoutineTasks(routines, tasks, now.getDay()), [routines, tasks, now]);
  // 중요도 높은 순으로 위에서 아래로(같으면 입력 순). 위에 있을수록 오늘 꼭 해야 할 일이다.
  const sortedTasks = useMemo(
    () => [...planTasksNow].sort((a, b) => IMPORTANCE_ORDER.indexOf(a.importance) - IMPORTANCE_ORDER.indexOf(b.importance)),
    [planTasksNow],
  );
  const startedTasks = useMemo(() => tasks.filter((task) => startedIds.has(task.id)), [tasks, startedIds]);

  // 경고는 화면에 글로 두지 않고, [다음]을 눌렀을 때 팝업으로 알린다.
  // REM-01: 여기서 [진행]으로 확인한 "빠지는 일"을 기억해 두고, 3단계에서 계획을 만들 때 같은 내용을 또 묻지 않는다.
  const goBreak = (acknowledgedExcluded: string[] = []) => {
    useDraftStore.getState().setAcknowledgedExcluded(acknowledgedExcluded);
    router.push('/break');
  };
  const pressNext = () => {
    // 쓰다 만 글이 있으면 넘어가지 않는다(글을 잃지 않게). [다음]도 이 경우 꺼져 있다.
    if (textRef.current.trim().length > 0) return;
    const list = tasks;
    const planTasks = planTasksNow;
    const fit = fitNow;
    const overload = overloadNow;
    if (!timeValid) {
      showConfirm(t('time.checkTitle'), t('time.checkBody'), [{ text: t('common.ok') }]);
      return;
    }
    if (planTasks.length === 0) {
      showConfirm(
        t('tasks.noTasksTitle'),
        list.length === 0 ? t('tasks.noTasksBody') : t('tasks.allStartedBody'),
        [{ text: t('common.ok') }],
      );
      return;
    }
    if (fit.fitCount === 0) {
      showConfirm(t('tasks.noneFitTitle'), t('tasks.noneFitBody', { available: formatDuration(fit.available) }), [{ text: t('common.ok') }]);
      return;
    }
    if (fit.needed > fit.available) {
      showConfirm(t('tasks.shortTitle'), t('tasks.shortBody', { count: fit.excludedTitles.length, titles: fit.excludedTitles.join(', ') }), [
        { text: t('common.edit'), style: 'cancel' },
        { text: t('common.proceed'), onPress: () => goBreak(fit.excludedTitles) },
      ]);
      return;
    }
    // SIM-01: 과계획 안내는 하루에 한 번만. 오늘 이미 [진행]을 눌렀으면 다시 묻지 않는다.
    if (overload !== null && overloadAckOn !== todayKey) {
      showConfirm(
        overload.kind === 'many' ? t('tasks.manyTitle', { count: overload.count }) : t('tasks.tightTitle', { percent: overload.percent }),
        overload.kind === 'many' ? t('tasks.manyBody') : t('tasks.tightBody'),
        [
          { text: t('common.edit'), style: 'cancel' },
          {
            text: t('common.proceed'),
            onPress: () => {
              usePrefsStore.getState().acknowledgeOverload(todayKey);
              goBreak();
            },
          },
        ],
      );
      return;
    }
    goBreak();
  };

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
  const inputRef = useRef<TextInputInstance>(null);
  const hasText = text.trim().length > 0;
  // 글을 쓰는 동안(칸을 눌렀거나 글이 있을 때)은 아래가 [취소][확인]으로 바뀌어 [이전][다음]을 잘못 누르지 않는다.
  const [focused, setFocused] = useState(false);
  // 키보드가 실제로 떠 있는지(안드로이드: [완료]·뒤로 가기로 키보드만 내려가면 입력 칸은 포커스가 남아서 focused만으로는 알 수 없다).
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  useEffect(() => {
    const show = Keyboard.addListener('keyboardDidShow', () => setKeyboardVisible(true));
    const hide = Keyboard.addListener('keyboardDidHide', () => {
      setKeyboardVisible(false);
      // 키보드가 내려가면 입력 칸도 포커스를 놓아, 쓰는 중 상태가 남아 하단 버튼이 바뀐 채로 굳지 않게 한다.
      inputRef.current?.blur();
      setFocused(false);
    });
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  const typing = focused || keyboardVisible || hasText;
  // UX-01A: 한 번에 검은 주 버튼은 하나. 쓰는 글이 있거나 아직 할 일이 없으면 [+ 추가]가 주 버튼,
  // 할 일이 있고 칸이 비어 있으면 [다음]이 주 버튼(그때 [+ 추가]는 테두리만). 켜짐·꺼짐 조건은 그대로다.
  const addPrimary = hasText || tasks.length === 0;
  const nextPrimary = !addPrimary;
  const showOptions = hasText;
  // 하루 반복: 누르기 전 회색, 누르면 검정. 켜 두고 추가하면 매일 반복 할 일로 저장된다.
  const [repeatDaily, setRepeatDaily] = useState(false);
  const resetDraft = useCallback(() => {
    changeText('');
    setImportance(DEFAULT_DRAFT.importance);
    setMinutes(DEFAULT_DRAFT.minutes);
    setRepeatDaily(false);
  }, [changeText, setImportance, setMinutes, setRepeatDaily]);
  // 쓰던 글이 있을 때 안드로이드 뒤로 가기를 누르면 바로 나가지 않고 한 번 묻는다(글을 조용히 잃지 않게).
  // 키보드가 떠 있으면 첫 번째 뒤로 가기는 키보드만 내리고, 두 번째부터 여기로 온다. 아이폰의 밀어서 뒤로 가기는 아래 gestureEnabled로 막는다.
  useEffect(() => {
    if (!hasText) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      // 다른 확인창이 떠 있으면 그 창이 먼저 닫히게 둔다.
      if (useConfirmStore.getState().request !== null) return false;
      showConfirm(t('tasks.discardTitle'), t('tasks.discardBody'), [
        { text: t('tasks.discardKeep'), style: 'cancel' },
        {
          text: t('tasks.discardLeave'),
          style: 'destructive',
          onPress: () => {
            Keyboard.dismiss();
            resetDraft();
            router.dismissTo('/');
          },
        },
      ]);
      return true;
    });
    return () => subscription.remove();
  }, [hasText, resetDraft, router]);
  // 입력한 글을 목록에 넣는다. [+], 키보드 [완료], 하단 [다음]이 모두 이 함수 하나를 쓴다.
  // raw = 지금 입력값(키보드가 준 값 또는 textRef). 넣었으면 true.
  const commitDraft = useCallback(
    (raw: string, keepKeyboard: boolean): boolean => {
      const title = raw.trim();
      if (title.length === 0) {
        if (!keepKeyboard) {
          Keyboard.dismiss();
          setFocused(false);
        }
        return false;
      }
      // 같은 제목이 0.35초 안에 또 오면 중복 제출로 보고 무시한다.
      const now = Date.now();
      if (title === lastCommit.current.title && now - lastCommit.current.at < 350) return false;
      lastCommit.current = { title, at: now };
      const draft = { title, importance, minutes };
      const routineId = repeatDaily ? addRoutine(draft, [...ALL_DAYS]) : undefined;
      addTask(draft, routineId);
      recordFrequent(draft);
      resetDraft();
      if (keepKeyboard) {
        // 엔터를 누르면 웹 등에서 입력창이 포커스를 잃을 수 있어서 다음 틱에 다시 준다(키보드가 안 내려가게).
        setTimeout(() => inputRef.current?.focus(), 0);
      } else {
        Keyboard.dismiss();
        inputRef.current?.blur();
        setFocused(false);
      }
      return true;
    },
    [importance, minutes, repeatDaily, addTask, addRoutine, recordFrequent, resetDraft, setFocused],
  );
  // [+]: 넣고 키보드는 남겨 연달아 쓸 수 있다.
  // 칸이 비어 있으면 아무것도 넣지 않고 입력 칸에 포커스만 준다(바로 다음 할 일을 쓰게).
  const pressAdd = useCallback(() => {
    if (!commitDraft(textRef.current, true) && textRef.current.trim().length === 0) inputRef.current?.focus();
  }, [commitDraft]);
  // 키보드 [완료]: 키보드가 준 최신 글(한글 조합 중인 마지막 글자 포함)을 넣고 키보드를 내린다.
  const submitFromKeyboard = useCallback(
    (event: { nativeEvent: { text?: string } }) => {
      const typed = event.nativeEvent.text;
      commitDraft(typeof typed === 'string' ? typed : textRef.current, false);
    },
    [commitDraft],
  );
  const cancelTyping = useCallback(() => {
    resetDraft();
    Keyboard.dismiss();
    setFocused(false);
  }, [resetDraft, setFocused]);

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
      // 반복 할 일도 똑같이 [취소][확인]만 묻는다. 지우는 건 오늘 목록의 이 할 일뿐이고, 반복 자체는 설정에서 지운다.
      showConfirm(t('tasks.deleteTitle'), task.title, [
        { text: t('common.cancel'), style: 'cancel' },
        { text: t('common.ok'), style: 'destructive', onPress: () => removeTask(task.id) },
      ]);
    },
    [removeTask],
  );

  // 전체 지우기: 한 번 더 확인하고 목록을 비운다(반복 할 일은 회색으로 남는다).
  const confirmClearAll = useCallback(() => {
    showConfirm(t('tasks.clearAllTitle'), t('tasks.clearAllBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('common.ok'), style: 'destructive', onPress: () => useTaskStore.getState().replaceAll([]) },
    ]);
  }, []);

  // 시트의 빨간 [삭제]: 시트를 닫고(닫히는 효과가 끝난 뒤) 길게 눌렀을 때와 같은 확인창을 띄운다.
  const deleteEditing = useCallback(() => {
    const task = tasks.find((item) => item.id === sheet.editingId);
    closeSheet();
    if (task !== undefined) setTimeout(() => confirmRemove(task), 260);
  }, [tasks, sheet.editingId, closeSheet, confirmRemove]);

  // 지난 계획의 할 일 불러오기(같은 제목이 이미 있으면 건너뜀). 시간은 1단계에서 정한 그대로 둔다.
  const loadLastPlan = useCallback(() => {
    if (lastPlan === null) return;
    const titles = new Set(useTaskStore.getState().tasks.map((task) => task.title));
    addMany(lastPlan.tasks.filter((task) => !titles.has(task.title)));
  }, [lastPlan, addMany]);

  const suggestions = useMemo(() => suggestionsFor(frequent, tasks.map((task) => task.title)).slice(0, 5), [frequent, tasks]);
  const addFrequent = useCallback(
    ({ title, importance: level, minutes: length }: FrequentTask) => {
      addTask({ title, importance: level, minutes: length });
      recordFrequent({ title, importance: level, minutes: length });
    },
    [addTask, recordFrequent],
  );
  const confirmForget = useCallback(
    (item: FrequentTask) => {
      showConfirm(t('tasks.forgetTitle'), item.title, [
        { text: t('common.cancel'), style: 'cancel' },
        { text: t('tasks.forgetConfirm'), style: 'destructive', onPress: () => forgetFrequent(item.title) },
      ]);
    },
    [forgetFrequent],
  );

  if (!gate.ready) return <Screen>{null}</Screen>;
  if (gate.ended) return <Redirect href="/ended" />;

  return (
    // 쓰다 만 글이 있으면 뒤로 가기·하단 탭으로 나가지 못한다(글을 조용히 잃지 않게).
    <Screen bottomBar={hasText ? null : <MainTabs active="tasks" />}>
      <Stack.Screen options={{ gestureEnabled: !hasText }} />
      <StepHeader step={2} title={t('tasks.stepTitle')} onBack={hasText ? undefined : () => router.dismissTo('/')} />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* 입력 칸 바로 옆에 검은 [+ 추가]: 이 화면의 주 행동. [다음]은 약한 테두리 버튼이다. */}
        <View style={styles.inputRow}>
          <View style={styles.inputBox}>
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
            />
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('tasks.addA11y')}
            onPress={pressAdd}
            style={({ pressed }) => [
              styles.addButton,
              addPrimary ? { backgroundColor: colors.ink } : [styles.addOutline, { borderColor: colors.lineStrong }],
              pressed && styles.addPressed,
            ]}
          >
            <Icon name="plus" size={14} color={addPrimary ? 'onInk' : 'textSecondary'} />
            <AppText variant="button" color={addPrimary ? 'onInk' : 'textSecondary'} numberOfLines={1}>
              {t('tasks.add')}
            </AppText>
          </Pressable>
        </View>

        {/* 쓰는 동안에만: 중요도·걸리는 시간 */}
        {showOptions ? (
          <View style={styles.quick}>
            <QuickOptions importance={importance} minutes={minutes} onImportance={setImportance} onMinutes={setMinutes} />
          </View>
        ) : null}
        {showOptions ? (
          <Pressable
            accessibilityRole="switch"
            accessibilityLabel={t('tasks.repeatDaily')}
            accessibilityState={{ checked: repeatDaily }}
            onPress={() => setRepeatDaily((value) => !value)}
            style={[styles.repeat, { backgroundColor: repeatDaily ? colors.ink : colors.surface }]}
          >
            <Icon name="repeat" size={18} color={repeatDaily ? 'onInk' : 'textTertiary'} />
            <AppText variant="body" color={repeatDaily ? 'onInk' : 'textTertiary'}>
              {t('tasks.repeatDaily')}
            </AppText>
          </Pressable>
        ) : null}

        {/* 쓰지 않을 때만: 지난 계획 / 자주 한 일 바로가기 */}
        {!typing && lastPlan !== null && tasks.length === 0 ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('tasks.loadLastA11y', { count: lastPlan.tasks.length })}
            onPress={loadLastPlan}
            style={styles.loadRow}
          >
            <Icon name="repeat" size={20} color="textTertiary" />
            <AppText variant="body" color="textSecondary">{t('tasks.loadLast', { count: lastPlan.tasks.length })}</AppText>
          </Pressable>
        ) : null}

        {!typing && suggestions.length > 0 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            style={styles.suggestions}
            contentContainerStyle={styles.chipRow}
          >
            {suggestions.map((item) => (
              <Chip
                key={item.title}
                compact
                label={t('tasks.chip', { title: item.title, duration: t('fmt.min', { n: item.minutes }) })}
                onPress={() => addFrequent(item)}
                onLongPress={() => confirmForget(item)}
              />
            ))}
          </ScrollView>
        ) : null}

        <View style={styles.list}>
          {sortedTasks.map((task) => (
            <TaskRow key={task.id} task={task} onPress={openEdit} onLongPress={confirmRemove} />
          ))}
          {startedTasks.map((task) => (
            <StartedTaskRow key={task.id} task={task} />
          ))}
        </View>

        {/* 오늘 요일의 반복 할 일: 목록 맨 아래에 회색으로 보이고, + 를 누르면 목록에 들어가 중요도 순으로 자리를 잡는다. */}
        {dueRoutines.length > 0 && !typing ? (
          <View style={styles.dueList}>
            {dueRoutines.map((item) => (
              <View key={item.routineId} style={styles.dueRow}>
                <Icon name="repeat" size={15} color="textMuted" />
                <AppText variant="title" color="textMuted" numberOfLines={1} style={styles.dueTitle}>
                  {item.title}
                </AppText>
                <AppText variant="body" color="textMuted">
                  {formatDuration(item.minutes)}
                </AppText>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('tasks.addDueA11y', { title: item.title })}
                  hitSlop={HIT_SLOP}
                  onPress={() => addMany([item])}
                  style={[styles.dueAdd, { borderColor: colors.textMuted }]}
                >
                  <Icon name="plus" size={12} color="textTertiary" />
                </Pressable>
              </View>
            ))}
          </View>
        ) : null}

        {/* 목록 맨 아래: 이전 기록까지 한꺼번에 지운다. 실수로 누르지 않게 한 번 더 묻는다. 반복 할 일은 지워도 위쪽 회색 줄로 다시 나온다. */}
        {tasks.length > 0 && !typing ? (
          <Pressable accessibilityRole="button" accessibilityLabel={t('tasks.clearAllA11y')} onPress={confirmClearAll} style={styles.clearAll}>
            <Icon name="trash" size={17} color="textTertiary" />
            <AppText variant="subtitle" color="textTertiary">
              {t('tasks.clearAll')}
            </AppText>
          </Pressable>
        ) : null}
      </ScrollView>

      {/* 할 일 합계 한 줄: [다음] 바로 위에 늘 보인다(목록을 내려도 그대로). 할 일 + 사이 최소 쉬는 시간이 쓸 수 있는 시간을
          넘으면 빨강(일부가 빠진다는 뜻). 자세한 안내는 지금처럼 [다음]을 눌렀을 때 팝업으로 한다. 쓰는 동안에는 숨긴다. */}
      {!typing && timeValid && planTasksNow.length > 0 ? (
        <AppText variant="subtitle" color={fitNow.needed > fitNow.available ? 'danger' : 'textSecondary'} numberOfLines={2} style={styles.total}>
          {t('fit.needAvail', { needed: formatDuration(fitNow.needed), available: formatDuration(fitNow.available) })}
        </AppText>
      ) : null}

      {/* 하단 버튼은 키보드가 떠 있어도 항상 [다음]이 보인다(Screen이 키보드 위로 올림). 쓰는 글이 있으면 왼쪽이 [취소]. */}
      <StepFooter
        onPrev={hasText ? cancelTyping : () => router.dismissTo('/')}
        prevLabel={hasText ? t('common.cancel') : undefined}
        onNext={pressNext}
        nextVariant={nextPrimary ? 'primary' : 'outline'}
        nextDisabled={tasks.length === 0 || hasText}
      />

      <TaskSheet
        visible={sheet.open}
        initial={sheet.initial}
        isNew={false}
        onClose={closeSheet}
        onSave={saveEdit}
        onDelete={sheet.editingId === null ? undefined : deleteEditing}
      />
    </Screen>
  );
};

const styles = StyleSheet.create({
  scroll: { flex: 1, marginHorizontal: -layout.screenMargin, marginTop: 22 },
  content: { paddingHorizontal: layout.screenMargin, paddingBottom: 16 },
  inputRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  inputBox: { flex: 1, minWidth: 0 },
  // 컴팩트하지만 누르기 쉽게(높이 48 ≥ 44).
  addButton: { height: 48, paddingHorizontal: 14, borderRadius: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  addPressed: { transform: [{ scale: 0.97 }] },
  // 할 일이 있고 칸이 비었을 때: [다음]이 주 버튼이라 [+ 추가]는 테두리만(크기는 그대로라 화면이 흔들리지 않는다).
  addOutline: { backgroundColor: 'transparent', borderWidth: 1.5 },
  quick: { marginTop: 10 },
  dueList: { marginTop: 8 },
  clearAll: { marginTop: 24, height: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  dueRow: { height: 64, flexDirection: 'row', alignItems: 'center', gap: 10 },
  dueTitle: { flex: 1 },
  dueAdd: { width: 30, height: 30, borderRadius: 15, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  repeat: { marginTop: 12, height: 44, borderRadius: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  loadRow: { marginTop: 16, height: 44, flexDirection: 'row', alignItems: 'center', gap: 10 },
  suggestions: { marginTop: 14, flexGrow: 0 },
  chipRow: { gap: 8 },
  list: { marginTop: 20 },
  total: { paddingTop: 10, textAlign: 'center' },
});

export default TasksStep;
