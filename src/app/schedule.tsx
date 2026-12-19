import { t, useLanguage } from '@/i18n';
import { useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { AppHeader, AppText, Button, Screen } from '@/components/ui';
import { showConfirm } from '@/features/confirm/confirmStore';
import { useFrequentStore } from '@/features/frequent/frequentStore';
import { failuresIn, monthKeyOf } from '@/features/history/evolution';
import { useHistoryStore } from '@/features/history/historyStore';
import { recoveryLeftOf, streakLabelOf, streakOf, todayStateOf } from '@/features/history/streak';
import { settleStalePlan } from '@/features/history/useSettlement';
import { PermissionNotice } from '@/features/reminders/PermissionNotice';
import { MainTabs } from '@/features/navigation/MainTabs';
import { APPEND_MIN_MINUTES, appendSlotOf, appendTask, canAppend } from '@/features/schedule/appendTask';
import { AUTO_MIN_BREAK } from '@/features/schedule/buildSchedule';
import { AddTaskRow } from '@/features/schedule/components/AddTaskRow';
import { CompletedRow } from '@/features/schedule/components/CompletedRow';
import { CurrentCard } from '@/features/schedule/components/CurrentCard';
import { ExcludedNotice } from '@/features/schedule/components/ExcludedNotice';
import { MissedNotice } from '@/features/schedule/components/MissedNotice';
import { TimelineRow } from '@/features/schedule/components/TimelineRow';
import { usePlanStore } from '@/features/schedule/planStore';
import { usePrefsStore } from '@/features/schedule/prefsStore';
import { missedTasks, resolveNow, upcomingItems } from '@/features/schedule/resolveNow';
import type { PlanTaskItem } from '@/features/schedule/types';
import { useNow } from '@/features/schedule/useNow';
import { TaskSheet } from '@/features/tasks/components/TaskSheet';
import { useTaskStore } from '@/features/tasks/taskStore';
import { DEFAULT_FORM, type TaskForm } from '@/features/tasks/types';
import { useHydrated } from '@/lib/useHydrated';
import { dateKeyOf, formatClock, formatDateLabel, formatDuration, minuteOfDayOf, secondOfDayOf } from '@/lib/time';

// 세로 막대 색(사용자 요청): 다음 일정에 가까울수록 진하고(검정), 멀리 남은 일정일수록 연하다. 3단계 이후는 가장 연한 색 유지.

const ScheduleScreen = () => {
  // 언어를 바꾸면 이 화면을 다시 그린다.
  useLanguage();
  const router = useRouter();
  const hydrated = useHydrated(usePlanStore);
  const plan = usePlanStore((state) => state.plan);
  const startTask = usePlanStore((state) => state.start);
  const startNow = usePlanStore((state) => state.startNow);
  const lateStart = usePlanStore((state) => state.lateStart);
  const skipBreak = usePlanStore((state) => state.skipBreak);
  const clearPlan = usePlanStore((state) => state.clearPlan);
  const now = useNow();

  const restart = useCallback(() => {
    // 자정이 막 지나 아직 정산 전인 지난 계획이면 먼저 기록으로 확정한다(그냥 지우면 그날 실패가 사라진다).
    const todayKey = dateKeyOf(new Date());
    settleStalePlan(todayKey, true);
    if (usePlanStore.getState().plan?.dateKey !== todayKey) clearPlan();
    router.replace('/');
  }, [clearPlan, router]);

  // 계획 수정: 아무것도 지우지 않고 "오늘의 계획" 화면으로 간다. 거기서 시간·할 일·쉬는 시간을 고치고
  // [계획 다시 만들기]를 누르면 계획표가 바뀐다(그때 확인창이 뜬다). 예전의 "다시 짜기 = 전부 지우고 1단계부터"는 없앴다.

  const nowSec = secondOfDayOf(now);
  const todayKey = dateKeyOf(now);
  const isToday = plan !== null && plan.dateKey === todayKey;

  // ── 계획표 맨 뒤에 할 일 하나 바로 붙이기(사용자 결정: 계획 바꾸기 횟수를 세지 않는다. appendTask.ts)
  // 사이 쉬는 시간은 3단계에서 마지막에 쓴 설정을 따른다: 직접 = 정한 길이, 자동 = 최소 5분.
  const breakMode = usePrefsStore((state) => state.breakMode);
  const manualBreakMin = usePrefsStore((state) => state.manualBreakMin);
  const appendBreakMin = breakMode === 'manual' ? manualBreakMin : AUTO_MIN_BREAK;
  const slot = useMemo(() => (plan === null || !isToday ? null : appendSlotOf(plan, Math.floor(nowSec / 60), appendBreakMin)), [plan, isToday, nowSec, appendBreakMin]);
  // 시트의 처음 값은 열 때 한 번만 정한다(매초 다시 그려도 쓰던 글이 지워지지 않게).
  const [appendSheet, setAppendSheet] = useState<{ open: boolean; initial: TaskForm }>({ open: false, initial: DEFAULT_FORM });
  const showAppendFull = (windowEndMin: number) =>
    showConfirm(t('append.fullTitle'), t('append.fullBody', { time: formatClock(windowEndMin) }), [{ text: t('common.ok') }]);
  const openAppend = () => {
    if (slot === null) return;
    if (!canAppend(slot)) {
      showAppendFull(slot.windowEndMin);
      return;
    }
    // 기본 30분이 안 들어가면 들어가는 가장 긴 길이(5분 단위)로 시작한다.
    const minutes = Math.max(APPEND_MIN_MINUTES, Math.min(DEFAULT_FORM.minutes, Math.floor(slot.maxMinutes / 5) * 5));
    setAppendSheet({ open: true, initial: { ...DEFAULT_FORM, minutes } });
  };
  const saveAppend = ({ title, importance, minutes }: TaskForm) => {
    // 시트를 열어 둔 사이 시간이 흘렀을 수 있어서 누른 순간의 계획·시각으로 자리를 다시 잰다.
    const current = usePlanStore.getState().plan;
    const pressed = new Date();
    setAppendSheet((prev) => ({ ...prev, open: false }));
    if (current === null || current.dateKey !== dateKeyOf(pressed)) return;
    const fresh = appendSlotOf(current, minuteOfDayOf(pressed), appendBreakMin);
    if (minutes > fresh.maxMinutes) {
      showAppendFull(fresh.windowEndMin);
      return;
    }
    // 시간이 모자라 뺐던 일을 같은 이름으로 다시 넣으면 할 일 목록에 또 만들지 않고 그 할 일을 쓴다.
    const { tasks, addTask, updateTask } = useTaskStore.getState();
    // 계획을 바꿔 넘겨받은(carried) 할 일의 id도 쓰는 중으로 본다. 아니면 같은 제목으로 붙인 새 일이 넘겨받은 일과 같은 id가 되어 실패 판정에서 빠진다.
    const planned = new Set([
      ...current.items.flatMap((item) => (item.kind === 'task' ? [item.taskId] : [])),
      ...(current.carried ?? []).map((task) => task.taskId),
    ]);
    const draft = { title, importance, minutes };
    const existing = tasks.find((task) => task.title === title && !planned.has(task.id));
    if (existing !== undefined) updateTask(existing.id, draft);
    const taskId = existing?.id ?? addTask(draft);
    const next = appendTask(current, { taskId, ...draft }, fresh);
    if (next === null) return;
    usePlanStore.getState().setPlan(next);
    useFrequentStore.getState().record(draft);
  };

  const records = useHistoryStore((state) => state.records);
  // UX-06A: 한 번이라도 제때 시작에 성공한 적이 있는지(지난 기록 또는 오늘 계획에서). 읽기만 하고 아무것도 저장하지 않는다.
  const hasStartedBefore = useMemo(
    () =>
      Object.values(records).some((record) => record.tasks.some((task) => task.done)) ||
      (plan !== null && (plan.completedTaskIds.length > 0 || (plan.carried ?? []).some((task) => task.done))),
    [records, plan],
  );
  // "3일 연속 제때 시작 · 회복까지 1일"(달력 화면과 같은 값)
  const streakLabel = useMemo(() => {
    const today = todayStateOf(plan, records, todayKey, nowSec);
    return streakLabelOf(streakOf(records, todayKey, today), recoveryLeftOf(records, todayKey, today));
  }, [records, plan, todayKey, nowSec]);

  const view = useMemo(() => {
    if (plan === null || !isToday) return null;
    const started = new Set(plan.completedTaskIds);
    const startedAt = plan.startedAt ?? {};
    const lateAt = plan.lateStartedAt ?? {};
    const state = resolveNow(plan.items, started, nowSec, new Set(Object.keys(lateAt)));
    // 시작한 일정: 시작한 순서대로(시각이 없는 기록은 일정 순서로 앞에)
    const done = plan.items
      .filter((item): item is PlanTaskItem => item.kind === 'task' && started.has(item.taskId))
      .map((item) => ({ item, at: startedAt[item.taskId] ?? null }))
      .sort((a, b) => (a.at ?? -1) - (b.at ?? -1));
    const missedAll = missedTasks(plan.items, started, nowSec);
    return {
      state,
      done,
      // 이미 시작한 할 일은 "시작한 일정"에만 보여 준다.
      // 휴식은 뒤에 남은(시작 전) 할 일이 있을 때만 보여 준다.
      upcoming: upcomingItems(plan.items, state, nowSec).filter((item) =>
        item.kind === 'task'
          ? !started.has(item.taskId)
          : plan.items.some((later) => later.kind === 'task' && later.startMin >= item.endMin && !started.has(later.taskId)),
      ),
      // 시작하지 못한 일정 = 시작 시각부터 5분이 지났는데 [시작]을 안 누른 일(카드에 보이는 일정은 카드에 있다)
      missed: missedAll.filter((item) => !(state.kind === 'task' && state.item.taskId === item.taskId)),
      // 오늘 실패로 기록될 일(카드에 보이는 것 포함)과 그중 늦게라도 시작한 일 수
      // 계획을 다시 만들기 전에 놓친 일도 센다(그날 실패는 그대로).
      missedCount: missedAll.length + (plan.carried ?? []).filter((task) => !task.done).length,
      // 아직 시작할 수 있는 일(시작도 놓침도 아닌 일)
      remainingCount: plan.items.filter((item) => item.kind === 'task').length - started.size - missedAll.length,
      lateCount: missedAll.filter((item) => lateAt[item.taskId] !== undefined).length,
      lateAt,
    };
  }, [plan, isToday, nowSec]);


  if (!hydrated) return <Screen>{null}</Screen>;

  if (plan === null || view === null) {
    return (
      <Screen bottomBar={<MainTabs active="schedule" />}>
        <AppHeader onPressCalendar={() => router.push('/history')} />
        <View style={styles.empty}>
          <AppText variant="heading">{plan === null ? t('schedule.emptyTitle') : t('schedule.staleTitle')}</AppText>
          <AppText variant="subtitle" color="textSecondary" style={styles.emptyBody}>
            {plan === null ? t('schedule.emptyBody') : t('schedule.staleBody')}
          </AppText>
        </View>
        <Button label={t('schedule.newPlan')} onPress={restart} />
      </Screen>
    );
  }

  return (
    <Screen bottomBar={<MainTabs active="schedule" />}>
      <AppHeader onPressCalendar={() => router.push('/history')} />
      <ScrollView showsVerticalScrollIndicator={false} style={styles.scroll} contentContainerStyle={styles.content}>
        {/* 날짜 → 제목 → 연속 기록 순으로 한 줄씩. 옆으로 나란히 두면 긴 언어에서 날짜·제목이 두 줄로 꺾인다. */}
        <AppText variant="caption" color="dateText" numberOfLines={1} style={styles.date}>
          {formatDateLabel(now)}
        </AppText>
        <AppText variant="headline" style={styles.title}>
          {t('schedule.title')}
        </AppText>
        {/* 연속으로 제때 시작한 날(달력 화면과 같은 값). 0일이면 숨긴다. */}
        {streakLabel !== null ? (
          <AppText variant="caption" color="textSecondary" style={styles.streakLabel}>
            {streakLabel}
          </AppText>
        ) : null}

        {/* 알림이 꺼져 있으면 시작 시간을 못 알려 드린다는 안내(누르면 켜는 곳으로) */}
        <PermissionNotice style={styles.permission} />

        <View style={[styles.card, streakLabel !== null && styles.cardAfterStreak]}>
          <CurrentCard
            state={view.state}
            nowSec={nowSec}
            onStart={startTask}
            onStartNow={startNow}
            onLateStart={lateStart}
            onSkipBreak={skipBreak}
            showTapHint={!hasStartedBefore}
          />
        </View>

        {view.missedCount > 0 ? (
          <View style={styles.missedNotice}>
            <MissedNotice
              count={view.missedCount}
              lateCount={view.lateCount}
              failNo={failuresIn(records, monthKeyOf(todayKey)) + 1}
              remaining={Math.max(0, view.remainingCount)}
            />
          </View>
        ) : null}

        {/* 시작한 일정. 성공은 카드의 [시작] 버튼을 시작 시각부터 5분 안에 눌렀을 때만 기록된다. */}
        {view.done.length > 0 ? (
          <>
            <AppText variant="subtitle" color="textTertiary" style={styles.section}>
              {t('schedule.started', { count: view.done.length })}
            </AppText>
            <View style={styles.rows}>
              {view.done.map(({ item, at }) => (
                <CompletedRow
                  key={`done-${item.taskId}`}
                  item={item}
                  startedAtSec={at}
                  animateIn={at !== null && nowSec - at < 6}
                />
              ))}
            </View>
          </>
        ) : null}

        {/* 휴식 줄은 목록에서 뺀다(할 일만 보이게 단순화). 지금이 휴식이면 위 카드에 보인다. */}
        {/* 목록 맨 끝에는 늘 [+ 할 일 추가] 줄이 있다: 계획표 맨 뒤에 하나를 바로 붙인다(다음 일정이 없으면 이 줄만). */}
        {view.upcoming.some((item) => item.kind === 'task') ? (
          <AppText variant="itemTitle" style={styles.section}>
            {t('schedule.next')}
          </AppText>
        ) : null}
        <View style={view.upcoming.some((item) => item.kind === 'task') ? styles.rows : styles.section}>
          {view.upcoming.filter((item) => item.kind === 'task').map((item, index) => (
            <TimelineRow
              key={`${item.kind}-${item.startMin}`}
              item={item}
              primary={index === 0}
            />
          ))}
          <AddTaskRow label={t('append.cta')} onPress={openAppend} />
        </View>

        {view.missed.length > 0 ? (
          <>
            <AppText variant="subtitle" color="textTertiary" style={styles.section}>
              {t('schedule.missed')}
            </AppText>
            <View style={styles.rows}>
              {view.missed.map((item) => (
                <TimelineRow
                  key={`past-${item.taskId}`}
                  item={item}
                  muted
                  note={view.lateAt[item.taskId] === undefined ? undefined : t('schedule.lateNote', { time: formatClock(Math.floor((view.lateAt[item.taskId] ?? 0) / 60)) })}
                />
              ))}
            </View>
          </>
        ) : null}

        {plan.excludedTitles.length > 0 ? (
          <View style={styles.excluded}>
            <ExcludedNotice started items={plan.excludedTitles.map((title) => ({ title }))} />
          </View>
        ) : null}

      </ScrollView>

      <TaskSheet
        visible={appendSheet.open}
        initial={appendSheet.initial}
        isNew
        onClose={() => setAppendSheet((prev) => ({ ...prev, open: false }))}
        onSave={saveAppend}
        saveLabel={t('common.add')}
        slotNote={slot === null ? undefined : t('append.slot', { time: formatClock(slot.startMin), duration: formatDuration(slot.maxMinutes) })}
        maxMinutes={slot?.maxMinutes}
      />
    </Screen>
  );
};

const styles = StyleSheet.create({
  // 화면 여백만큼 밖으로 넓혀 두고 안쪽 여백으로 되돌린다. 그래야 여백 밖으로 나온 글자(다음 일정)가 잘리지 않는다.
  scroll: { flex: 1, marginHorizontal: -24 },
  content: { paddingHorizontal: 24, paddingBottom: 24 },
  date: { marginTop: 22 },
  title: { marginTop: 3 },
  streakLabel: { marginTop: 4 },
  permission: { marginTop: 10 },
  missedNotice: { marginTop: 14 },
  // 완료 효과의 유인원이 아래 목록 위로 떨어지도록 앞에 그린다.
  card: { marginTop: 49, zIndex: 10 },
  // 연속 기록 줄(한 줄 20pt)이 있으면 그만큼 줄여 카드 위치가 거의 같게.
  cardAfterStreak: { marginTop: 29 },
  // 디자인: "다음 일정" 글자는 화면 여백보다 7pt 바깥(x=17)에서 시작한다.
  section: { marginTop: 36 },
  rows: { marginTop: 6 },
  excluded: { marginTop: 36 },
  empty: { flex: 1, justifyContent: 'center' },
  emptyBody: { marginTop: 8 },
});

export default ScheduleScreen;
