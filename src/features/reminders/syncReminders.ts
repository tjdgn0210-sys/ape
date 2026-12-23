import { t } from '@/i18n';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

import type { Plan } from '@/features/schedule/types';
import { dateKeyOf, formatClockLabel } from '@/lib/time';

import { eveningRemindersFor } from './evening';
import { fitToLimit } from './fitToLimit';
import { morningRemindersFor } from './morning';
import {
  REMINDER_LEAD_MIN,
  START_ACTION_ID,
  START_CATEGORY_ID,
  WARN_BEFORE_DEADLINE_MIN,
  remindersFor,
  staleReminderIds,
  type Reminder,
  type ReminderKinds,
} from './reminders';

const CHANNEL_ID = 'reminders';
// iOS가 한 앱에 미리 예약해 둘 수 있는 알림 수
const IOS_PENDING_LIMIT = 64;

// 앱이 켜져 있을 때도 알림이 화면에 보이게 한다.
// 앱을 켜는 순간 실행되는 줄이라, 네이티브 모듈에 문제가 있어도 앱이 시작되지 못하고 꺼지지 않게 감싼다.
if (Platform.OS !== 'web') {
  try {
    Notifications.setNotificationHandler({
      handleNotification: async () => ({
        shouldShowBanner: true,
        shouldShowList: true,
        shouldPlaySound: true,
        shouldSetBadge: false,
      }),
    });
  } catch (error) {
    console.warn('알림 표시 설정 실패', error);
  }
}

// 안드로이드에서 알림 채널을 만들었는지. 못 만들었으면(예: Expo Go) 기본 채널로 보낸다.
let channelReady = false;

const ensureChannel = async () => {
  if (Platform.OS !== 'android') return;
  try {
    // 안드로이드 13 이상은 채널이 있어야 권한 창이 뜬다.
    await Notifications.setNotificationChannelAsync(CHANNEL_ID, {
      name: t('notif.channel'),
      // eslint-disable-next-line import/namespace -- 린트 플러그인이 expo-notifications의 내보내기를 찾지 못하는 오탐이다.
      importance: Notifications.AndroidImportance.HIGH,
    });
    channelReady = true;
  } catch (error) {
    // 채널 생성이 실패해도 알림 예약은 계속한다.
    channelReady = false;
    console.warn('알림 채널 생성 실패, 기본 채널을 씁니다', error);
  }
};

// mayAsk가 false면(처음 쓰는 사람이 아직 사용 방법 안내를 보는 중) 묻지 않는다.
// 채널을 만들기만 해도 권한 창이 뜨는 안드로이드가 있어서 채널도 만들지 않는다. 이미 허용돼 있으면 평소처럼 예약한다.
const ensurePermission = async (mayAsk: boolean) => {
  const current = await Notifications.getPermissionsAsync();
  if (!current.granted && !mayAsk) return false;
  await ensureChannel();
  if (current.granted) return true;
  if (!current.canAskAgain) return false;
  return (await Notifications.requestPermissionsAsync()).granted;
};

// 시작 시각 알림에 붙일 [시작] 버튼을 등록한다. 버튼을 눌러도 앱이 열려야 기록이 저장된다
// (앱이 꺼진 채로 처리하려면 백그라운드 작업 모듈이 필요해서 쓰지 않았다).
const ensureStartCategory = async () => {
  try {
    await Notifications.setNotificationCategoryAsync(START_CATEGORY_ID, [
      { identifier: START_ACTION_ID, buttonTitle: t('notif.startButton'), options: { opensAppToForeground: true } },
    ]);
  } catch (error) {
    // 버튼 없이도 알림은 간다.
    console.warn('알림 버튼 등록 실패', error);
  }
};

// enabled/minute = 아침 계획 알림, eveningEnabled = 계획을 안 짠 날 저녁 알림, kinds = 할 일 알림 중 켜 둔 종류, mayAsk = 지금 권한을 물어도 되는지
export type MorningSetting = {
  enabled: boolean;
  minute: number;
  endedMonthKey: string | null;
  eveningEnabled: boolean;
  eveningMinute: number;
  kinds: ReminderKinds;
  mayAsk: boolean;
};

const contentOf = (reminder: Reminder) => {
  if (reminder.kind === 'lead') return { title: t('notif.leadTitle', { n: REMINDER_LEAD_MIN }), body: t('notif.leadBody', { time: formatClockLabel(reminder.startMin), title: reminder.title }) };
  if (reminder.kind === 'start') return { title: t('notif.startTitle'), body: t('notif.startBody', { title: reminder.title, n: REMINDER_LEAD_MIN }) };
  if (reminder.kind === 'warn') return { title: t('notif.warnTitle', { n: WARN_BEFORE_DEADLINE_MIN }), body: t('notif.warnBody', { title: reminder.title }) };
  return { title: t('notif.missTitle'), body: t('notif.missBody', { title: reminder.title }) };
};

// 이미 시작했거나 마감이 지난 일의 알림을 알림창에서 지운다(알림의 [시작] 버튼으로 시작하면 안드로이드가 알림을 남겨 둔다).
const clearStale = async (plan: Plan | null, now: Date) => {
  try {
    const shown = (await Notifications.getPresentedNotificationsAsync()).map(({ request }) => ({
      id: request.identifier,
      taskId: request.content.data?.taskId,
    }));
    await Promise.all(staleReminderIds(shown, plan, now).map((id) => Notifications.dismissNotificationAsync(id)));
  } catch (error) {
    // 못 지워도 예약은 계속한다.
    console.warn('지난 알림 지우기 실패', error);
  }
};

const sync = async (plan: Plan | null, morning: MorningSetting, now: Date) => {
  await Notifications.cancelAllScheduledNotificationsAsync();
  await clearStale(plan, now);

  const reminders = plan === null ? [] : remindersFor(plan, now, morning.kinds);
  const hasTodayPlan = plan !== null && plan.dateKey === dateKeyOf(now);
  const mornings = morningRemindersFor({
    enabled: morning.enabled,
    minute: morning.minute,
    endedMonthKey: morning.endedMonthKey,
    now,
    hasTodayPlan,
  });
  const evenings = eveningRemindersFor({
    enabled: morning.eveningEnabled,
    minute: morning.eveningMinute,
    endedMonthKey: morning.endedMonthKey,
    now,
    hasTodayPlan,
  });
  if (reminders.length + mornings.length + evenings.length === 0 || !(await ensurePermission(morning.mayAsk))) return;
  await ensureStartCategory();

  const trigger = (date: Date): Notifications.DateTriggerInput => ({
    type: Notifications.SchedulableTriggerInputTypes.DATE,
    date,
    ...(channelReady ? { channelId: CHANNEL_ID } : {}),
  });
  const requests: Notifications.NotificationRequestInput[] = [
    ...mornings.map((reminder) => ({
      identifier: reminder.id,
      content: {
        title: t('notif.morningTitle'),
        body: t('notif.morningBody'),
      },
      trigger: trigger(reminder.fireAt),
    })),
    // 계획을 안 짠 날 저녁: 자정 전에 하나만 시작해도 오늘 연속 기록이 이어진다.
    ...evenings.map((reminder) => ({
      identifier: reminder.id,
      content: {
        title: t('notif.eveningTitle'),
        body: t('notif.eveningBody'),
      },
      trigger: trigger(reminder.fireAt),
    })),
    ...reminders.map((reminder) => ({
      identifier: reminder.id,
      content: {
        ...contentOf(reminder),
        // 알림을 누르면 계획표 화면으로 간다(useNotificationOpen). 시작 시한이 5분뿐이라 바로 [시작]을 누를 수 있게.
        // 시작 시각·마감 2분 전 알림에는 알림 안에 [시작] 버튼도 붙는다(5분 전·놓침 알림은 누를 수 있는 때가 아니라서 없다).
        data: { screen: 'schedule', taskId: reminder.taskId },
        ...(reminder.kind === 'start' || reminder.kind === 'warn' ? { categoryIdentifier: START_CATEGORY_ID } : {}),
      },
      trigger: trigger(reminder.fireAt),
    })),
  ];
  // iOS는 예약 알림을 64개까지만 받는다. 넘치면 시각만 보고 뒤를 자르면 오후 일정 알림이 통째로 사라지므로
  // 덜 중요한 알림 종류(놓침 안내 → 5분 전 → 마감 2분 전)부터 먼저 뺀 뒤, 그래도 넘치면 가까운 순으로 자른다.
  const limited = Platform.OS === 'ios' ? fitToLimit(requests, IOS_PENDING_LIMIT, dateOf) : fitToLimit(requests, Number.MAX_SAFE_INTEGER, dateOf);
  await Promise.all(limited.map((request) => Notifications.scheduleNotificationAsync(request)));
};

const dateOf = (request: Notifications.NotificationRequestInput) => {
  const trigger = request.trigger as { date?: Date } | null;
  return trigger?.date instanceof Date ? trigger.date.getTime() : Number.MAX_SAFE_INTEGER;
};

// 연달아 호출돼도 한 번에 하나씩, 마지막 호출의 결과가 남도록 순서대로 처리한다.
let queue: Promise<void> = Promise.resolve();

// 오늘 계획표(시작 5분 전·시작 시각)와 아침 계획 알림을 모두 다시 맞춘다.
export const syncReminders = (plan: Plan | null, morning: MorningSetting, now: Date = new Date()) => {
  if (Platform.OS === 'web') return queue;
  queue = queue
    .then(() => sync(plan, morning, now))
    .catch((error: unknown) => {
      // 알림이 안 되어도 앱은 계속 써야 하므로 기록만 남긴다.
      console.warn('알림 예약 실패', error);
    });
  return queue;
};
