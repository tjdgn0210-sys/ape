import { currentLanguage, t, type Language } from '@/i18n';
import Constants from 'expo-constants';
import { Platform } from 'react-native';

import { askExactAlarmOnce } from './exactAlarm';
import type { StatusData } from './lateDelivery';
import type { StatusSegment } from './segments';

// 안드로이드 상단바·잠금화면에 "지금 상태 + 남은 시간(거꾸로 가는 시계) + 휴식 길이"만 계속 띄운다.
// @notifee/react-native를 쓴다(거꾸로 가는 시계·자동으로 사라지는 시간·정확한 예약이 expo-notifications에는 없음).
// Expo Go에는 이 라이브러리가 없어서 아무 일도 하지 않는다(개발 빌드에서만 동작).
const CHANNEL_ID = 'plan-status';
// 상단바 표시 알림의 id 앞부분(뒤에 구간 번호가 붙는다)
export const STATUS_ID_PREFIX = 'plan-status-';

type Notifee = typeof import('@notifee/react-native');

let cached: Notifee | null | undefined;
export const loadNotifee = (): Notifee | null => {
  if (cached !== undefined) return cached;
  cached = null;
  if (Platform.OS !== 'android' || Constants.executionEnvironment === 'storeClient') return cached;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    cached = require('@notifee/react-native') as Notifee;
  } catch {
    cached = null;
  }
  return cached;
};

// 채널을 만든(이름을 붙인) 언어. 언어가 바뀌면 같은 id로 다시 만들어 채널 이름만 바꾼다.
let channelLanguage: Language | null = null;

const sync = async (module: Notifee, segments: readonly StatusSegment[], mayAsk: boolean) => {
  const notifee = module.default;
  const { AndroidImportance, AndroidVisibility, AndroidCategory, AndroidNotificationSetting, AuthorizationStatus, TriggerType } = module;

  try {
    // 예전 예약을 모두 지우고 다시 건다(계획·완료 표시가 바뀔 때마다).
    // 지금 보이는 알림(첫 구간, 고정 id)은 지우지 않고 같은 id로 내용만 갱신한다(깜빡임·중복 방지). 나머지 표시만 지운다.
    const triggerIds = (await notifee.getTriggerNotificationIds()).filter((id) => id.startsWith(STATUS_ID_PREFIX));
    const shown = (await notifee.getDisplayedNotifications())
      .map((item) => item.id ?? item.notification.id ?? '')
      .filter((id) => id.startsWith(STATUS_ID_PREFIX));
    await notifee.cancelTriggerNotifications(triggerIds);
    await notifee.cancelDisplayedNotifications(shown.filter((id) => id !== `${STATUS_ID_PREFIX}0` || segments.length === 0));
    if (segments.length === 0) return;

    // 권한은 여기서 묻지 않는다(묻는 곳은 syncReminders 하나). 이 함수는 앱이 앞으로 나올 때마다 불리는데,
    // 거부한 폰에서 권한을 또 요청하면 요청 창이 앱을 멈췄다 되살려 끝없이 되풀이될 수 있고, 두 라이브러리의 요청도 겹친다.
    // 나중에 허용하면 앱이 다시 앞으로 나오면서 이 함수가 또 불려 그때 뜬다.
    const settings = await notifee.getNotificationSettings();
    if (settings.authorizationStatus === AuthorizationStatus.DENIED) return;
    const exact = settings.android.alarm !== AndroidNotificationSetting.DISABLED;
    if (mayAsk) void askExactAlarmOnce(module);
    if (channelLanguage !== currentLanguage()) {
      await notifee.createChannel({
        id: CHANNEL_ID,
        name: t('status.channelName'),
        description: t('status.channelDesc'),
        importance: AndroidImportance.LOW, // 소리·진동 없이 조용히 떠 있게
        visibility: AndroidVisibility.PUBLIC, // 잠금화면에도 내용을 보여 준다
        vibration: false,
      });
      channelLanguage = currentLanguage();
    }

    const nowMs = Date.now();
    for (const [index, segment] of segments.entries()) {
      const notification = {
        id: `${STATUS_ID_PREFIX}${index}`,
        title: segment.title,
        body: segment.body ?? undefined,
        // 늦게 떴는지 가리는 값(backgroundEvent). 지금 띄우는 것은 지금이 뜰 시각이다.
        data: { startMs: String(Math.max(nowMs, segment.startMs)), batchMs: String(nowMs) } satisfies StatusData,
        android: {
          channelId: CHANNEL_ID,
          ongoing: true, // 밀어서 지울 수 없게(계획이 진행 중인 동안)
          onlyAlertOnce: true,
          autoCancel: false,
          category: AndroidCategory.PROGRESS,
          visibility: AndroidVisibility.PUBLIC,
          smallIcon: 'notification_icon', // app.json의 expo-notifications icon이 만드는 흰색 그림
          color: '#111111', // 흑백 톤(작은 아이콘·앱 이름 색)
          showChronometer: true,
          chronometerDirection: 'down' as const,
          timestamp: segment.endAtMs, // 이 시각까지 남은 시간이 저절로 줄어든다
          showTimestamp: true,
          // 이 구간이 끝나면 저절로 사라지고 다음 구간 알림이 뜬다
          timeoutAfter: Math.max(1000, segment.untilMs - Math.max(nowMs, segment.startMs)),
          pressAction: { id: 'default' },
        },
      };
      if (segment.startMs <= nowMs) {
        await notifee.displayNotification(notification);
        continue;
      }
      const trigger = { type: TriggerType.TIMESTAMP, timestamp: segment.startMs } as const;
      // 정확한 알람 권한이 꺼져 있으면 notifee는 오류도 없이 예약을 빼먹는다. 그때는 대략적인 시각(몇 분 늦을 수 있음)으로 예약한다.
      if (!exact) {
        await notifee.createTriggerNotification(notification, trigger);
        continue;
      }
      try {
        // 정확한 시각에 바뀌게
        await notifee.createTriggerNotification(notification, { ...trigger, alarmManager: { allowWhileIdle: true } });
      } catch {
        // 그래도 실패하면 대략적인 시각으로 예약한다.
        await notifee.createTriggerNotification(notification, trigger);
      }
    }
  } catch (error) {
    console.warn('상단바 진행 표시 실패', error);
  }
};

// 연달아 불려도(계획이 바뀌면서 앱도 앞으로 나올 때) 지우기와 예약이 서로 섞이지 않게 한 번에 하나씩 순서대로 한다.
let queue: Promise<void> = Promise.resolve();

export const syncStatusNotification = (segments: readonly StatusSegment[], mayAsk: boolean) => {
  const module = loadNotifee();
  if (module === null) return queue;
  queue = queue.then(() => sync(module, segments, mayAsk));
  return queue;
};

// 안드로이드 14부터 꺼져 있는 "알람 및 리마인더" 권한이 지금 꺼져 있는지(설정·계획표의 안내 줄이 쓴다). 개발 빌드(notifee)가 아니면 늘 false.
export const isExactAlarmOff = async () => {
  const module = loadNotifee();
  if (module === null) return false;
  try {
    const settings = await module.default.getNotificationSettings();
    return settings.android.alarm === module.AndroidNotificationSetting.DISABLED;
  } catch {
    return false;
  }
};

export const openExactAlarmSettings = async () => {
  const module = loadNotifee();
  if (module === null) return;
  try {
    await module.default.openAlarmPermissionSettings();
  } catch (error) {
    console.warn('알람 권한 설정 열기 실패', error);
  }
};
