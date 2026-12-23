import { t, useLanguage } from '@/i18n';
import { Redirect, useRouter } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View, type ScrollViewInstance } from 'react-native';

import { AppHeader, AppText, Screen } from '@/components/ui';
import { useHistoryStore } from '@/features/history/historyStore';
import { EventHero } from '@/features/holidays/EventHero';
import { isRestDay, specialDayLine } from '@/features/holidays/holidays';
import { MainTabs } from '@/features/navigation/MainTabs';
import { PermissionNotice } from '@/features/reminders/PermissionNotice';
import { appendSlotOf, canAppend } from '@/features/schedule/appendTask';
import { AUTO_MIN_BREAK } from '@/features/schedule/buildSchedule';
import { rebuildsLeft } from '@/features/schedule/carryOver';
import { ActionRow } from '@/features/schedule/components/ActionRow';
import { AppendSheet } from '@/features/schedule/components/AppendSheet';
import { CurrentCard } from '@/features/schedule/components/CurrentCard';
import { ExcludedNotice } from '@/features/schedule/components/ExcludedNotice';
import { TimelineRow } from '@/features/schedule/components/TimelineRow';
import { usePlanStore } from '@/features/schedule/planStore';
import { usePrefsStore } from '@/features/schedule/prefsStore';
import { resolveNow, upcomingItems } from '@/features/schedule/resolveNow';
import { headerLineOf, pastRowsOf, showsReplace } from '@/features/schedule/scheduleView';
import { useNow } from '@/features/schedule/useNow';
import { isReduceMotion } from '@/lib/reduceMotion';
import { dateKeyOf, secondOfDayOf } from '@/lib/time';
import { useHydrated } from '@/lib/useHydrated';
import { layout } from '@/theme';

// 계획표(오늘 탭): 지금 할 일 카드 하나 → 다음 일정 → 지난 일정 → 맨 끝에 [계획 바꾸기].
// 성공은 카드를 시작 시각부터 5분 안에 눌렀을 때만 기록된다.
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
  const records = useHistoryStore((state) => state.records);
  const now = useNow();
  const scrollRef = useRef<ScrollViewInstance>(null);
  const [appendOpen, setAppendOpen] = useState(false);

  // 맨 뒤에 붙일 때 사이에 둘 쉬는 시간: 계획을 만들 때 마지막에 쓴 설정을 따른다. 직접 = 정한 길이, 자동 = 최소 5분.
  const breakMode = usePrefsStore((state) => state.breakMode);
  const manualBreakMin = usePrefsStore((state) => state.manualBreakMin);
  const appendBreakMin = breakMode === 'manual' ? manualBreakMin : AUTO_MIN_BREAK;

  // UX-06A: 한 번이라도 제때 시작에 성공한 적이 있는지(지난 기록 또는 오늘 계획에서). 읽기만 하고 아무것도 저장하지 않는다.
  const hasStartedBefore = useMemo(
    () =>
      Object.values(records).some((record) => record.tasks.some((task) => task.done)) ||
      (plan !== null && (plan.completedTaskIds.length > 0 || (plan.carried ?? []).some((task) => task.done))),
    [records, plan],
  );

  const nowSec = secondOfDayOf(now);
  const todayKey = dateKeyOf(now);

  if (!hydrated) return <Screen>{null}</Screen>;
  // 오늘 계획이 없으면 만드는 화면으로 보낸다(지난 계획의 정산은 useSettlement가 한다).
  if (plan === null || plan.dateKey !== todayKey) return <Redirect href="/" />;

  const rest = isRestDay(todayKey);
  const header = headerLineOf(plan, records, todayKey, nowSec);
  const state = resolveNow(plan.items, new Set(plan.completedTaskIds), nowSec, new Set(Object.keys(plan.lateStartedAt ?? {})), plan.carried);
  // 휴식 줄은 목록에서 뺀다(할 일만 보이게 단순화). 지금이 휴식이면 카드에 보인다.
  const next = upcomingItems(plan.items, state, nowSec).flatMap((item) => (item.kind === 'task' ? [item] : []));
  const past = pastRowsOf(plan, state, nowSec, rest);
  const slot = appendSlotOf(plan, Math.floor(nowSec / 60), appendBreakMin);
  // 더 넣을 자리가 없으면 [+ 할 일 추가]를 보이지 않는다(눌러도 안 되는 버튼을 두지 않는다).
  const canAdd = canAppend(slot);
  // 바로 윗줄이 [+ 할 일 추가]면 그 오른쪽도 비어 있어서 크게, 일정 줄이면 줄 사이 빈 곳까지만.
  const heroSize = canAdd && past.length === 0 ? HERO_TALL : HERO_SHORT;

  return (
    <Screen bottomBar={<MainTabs active="today" onPressActive={() => scrollRef.current?.scrollTo({ y: 0, animated: !isReduceMotion() })} />}>
      <AppHeader title={t('schedule.title')} subtitle={header.text} subtitleTone={header.tone} special={specialDayLine(todayKey)} />
      <ScrollView ref={scrollRef} showsVerticalScrollIndicator={false} style={styles.scroll} contentContainerStyle={styles.content}>
        {/* 알림이 꺼져 있으면 시작 시간을 못 알려 드린다는 안내(누르면 켜는 곳으로) */}
        <PermissionNotice />

        <View style={styles.card}>
          <CurrentCard
            state={state}
            nowSec={nowSec}
            onStart={startTask}
            onStartNow={startNow}
            onLateStart={lateStart}
            onSkipBreak={skipBreak}
            showTapHint={!hasStartedBefore}
            rest={rest}
          />
        </View>

        {next.length > 0 || canAdd ? (
          <View style={styles.section}>
            {next.length > 0 ? <SectionTitle text={t('schedule.next')} /> : null}
            {next.map((item, index) => (
              <TimelineRow
                key={item.taskId}
                title={item.title}
                startMin={item.startMin}
                minutes={item.endMin - item.startMin}
                tone={index === 0 ? 'next' : 'later'}
              />
            ))}
            {canAdd ? <ActionRow icon="plus" label={t('append.cta')} onPress={() => setAppendOpen(true)} /> : null}
          </View>
        ) : null}

        {past.length > 0 ? (
          <View style={styles.section}>
            <SectionTitle text={t('schedule.past')} />
            {past.map((row) => (
              <TimelineRow key={row.key} title={row.title} startMin={row.startMin} minutes={row.minutes} tone="past" mark={row.mark} />
            ))}
          </View>
        ) : null}

        <View style={[styles.section, styles.last]}>
          <View style={specialDayLine(todayKey) == null ? undefined : styles.lastText}>
            <ExcludedNotice titles={plan.excludedTitles} />
            {/* 하루에 바꿀 수 있는 횟수를 다 썼으면 버튼 대신 그 말을 보여 준다. */}
            {!showsReplace(state, canAdd) ? null : rebuildsLeft(plan, todayKey) > 0 ? (
              <ActionRow label={t('break.replace')} onPress={() => router.navigate('/?edit=1')} />
            ) : (
              <AppText variant="subtitle" color="textTertiary" style={styles.limit}>
                {t('break.replaceLimitTitle')}
              </AppText>
            )}
          </View>
          <View style={styles.hero}>
            <EventHero size={heroSize} />
          </View>
        </View>
      </ScrollView>

      <AppendSheet visible={appendOpen} slot={slot} breakMin={appendBreakMin} onClose={() => setAppendOpen(false)} />
    </Screen>
  );
};

const SectionTitle = ({ text }: { text: string }) => (
  <AppText variant="subtitle" color="textTertiary" accessibilityRole="header">
    {text}
  </AppText>
);

// 이벤트 날 그림 크기([계획 바꾸기] 오른쪽 빈칸)
const HERO_TALL = 92;
const HERO_SHORT = 64;

const styles = StyleSheet.create({
  // 화면 여백만큼 밖으로 넓혀 두고 안쪽 여백으로 되돌린다. 그래야 카드 효과가 여백 밖으로 나가도 잘리지 않는다.
  scroll: { flex: 1, marginHorizontal: -layout.screenMargin },
  content: { paddingHorizontal: layout.screenMargin, paddingBottom: 24 },
  // 시작 효과가 아래 목록 위로 나오도록 앞에 그린다.
  card: { marginTop: 16, zIndex: 10 },
  section: { marginTop: 24 },
  // 마지막 칸은 왼쪽이 글자, 오른쪽이 이벤트 날 그림 자리. 그림은 높이를 늘리지 않아서 버튼을 아래로 밀지 않는다.
  last: { minHeight: layout.hitTarget },
  lastText: { marginRight: HERO_TALL + 12 },
  hero: { position: 'absolute', right: 0, bottom: 0 },
  limit: { paddingVertical: 16 },
});

export default ScheduleScreen;
