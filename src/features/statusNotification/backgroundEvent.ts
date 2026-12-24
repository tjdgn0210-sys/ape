import { usePlanStore } from '@/features/schedule/planStore';
import { useLanguageStore } from '@/i18n';
import { whenHydrated } from '@/lib/whenHydrated';

import { isLateDelivery } from './lateDelivery';
import { syncStatusNow } from './syncNow';
import { STATUS_ID_PREFIX, loadNotifee } from './syncStatus';

// 마지막으로 다시 맞추기 시작한 시각. 그 전에 예약된 알림은 그때 이미 정리됐다.
let fixedAtMs = 0;

// 앱이 꺼져 있거나 뒤에 있을 때 상단바 알림이 뜨면 불린다(앱 진입 파일 index.ts에서 등록한다).
// 폰을 껐다 켜면 지난 구간의 알림이 한꺼번에 겹쳐 뜨고 저절로 사라지는 시간도 그만큼 밀린다.
// 늦게 뜬 것이 하나라도 있으면 앱을 열었을 때처럼 모두 지우고 지금 것 하나만 띄운 뒤, 남은 구간을 다시 예약한다.
export const registerStatusBackgroundEvent = () => {
  const module = loadNotifee();
  if (module === null) return;
  try {
    module.default.onBackgroundEvent(async ({ type, detail }) => {
      const { notification } = detail;
      if (type !== module.EventType.DELIVERED || !notification?.id?.startsWith(STATUS_ID_PREFIX)) return;
      const nowMs = Date.now();
      if (!isLateDelivery(notification.data, nowMs)) return;
      // 같이 뜬 나머지 알림도 하나씩 불린다. 한 번만 맞추면 된다.
      if (Number(notification.data?.batchMs ?? 0) < fixedAtMs) {
        // 정리가 목록을 읽은 뒤에 뜬 것은 남아 있을 수 있다. 지금 것(0번)이 아니면 지운다.
        if (notification.id !== `${STATUS_ID_PREFIX}0`) await module.default.cancelDisplayedNotification(notification.id);
        return;
      }
      fixedAtMs = nowMs;
      await Promise.all([whenHydrated(usePlanStore), whenHydrated(useLanguageStore)]);
      await syncStatusNow(false);
    });
  } catch (error) {
    console.warn('상단바 알림 처리 등록 실패', error);
  }
};
