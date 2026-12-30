import { t, useLanguage } from '@/i18n';
import { formatShortDate } from '@/i18n/format';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View, type ScrollViewInstance } from 'react-native';

import { AppHeader, AppText, Screen } from '@/components/ui';
import { dateKeyFor, shiftMonth } from '@/features/history/calendar';
import { DayDetail } from '@/features/history/components/DayDetail';
import { EvolutionStrip } from '@/features/history/components/EvolutionStrip';
import { MonthCalendar } from '@/features/history/components/MonthCalendar';
import { nextMonthStart } from '@/features/history/components/nextMonthStart';
import { MAX_FAILURES, failuresIn, isEnded, isPerfectMonth, monthKeyOf, tasksOfPlan } from '@/features/history/evolution';
import { useHistoryStore } from '@/features/history/historyStore';
import { isSkippedDay } from '@/features/history/skipped';
import { recoveryLeftOf, streakLabelOf, streakOf, todayStateOf } from '@/features/history/streak';
import type { Records } from '@/features/history/types';
import { EventHero } from '@/features/holidays/EventHero';
import { nextRestDay } from '@/features/holidays/holidays';
import { MainTabs } from '@/features/navigation/MainTabs';
import { usePlanStore } from '@/features/schedule/planStore';
import { useNow } from '@/features/schedule/useNow';
import { isReduceMotion } from '@/lib/reduceMotion';
import { dateKeyOf, secondOfDayOf } from '@/lib/time';
import { layout } from '@/theme';

// "2026-12-22"·"2026-12" -> { year: 2026, month: 12 }
const monthOf = (key: string) => {
  const [year = 0, month = 1] = key.split('-').map(Number);
  return { year, month };
};

// 달을 옮기면 그 달에서 고를 날: 이번 달이면 오늘, 지난 달이면 마지막 기록이 있는 날(없으면 말일).
const defaultDayOf = (year: number, month: number, records: Records, todayKey: string) => {
  const lastDay = dateKeyFor(year, month, new Date(year, month, 0).getDate());
  if (monthKeyOf(lastDay) === monthKeyOf(todayKey)) return todayKey;
  return Object.keys(records).filter((key) => monthKeyOf(key) === monthKeyOf(lastDay)).sort().pop() ?? lastDay;
};

const HistoryScreen = () => {
  // 언어를 바꾸면 이 화면을 다시 그린다.
  useLanguage();
  const records = useHistoryStore((state) => state.records);
  const plan = usePlanStore((state) => state.plan);
  const startedKey = useHistoryStore((state) => state.startedKey);
  const slamKey = useHistoryStore((state) => state.slamKey);
  const noticeOpen = useHistoryStore((state) => state.notice !== null);
  const clearSlam = useHistoryStore((state) => state.clearSlam);

  const now = useNow(30_000);
  const todayKey = dateKeyOf(now);
  // 보고 있는 달은 고른 날의 달이다. 방금 실패한 날이 있으면 그날을 펼쳐서 유인원이 박히는 모습을 보여 준다.
  const [selectedKey, setSelectedKey] = useState(slamKey ?? todayKey);
  const { year, month } = monthOf(selectedKey);
  const monthKey = monthKeyOf(selectedKey);
  const isThisMonth = monthKey === monthKeyOf(todayKey);

  // 오늘을 펼쳐 둔 채 날이 바뀌면(밤새 켜 두거나 다음 날 다시 열면) 새 오늘로 옮긴다.
  // 실패한(또는 실패로 확정될) 어제는 유인원이 박히는 모습을 보여 줘야 해서 그대로 펼쳐 둔다.
  const [shownToday, setShownToday] = useState(todayKey);
  if (shownToday !== todayKey) {
    setShownToday(todayKey);
    if (selectedKey === shownToday && slamKey === null && records[shownToday]?.result !== 'fail') setSelectedKey(todayKey);
  }

  // 이 화면을 보고 있는 중에 자정이 지나 실패가 확정되면 그 날짜를 펼친다(저장소 값에 맞추는 동기화).
  useEffect(() => {
    if (slamKey === null) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSelectedKey(slamKey);
  }, [slamKey]);

  // ‹ ›: 처음 쓴 달부터 이번 달까지만 오간다. 갈 수 없는 쪽 화살표는 숨긴다.
  const firstMonthKey = useMemo(
    () => monthKeyOf([todayKey, ...(startedKey === null ? [] : [startedKey]), ...Object.keys(records)].sort()[0] ?? todayKey),
    [records, startedKey, todayKey],
  );
  const moveMonth = (delta: 1 | -1) => () => {
    const next = shiftMonth(year, month, delta);
    setSelectedKey(defaultDayOf(next.year, next.month, records, todayKey));
  };

  // 달력 탭을 다시 누르면 오늘로 돌아온다.
  const scrollRef = useRef<ScrollViewInstance>(null);
  const goToday = () => {
    setSelectedKey(todayKey);
    scrollRef.current?.scrollTo({ y: 0, animated: !isReduceMotion() });
  };

  // 오늘 시작 시각부터 5분이 지났는데 [시작]을 못 누른 일이 있으면, 자정에 실패로 확정되기 전이라도 흐린 유인원으로 미리 보여 준다.
  // 쉬는 날은 실패가 없으므로(todayStateOf가 'done') 흐린 유인원도 없다.
  const nowSec = secondOfDayOf(now);
  const todayState = useMemo(() => todayStateOf(plan, records, todayKey, nowSec), [plan, records, todayKey, nowSec]);
  const pendingKey = todayState === 'failed' && records[todayKey] === undefined ? todayKey : null;
  // 계획을 아예 안 짠 날(달력의 회색 점). 실패·퇴화에는 영향이 없다.
  const planDateKey = plan?.dateKey ?? null;
  const isSkipped = useCallback(
    (dateKey: string) => isSkippedDay(dateKey, { records, startedKey, todayKey, planDateKey }),
    [records, startedKey, todayKey, planDateKey],
  );

  // 보고 있는 달의 실패 횟수. 5번이 되면 그 달은 끝(유인원).
  const failures = failuresIn(records, monthKey);
  const pending = isThisMonth && pendingKey !== null;
  // "실패 2/5" 뒤에 붙는 말. 이번 달에만 있다: 끝난 달 → 다시 시작하는 날, 오늘 놓침 → 자정에 생길 일, 평소 → "3일 연속 · 회복까지 1일".
  const note = !isThisMonth
    ? null
    : isEnded(failures)
      ? t('ended.restart', { date: nextMonthStart(todayKey) })
      : pending
        ? t(failures + 1 >= MAX_FAILURES ? 'strip.pendingEnd' : 'strip.pending')
        : streakLabelOf(streakOf(records, todayKey, todayState), recoveryLeftOf(records, todayKey, todayState));

  // 확정된 기록이 있으면 그것을, 없으면 오늘 진행 중인 계획표를 보여 준다.
  const record = records[selectedKey];
  const tasks = useMemo(() => {
    if (record !== undefined) return record.tasks;
    return plan !== null && plan.dateKey === selectedKey ? tasksOfPlan(plan) : [];
  }, [record, plan, selectedKey]);

  // 다음 쉬는 날은 이번 달을 볼 때만, 그리고 그날을 이미 펼쳐 놓지 않았을 때만 알려 준다.
  const upcoming = useMemo(() => nextRestDay(todayKey), [todayKey]);
  const nextRest = isThisMonth && upcoming !== null && upcoming.dateKey !== selectedKey ? upcoming : null;

  return (
    <Screen bottomBar={<MainTabs active="history" onPressActive={goToday} />}>
      <AppHeader title={t('history.title')} />
      <ScrollView ref={scrollRef} style={styles.scroll} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* 이스터에그: 보고 있는 지난 달을 한 번도 빠짐없이 지켰으면 맨 앞에 알파메일이 나타난다. */}
        <EvolutionStrip failures={failures} pending={pending} perfect={isPerfectMonth(records, monthKey, todayKey)} past={monthKey < monthKeyOf(todayKey)} note={note} />
        <View style={styles.calendar}>
          <MonthCalendar
            year={year}
            month={month}
            todayKey={todayKey}
            selectedKey={selectedKey}
            records={records}
            onSelect={setSelectedKey}
            onPrevMonth={monthKey > firstMonthKey ? moveMonth(-1) : null}
            onNextMonth={isThisMonth ? null : moveMonth(1)}
            // 퇴화 안내가 떠 있으면 그 창에 가려 안 보이므로, 닫힌 뒤에 박힌다.
            slamKey={noticeOpen ? null : slamKey}
            onSlamEnd={clearSlam}
            pendingKey={pendingKey}
            isSkipped={isSkipped}
          />
        </View>
        <View style={styles.detail}>
          <DayDetail
            dateKey={selectedKey}
            todayKey={todayKey}
            record={record}
            tasks={tasks}
            pending={selectedKey === pendingKey}
            skipped={isSkipped(selectedKey)}
            nowSec={nowSec}
            ended={isThisMonth && isEnded(failures)}
          />
        </View>
        {nextRest === null ? null : (
          <View style={styles.nextRest} accessible>
            <AppText variant="subtitle" color="textSecondary">
              {t('history.nextRest')}
            </AppText>
            <AppText variant="subtitle" color="holiday" style={styles.nextRestName}>
              {`${formatShortDate(nextRest.dateKey)} ${nextRest.name}`}
            </AppText>
          </View>
        )}
        <EventHero />
      </ScrollView>
    </Screen>
  );
};

const styles = StyleSheet.create({
  // 스크롤되는 내용은 화면 끝까지 쓰고, 안쪽에서 좌우 여백 24를 준다.
  scroll: { flex: 1, marginHorizontal: -layout.screenMargin },
  scrollContent: { flexGrow: 1, paddingTop: 16, paddingHorizontal: layout.screenMargin, paddingBottom: 24 },
  calendar: { marginTop: 8 },
  detail: { marginTop: 16 },
  nextRest: { marginTop: 24, flexDirection: 'row', justifyContent: 'space-between', gap: 12 },
  nextRestName: { flexShrink: 1, textAlign: 'right' },
});

export default HistoryScreen;
